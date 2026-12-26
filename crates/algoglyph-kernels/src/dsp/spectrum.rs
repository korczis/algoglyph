//! A stream's spectrum for a display: [`SpectrumAnalyzer`] averages the power of windowed blocks
//! and yields it in dBFS, 0 Hz in the middle, reduced to the display's bins, with the noise floor
//! and the strongest peaks.
//!
//! The method is Welch's with blocks that do not overlap: each block of `size` samples is weighed
//! by the 4-term Blackman-Harris window with unit coherent gain, so a full-scale complex tone
//! reads 0 dBFS at its bin, transformed, and its power added. A spectrum of more bins than asked
//! for is reduced by the maximum of each group, so a narrow signal is not averaged away.
//!
//! The analyser keeps the samples of an unfinished block, so a stream cut into pieces of any
//! length gives the same spectrum. It allocates only when it is made.
//!
//! A peak stands above the floor at its own place ([`Spectrum::floor`]). That curve is flat, the
//! median, until [`Spectrum::refloor`] puts another in its place: a [`super::floor::LocalFloor`],
//! or anything else that says where the noise is.

use super::fft::Fft;
use super::floor::Floor;
use super::window::blackman_harris;
use super::C32;

/// The block sizes an analyser may have: the powers of two from the first to the second.
pub const SIZES: (usize, usize) = (64, 65_536);
/// Added to every averaged power before its logarithm: silence reads -200 dBFS.
pub const SILENCE_POWER: f64 = 1e-20;
/// A sample whose real or imaginary part is not a number of at most this magnitude spoils its
/// block, which is dropped whole: one such sample would otherwise reach every bin.
pub const MAX_SAMPLE: f32 = 1e30;

/// What a peak must be: [`PeakRules::default`] is what waveglass's server asks for.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct PeakRules {
    /// At most this many peaks.
    pub count: usize,
    /// A peak nearer than this many bins to a stronger one is dropped.
    pub min_separation: usize,
    /// How far above the noise floor a peak must stand, in dB.
    pub margin_db: f32,
}

impl Default for PeakRules {
    fn default() -> Self {
        Self {
            count: 5,
            min_separation: 8,
            margin_db: 6.0,
        }
    }
}

/// A local maximum of a spectrum. Frequencies are fractions of the sample rate from the centre
/// of the band, -0.5 to 0.5: in Hz, `centre + rate * fraction`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Peak {
    /// The output bin.
    pub bin: usize,
    /// The middle of that output bin ([`bin_centre`]).
    pub centre: f64,
    /// Its level, dBFS.
    pub db: f32,
    /// The frequency between the bins of the transform, by a parabola through the strongest of
    /// the group and its two neighbours in dB; `None` at the band's edges, where one is missing.
    pub refined: Option<f64>,
}

/// The middle of output bin `bin` of `bins`, as a fraction of the sample rate from the centre.
pub fn bin_centre(bin: usize, bins: usize) -> f64 {
    (bin as f64 + 0.5) / bins as f64 - 0.5
}

/// An averaged spectrum, as [`SpectrumAnalyzer::take`] yields it.
#[derive(Clone, Debug)]
pub struct Spectrum {
    db: Vec<f32>,
    fine: Vec<f32>,
    floor_db: f32,
    floor: Vec<f32>,
    averages: u32,
    /// Room for the median's reordering and for the peaks' search.
    sorted: Vec<f32>,
    candidates: Vec<u32>,
}

impl Spectrum {
    /// The level at each output bin, dBFS, lowest frequency first.
    pub fn db(&self) -> &[f32] {
        &self.db
    }
    /// The noise floor: the median of the output bins, dBFS.
    pub fn floor_db(&self) -> f32 {
        self.floor_db
    }
    /// The floor at each output bin, dBFS, that peaks are held against: the median everywhere,
    /// unless [`Spectrum::refloor`] or [`Spectrum::floor_mut`] changed it since the spectrum was
    /// taken.
    pub fn floor(&self) -> &[f32] {
        &self.floor
    }
    /// The same curve to write to: a floor known from elsewhere, or the one there corrected.
    pub fn floor_mut(&mut self) -> &mut [f32] {
        &mut self.floor
    }
    /// Have `by` say where the floor stands, from the transform's bins before their reduction.
    /// Called again with another, that one sees the curve the first left.
    ///
    /// A [`super::floor::LocalFloor`] gives the mean of the noise; the median is taken after each
    /// output bin has become the maximum of its group, so it stands higher and the same margin asks
    /// less of a peak here. With few averages that names noise: take the margin from
    /// [`super::floor::threshold_db`] instead of a fixed one.
    pub fn refloor(&mut self, by: &mut dyn Floor) {
        by.measure(&self.fine, self.averages, &mut self.floor);
    }
    /// How many blocks were averaged.
    pub fn averages(&self) -> u32 {
        self.averages
    }

    /// The strongest local maxima that meet `rules`, strongest first, passed to `found`. A bin as
    /// high as its neighbours counts as a maximum, and of equal ones the lowest frequency comes
    /// first, so a plateau gives one peak every `min_separation` bins. The bin of 0 Hz and its
    /// two neighbours are skipped: a direct-conversion radio puts its own DC there.
    pub fn peaks(&mut self, rules: PeakRules, mut found: impl FnMut(Peak)) {
        let Self {
            db,
            fine,
            floor,
            candidates,
            ..
        } = self;
        let (bins, dc) = (db.len(), db.len() / 2);
        candidates.clear();
        candidates.extend((0..bins as u32).filter(|&i| {
            let i = i as usize;
            let (lo, hi) = (i.saturating_sub(1), (i + 2).min(bins));
            db[i] >= floor[i] + rules.margin_db && i.abs_diff(dc) > 1 && db[lo..hi].iter().all(|&v| v <= db[i])
        }));
        candidates.sort_unstable_by(|&a, &b| {
            db[b as usize].total_cmp(&db[a as usize]).then(a.cmp(&b))
        });
        // the peaks chosen so far stay at the front of the list
        let mut chosen = 0;
        for at in 0..candidates.len() {
            if chosen >= rules.count {
                break;
            }
            let c = candidates[at];
            let apart = |&p: &u32| p.abs_diff(c) as usize >= rules.min_separation;
            if !candidates[..chosen].iter().all(apart) {
                continue;
            }
            candidates[chosen] = c;
            chosen += 1;
            let bin = c as usize;
            found(Peak {
                bin,
                centre: bin_centre(bin, bins),
                db: db[bin],
                refined: refine(fine, bin * (fine.len() / bins), fine.len() / bins),
            });
        }
    }
}

/// The frequency of the strongest of the `per` transform bins from `start`, between the bins, as
/// a fraction of the sample rate from the centre.
fn refine(fine: &[f32], start: usize, per: usize) -> Option<f64> {
    let k = (start..start + per).fold(start, |m, k| if fine[k] > fine[m] { k } else { m });
    if k == 0 || k + 1 == fine.len() {
        return None;
    }
    let (a, b, c) = (
        f64::from(fine[k - 1]),
        f64::from(fine[k]),
        f64::from(fine[k + 1]),
    );
    let bend = a - 2.0 * b + c;
    // three equal levels have no top but the middle one
    let shift = if bend < 0.0 {
        (0.5 * (a - c) / bend).clamp(-0.5, 0.5)
    } else {
        0.0
    };
    Some((k as f64 + shift) / fine.len() as f64 - 0.5)
}

/// The averaged power spectrum of a stream of IQ.
#[derive(Clone, Debug)]
pub struct SpectrumAnalyzer {
    fft: Fft<f32>,
    window: Vec<f32>,
    re: Vec<f32>,
    im: Vec<f32>,
    filled: usize,
    spoiled: bool,
    /// The summed power, in the transform's own order.
    power: Vec<f64>,
    count: u32,
    dropped: u64,
    out: Spectrum,
}

impl SpectrumAnalyzer {
    /// An analyser of blocks of `size` samples, a power of two within [`SIZES`], reduced to
    /// `bins` output bins; a `size` below `bins` gives its own `size` bins, not reduced. `None`
    /// for another size, no bins, or a `size` above `bins` that is not a multiple of it.
    pub fn new(size: usize, bins: usize) -> Option<Self> {
        if !(SIZES.0..=SIZES.1).contains(&size) || bins == 0 || (size > bins && size % bins != 0) {
            return None;
        }
        let bins = bins.min(size);
        Some(Self {
            fft: Fft::new(size)?,
            window: blackman_harris(size).iter().map(|&w| w as f32).collect(),
            re: vec![0.0; size],
            im: vec![0.0; size],
            filled: 0,
            spoiled: false,
            power: vec![0.0; size],
            count: 0,
            dropped: 0,
            out: Spectrum {
                db: vec![0.0; bins],
                fine: vec![0.0; size],
                floor_db: f32::NAN,
                floor: vec![f32::NAN; bins],
                averages: 0,
                sorted: vec![0.0; bins],
                candidates: Vec::with_capacity(bins),
            },
        })
    }

    /// The samples in a block.
    pub fn size(&self) -> usize {
        self.fft.size()
    }

    /// The blocks dropped since the analyser was made, for a sample past [`MAX_SAMPLE`] or not a
    /// number.
    pub fn dropped(&self) -> u64 {
        self.dropped
    }

    /// Feed `iq`, of any length; how many blocks it completed and added. What is left waits for
    /// the next call.
    pub fn process(&mut self, mut iq: &[C32]) -> usize {
        let before = self.count;
        while !iq.is_empty() {
            let n = iq.len().min(self.size() - self.filled);
            let (now, later) = iq.split_at(n);
            self.load(now);
            if self.filled == self.size() {
                self.add_block();
            }
            iq = later;
        }
        (self.count - before) as usize
    }

    fn load(&mut self, iq: &[C32]) {
        let span = self.filled..self.filled + iq.len();
        let mut spoiled = false;
        for (((x, w), re), im) in iq
            .iter()
            .zip(&self.window[span.clone()])
            .zip(&mut self.re[span.clone()])
            .zip(&mut self.im[span.clone()])
        {
            *re = x.re * w;
            *im = x.im * w;
            // false for NaN too
            spoiled |= !((x.re.abs() <= MAX_SAMPLE) & (x.im.abs() <= MAX_SAMPLE));
        }
        self.spoiled |= spoiled;
        self.filled = span.end;
    }

    fn add_block(&mut self) {
        self.filled = 0;
        if core::mem::take(&mut self.spoiled) {
            self.dropped += 1;
            return;
        }
        self.fft.transform(&mut self.re, &mut self.im);
        for ((p, &re), &im) in self.power.iter_mut().zip(&self.re).zip(&self.im) {
            let (re, im) = (f64::from(re), f64::from(im));
            *p += re * re + im * im;
        }
        self.count += 1;
    }

    /// The spectrum averaged since the last call, and start the next one; `None`, and nothing
    /// changes, while no block is complete. The samples of an unfinished block are kept: they
    /// belong to the next spectrum.
    pub fn take(&mut self) -> Option<&mut Spectrum> {
        if self.count == 0 {
            return None;
        }
        let (size, out) = (self.size(), &mut self.out);
        let scale = 1.0 / f64::from(self.count);
        for (k, v) in out.fine.iter_mut().enumerate() {
            let p = self.power[self.fft.bin(k ^ (size / 2))];
            *v = (10.0 * (p * scale + SILENCE_POWER).log10()) as f32;
        }
        self.power.fill(0.0);
        out.averages = core::mem::take(&mut self.count);
        let per = size / out.db.len();
        for (o, group) in out.db.iter_mut().zip(out.fine.chunks_exact(per)) {
            *o = group.iter().copied().fold(f32::NEG_INFINITY, f32::max);
        }
        out.sorted.copy_from_slice(&out.db);
        out.floor_db = median(&mut out.sorted);
        out.floor.fill(out.floor_db);
        Some(out)
    }

    /// The spectrum the last [`SpectrumAnalyzer::take`] yielded; `None` before the first.
    pub fn last(&mut self) -> Option<&mut Spectrum> {
        (self.out.averages > 0).then_some(&mut self.out)
    }
}

/// The median of `v`, which it reorders; of an even count, the mean of the middle two.
fn median(v: &mut [f32]) -> f32 {
    let (half, odd) = (v.len() / 2, v.len() % 2 == 1);
    let (below, &mut upper, _) = v.select_nth_unstable_by(half, f32::total_cmp);
    if odd {
        return upper;
    }
    let lower = below.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    ((f64::from(lower) + f64::from(upper)) / 2.0) as f32
}

#[cfg(test)]
mod tests {
    use super::*;

    const TAU: f64 = core::f64::consts::TAU;

    fn tone(f: f64, amp: f64, n: usize) -> Vec<C32> {
        (0..n)
            .map(|i| {
                let (s, c) = (TAU * (f * i as f64).fract()).sin_cos();
                C32::new((amp * c) as f32, (amp * s) as f32)
            })
            .collect()
    }

    fn analyse(iq: &[C32], size: usize, bins: usize) -> SpectrumAnalyzer {
        let mut a = SpectrumAnalyzer::new(size, bins).unwrap();
        a.process(iq);
        a.take();
        a
    }

    fn peaks(s: &mut Spectrum, rules: PeakRules) -> Vec<Peak> {
        let mut v = Vec::new();
        s.peaks(rules, |p| v.push(p));
        v
    }

    /// A spectrum of the given levels, as if it had been taken.
    fn of(db: &[f32]) -> Spectrum {
        Spectrum {
            db: db.to_vec(),
            fine: db.to_vec(),
            floor_db: median(&mut db.to_vec()),
            floor: vec![median(&mut db.to_vec()); db.len()],
            averages: 1,
            sorted: db.to_vec(),
            candidates: Vec::new(),
        }
    }

    /// The input of a case of `fixtures/dsp-spectrum/numpy.txt`, made as the numpy script that wrote the file made it:
    /// tones and seeded uniform noise on a 16-bit grid, and the sum that proves it the same.
    fn numpy_input(n: usize, seed: u32, noise: f64, tones: &[(f64, f64)]) -> (Vec<C32>, i64) {
        let (mut s, mut sum) = (seed, 0i64);
        let mut uniform = || {
            s = s.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            f64::from(s >> 8) / f64::from(1 << 24) * 2.0 - 1.0
        };
        let iq = (0..n)
            .map(|i| {
                let (mut re, mut im) = (noise * uniform(), noise * uniform());
                for &(f, amp) in tones {
                    let w = TAU * f * i as f64;
                    re += amp * w.cos();
                    im += amp * w.sin();
                }
                let q = |v: f64| (v * 32768.0 + 0.5).floor();
                let (re, im) = (q(re), q(im));
                sum += (re as i64 - im as i64) * (i as i64 % 97 + 1);
                C32::new((re / 32768.0) as f32, (im / 32768.0) as f32)
            })
            .collect();
        (iq, sum)
    }

    #[test]
    fn numpy_gives_the_same_spectrum_floor_and_peaks() {
        let text = include_str!("../../fixtures/dsp-spectrum/numpy.txt");
        let lines = text.lines().filter(|l| !l.starts_with('#'));
        let cases: Vec<Vec<&str>> = lines.fold(Vec::new(), |mut cases, l| {
            if l.starts_with("case ") {
                cases.push(Vec::new());
            }
            cases.last_mut().expect("a case comes first").push(l);
            cases
        });
        assert_eq!(cases.len(), 3);
        for case in cases {
            let name = case[0];
            let rows = |key: &str| -> Vec<Vec<f64>> {
                let of = |l: &&str| l.split(' ').next() == Some(key);
                let row = |l: &str| l.split(' ').skip(1).map(|v| v.parse().unwrap()).collect();
                case.iter().copied().filter(of).map(row).collect()
            };
            let head = &rows("input")[0];
            let [size, bins, blocks, seed] = [0, 1, 2, 3].map(|i| head[i] as usize);
            let tones: Vec<_> = rows("tone").iter().map(|t| (t[0], t[1])).collect();
            let (iq, sum) = numpy_input(size * blocks, seed as u32, head[4], &tones);
            assert_eq!(sum, head[5] as i64, "{name}: the input is not numpy's");
            let mut a = analyse(&iq, size, bins);
            let s = a.last().unwrap();
            let want = &rows("db")[0];
            assert_eq!((s.averages() as usize, s.db().len()), (blocks, want.len()));
            for (k, (&got, want)) in s.db().iter().zip(want).enumerate() {
                assert!((f64::from(got) - want).abs() < 2e-3, "{name}: {k}: {got} {want}");
            }
            assert!((f64::from(s.floor_db()) - rows("floor")[0][0]).abs() < 1e-3, "{name}");
            let (got, want) = (peaks(s, PeakRules::default()), rows("peak"));
            assert_eq!(got.len(), want.len(), "{name}");
            for (p, w) in got.iter().zip(&want) {
                assert_eq!(p.bin, w[0] as usize, "{name}");
                assert!((p.centre - w[1]).abs() < 1e-12, "{name}: {p:?}");
                assert!((f64::from(p.db) - w[2]).abs() < 0.051, "{name}: {p:?} {w:?}");
            }
        }
    }

    #[test]
    fn a_stream_cut_anywhere_gives_the_same_spectrum() {
        let (iq, _) = numpy_input(10_000, 5, 0.1, &[(0.123, 0.5)]);
        let mut whole = analyse(&iq, 1024, 256);
        let whole = whole.last().unwrap();
        assert_eq!(whole.averages(), 9);
        for cut in [1, 7, 1000, 1024, 1025, 4096] {
            let mut a = SpectrumAnalyzer::new(1024, 256).unwrap();
            let blocks: usize = iq.chunks(cut).map(|c| a.process(c)).sum();
            assert_eq!(blocks, 9, "{cut}");
            let s = a.take().unwrap();
            assert_eq!((s.db(), s.floor_db()), (whole.db(), whole.floor_db()), "{cut}");
        }
    }

    #[test]
    fn a_take_keeps_the_unfinished_block_for_the_next_spectrum() {
        let (iq, _) = numpy_input(2048, 9, 0.1, &[]);
        let mut a = SpectrumAnalyzer::new(1024, 1024).unwrap();
        assert_eq!(a.process(&iq[..1500]), 1);
        assert!(a.last().is_none());
        assert_eq!(a.take().unwrap().averages(), 1);
        assert!(a.take().is_none(), "nothing new is complete");
        assert_eq!(a.last().unwrap().averages(), 1, "the last one stays readable");
        assert_eq!(a.process(&iq[1500..]), 1);
        let mut second = analyse(&iq[1024..], 1024, 1024);
        assert_eq!(a.take().unwrap().db(), second.last().unwrap().db());
    }

    #[test]
    fn a_tone_reads_its_level_and_its_frequency() {
        for size in [64, 128, 1024, 2048, 4096, 8192, 16_384, 65_536] {
            let bins = size.min(1024);
            // on a bin: 0 dBFS for full scale, -40 for a hundredth
            for (amp, db) in [(1.0, 0.0), (0.01, -40.0)] {
                let f = (size / 5) as f64 / size as f64;
                let mut a = analyse(&tone(-f, amp, 2 * size), size, bins);
                let s = a.last().unwrap();
                let p = peaks(s, PeakRules::default())[0];
                assert!((p.db - db).abs() < 1e-3, "{size}: {p:?}");
                assert_eq!(p.bin, (size / 2 - size / 5) / (size / bins), "{size}");
                assert!((p.refined.unwrap() + f).abs() * (size as f64) < 1e-3, "{size}: {p:?}");
            }
            // anywhere between two bins: within 0.83 dB (the window's scalloping), and the
            // parabola finds it within 0.03 bins
            for part in [0.1, 0.25, 0.4, 0.5, 0.7] {
                let f = ((size / 7) as f64 + part) / size as f64;
                let mut a = analyse(&tone(f, 1.0, size), size, bins);
                let p = peaks(a.last().unwrap(), PeakRules::default())[0];
                assert!((-0.84..0.001).contains(&p.db), "{size} + {part}: {p:?}");
                let off = (p.refined.unwrap() - f) * size as f64;
                assert!(off.abs() < 0.03, "{size} + {part}: {off} bins");
                assert!((p.centre - f).abs() <= 1.0 / bins as f64, "{size} + {part}: {p:?}");
            }
        }
    }

    #[test]
    fn silence_reads_the_least_level_and_has_no_peak() {
        let mut a = analyse(&vec![C32::default(); 4096], 4096, 1024);
        let s = a.last().unwrap();
        assert!(s.db().iter().all(|&v| v == -200.0));
        assert_eq!(s.floor_db(), -200.0);
        assert!(peaks(s, PeakRules::default()).is_empty());
    }

    #[test]
    fn a_size_below_the_bins_is_not_reduced_and_a_bad_size_is_refused() {
        let mut a = analyse(&tone(0.25, 1.0, 256), 256, 1024);
        assert_eq!(a.last().unwrap().db().len(), 256);
        assert_eq!(peaks(a.last().unwrap(), PeakRules::default())[0].bin, 192);
        for (size, bins) in [(32, 32), (1000, 100), (131_072, 1024), (4096, 0), (4096, 1000)] {
            assert!(SpectrumAnalyzer::new(size, bins).is_none(), "{size} {bins}");
        }
    }

    #[test]
    fn fewer_samples_than_a_block_give_nothing_yet() {
        let mut a = SpectrumAnalyzer::new(1024, 1024).unwrap();
        assert_eq!(a.process(&tone(0.1, 1.0, 1023)), 0);
        assert!(a.take().is_none() && a.last().is_none());
        assert_eq!(a.process(&[]), 0);
        assert_eq!(a.process(&tone(0.1, 1.0, 1)), 1);
        assert_eq!(a.take().unwrap().averages(), 1);
    }

    #[test]
    fn a_sample_that_is_no_number_drops_its_block_and_no_other() {
        let clean = tone(0.1, 1.0, 1024);
        for bad in [f32::NAN, f32::INFINITY, f32::NEG_INFINITY, 2e30] {
            for (re, im) in [(bad, 0.0), (0.0, bad)] {
                let mut iq = [&clean[..], &clean[..], &clean[..]].concat();
                iq[1500] = C32::new(re, im);
                let mut a = SpectrumAnalyzer::new(1024, 1024).unwrap();
                // cut after the bad sample: the rest of its block is dropped with it
                assert_eq!(a.process(&iq[..1600]) + a.process(&iq[1600..]), 2);
                assert_eq!(a.dropped(), 1);
                let s = a.take().unwrap();
                assert_eq!(s.averages(), 2);
                assert_eq!(s.db(), analyse(&clean, 1024, 1024).last().unwrap().db());
            }
        }
        let mut loud = analyse(&vec![C32::new(MAX_SAMPLE, MAX_SAMPLE); 1024], 1024, 1024);
        assert!(loud.last().unwrap().db().iter().all(|v| v.is_finite()));
    }

    #[test]
    fn peaks_keep_their_distance_skip_the_centre_and_stand_above_the_floor() {
        let mut db = vec![-90.0; 64];
        (db[10], db[13], db[20], db[50]) = (-20.0, -10.0, -30.0, -84.5);
        (db[31], db[32], db[33]) = (-5.0, -1.0, -5.0);
        let bins = |s: &mut Spectrum, r| peaks(s, r).iter().map(|p| p.bin).collect::<Vec<_>>();
        let rules = PeakRules::default();
        // 10 and 20 lie within 8 bins of the stronger 13; at 7, 20 is far enough
        assert_eq!(bins(&mut of(&db), rules), [13]);
        let near = PeakRules { min_separation: 7, ..rules };
        assert_eq!(bins(&mut of(&db), near), [13, 20]);
        let every = PeakRules { min_separation: 0, margin_db: 5.0, ..rules };
        assert_eq!(bins(&mut of(&db), every), [13, 10, 20, 50]);
        assert_eq!(bins(&mut of(&db), PeakRules { count: 2, ..every }), [13, 10]);
        assert!(bins(&mut of(&db), PeakRules { count: 0, ..every }).is_empty());
        assert!(bins(&mut of(&[-80.0; 64]), rules).is_empty());
    }

    /// Half the band stands 25 dB up, as a multiplex would leave it, and a weak carrier lies in the
    /// quiet half: the median is the loud half's, and only a floor of its own place finds it.
    #[test]
    fn a_floor_may_be_replaced_wrapped_or_given() {
        use crate::dsp::floor::{stretch, FloorRules, LocalFloor};
        let n = 4096;
        let mut db = vec![-90.0f32; n];
        db[..2400].fill(-65.0);
        db[3500] = -75.0;
        let mut s = of(&db);
        let every = PeakRules { count: n, ..PeakRules::default() };
        let found = |s: &mut Spectrum| peaks(s, every).iter().any(|p| p.bin == 3500);
        assert_eq!(s.floor(), vec![s.floor_db(); n]);
        assert!(!found(&mut s), "the median hides it");
        // replaced
        let mut local = LocalFloor::new(n, FloorRules::default()).unwrap();
        s.refloor(&mut local);
        assert!(found(&mut s));
        // wrapped: the same measurement, held 20 dB higher over the upper half
        s.refloor(&mut |levels: &[f32], averages: u32, out: &mut [f32]| {
            local.measure(levels, averages, out);
            out[n / 2..].iter_mut().for_each(|v| *v += 20.0);
        });
        assert!(!found(&mut s));
        // corrected: a second floor sees what the first left
        s.refloor(&mut |_: &[f32], _: u32, out: &mut [f32]| out.iter_mut().for_each(|v| *v -= 20.0));
        assert!(found(&mut s));
        // given, at two points
        stretch(&[-60.0, -60.0], s.floor_mut());
        assert!(!found(&mut s));
        assert_eq!(s.floor_db(), median(&mut db), "the median is told as before");
    }

    #[test]
    fn a_new_spectrum_starts_from_the_median_again() {
        let (iq, _) = numpy_input(2048, 9, 0.1, &[]);
        let mut a = analyse(&iq[..1024], 1024, 256);
        a.last().unwrap().floor_mut().fill(0.0);
        a.process(&iq[1024..]);
        let s = a.take().unwrap();
        assert_eq!(s.floor(), vec![s.floor_db(); 256]);
    }

    #[test]
    fn two_equal_neighbours_are_one_peak_between_them() {
        let mut db = vec![-90.0; 64];
        (db[40], db[41]) = (-10.0, -10.0);
        let p = peaks(&mut of(&db), PeakRules::default());
        assert_eq!(p.len(), 1);
        assert_eq!(p[0].bin, 40, "the lower of two equal bins");
        assert!((p[0].refined.unwrap() - (40.5 / 64.0 - 0.5)).abs() < 1e-12);
        // a flat top has no better frequency than its bin's
        db[42] = -10.0;
        let s = &mut of(&db);
        assert_eq!(refine(&s.fine, 41, 1), Some(41.0 / 64.0 - 0.5));
    }

    #[test]
    fn a_peak_at_the_edge_has_no_frequency_between_bins() {
        let mut db = vec![-90.0; 64];
        (db[0], db[63]) = (-10.0, -20.0);
        let p = peaks(&mut of(&db), PeakRules::default());
        assert_eq!((p[0].bin, p[1].bin), (0, 63));
        assert!(p.iter().all(|p| p.refined.is_none()));
        assert_eq!((p[0].centre, p[1].centre), (0.5 / 64.0 - 0.5, 0.5 - 0.5 / 64.0));
        // a reduced edge bin whose strongest transform bin is inside the band has one
        let mut a = analyse(&tone(-0.5 + 2.0 / 4096.0, 1.0, 4096), 4096, 1024);
        let p = peaks(a.last().unwrap(), PeakRules::default())[0];
        assert_eq!(p.bin, 0);
        assert!((p.refined.unwrap() - (-0.5 + 2.0 / 4096.0)).abs() < 1e-6);
    }

    #[test]
    fn the_median_of_an_even_and_an_odd_count() {
        assert_eq!(median(&mut [3.0, 1.0, 2.0]), 2.0);
        assert_eq!(median(&mut [4.0, 1.0, 3.0, 2.0]), 2.5);
        assert_eq!(median(&mut [7.0]), 7.0);
    }

    /// Peaks named in noise alone, a spectrum: against the median, against the local floor with the
    /// same margin, and against it with the margin [`threshold_db`] gives for `asked` of them.
    fn false_peaks(size: usize, averages: usize, spectra: usize, asked: f64) -> [f64; 3] {
        use crate::dsp::floor::{threshold_db, FloorRules, LocalFloor};
        let mut a = SpectrumAnalyzer::new(size, 1024).unwrap();
        let mut local = LocalFloor::new(size, FloorRules::default()).unwrap();
        let usual = PeakRules { count: 1024, min_separation: 1, margin_db: 6.0 };
        let set = threshold_db(averages as u32, size / 1024, asked / 1024.0) as f32;
        let mut named = [0usize; 3];
        for seed in 0..spectra {
            let mut iq = vec![C32::default(); size * averages];
            crate::dsp::synth::add_noise(&mut iq, -40.0, seed as u64 + 1);
            a.process(&iq);
            let s = a.take().unwrap();
            s.peaks(usual, |_| named[0] += 1);
            s.refloor(&mut local);
            s.peaks(usual, |_| named[1] += 1);
            s.peaks(PeakRules { margin_db: set, ..usual }, |_| named[2] += 1);
        }
        named.map(|n| n as f64 / spectra as f64)
    }

    #[test]
    fn noise_alone_names_as_many_peaks_as_the_margin_was_asked_for() {
        // eight averages, as waveglass takes: 6 dB names nothing in 102 400 bins on either floor
        let [median, local, set] = false_peaks(4096, 8, 100, 0.5);
        assert_eq!((median, local), (0.0, 0.0));
        assert!((0.2..0.8).contains(&set), "asked for 0.5 a spectrum: {set}");
        // one spectrum alone: 6 dB is too little, and more so on the local floor
        let [median, local, set] = false_peaks(4096, 1, 100, 0.5);
        assert!(median > 1.0 && local > median, "{median} {local}");
        assert!((0.2..0.8).contains(&set), "asked for 0.5 a spectrum: {set}");
    }

    #[test]
    #[ignore = "a measurement, not a check"]
    fn false_peak_rates() {
        for (size, averages) in [(1024, 8), (2048, 8), (4096, 1), (4096, 4), (4096, 8), (4096, 16), (8192, 8), (16_384, 4)] {
            let [median, local, set] = false_peaks(size, averages, 200, 0.1);
            let margin = crate::dsp::floor::threshold_db(averages as u32, size / 1024, 0.1 / 1024.0);
            println!("{size} x{averages}: median+6 {median:.3}, local+6 {local:.3}, local+{margin:.1} {set:.3} a spectrum");
        }
    }

    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn throughput() {
        let rate = 8e6;
        for size in [1024, 2048, 4096, 8192, 16_384] {
            let (iq, _) = numpy_input(1 << 20, 3, 0.1, &[(0.123, 0.5)]);
            let mut a = SpectrumAnalyzer::new(size, 1024).unwrap();
            // read in the pieces a radio's driver gives; a spectrum taken ten times a second
            let mut best = f64::INFINITY;
            for _ in 0..10 {
                let start = std::time::Instant::now();
                for piece in iq.chunks(131_072) {
                    a.process(piece);
                }
                a.take().unwrap().peaks(PeakRules::default(), |p| {
                    std::hint::black_box(p);
                });
                best = best.min(start.elapsed().as_secs_f64());
            }
            let per_second = iq.len() as f64 / best;
            println!(
                "size {size}: {:.0} MS/s, {:.0} times real time at 8 MS/s",
                per_second / 1e6,
                per_second / rate
            );
        }
    }
}
