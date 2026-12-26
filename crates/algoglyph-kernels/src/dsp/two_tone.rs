//! What a stretch of one channel's IQ holds of frequency keying: the parts where a carrier is on,
//! and in each the two tones it keeps to and how long it keeps to each.
//!
//! A part is
//!
//! 1. found by its power, its ends where the sum of the power over that of its edge turns;
//! 2. filtered to the band it was seen in;
//! 3. discriminated: the products of each sample and the conjugate of the one before are summed
//!    over a stretch, and the sum's angle is the frequency. A weak sample weighs little in the sum,
//!    so noise turns it by a click far more rarely than it turns an angle taken sample by sample;
//! 4. read at several lengths of that stretch. A short one leaves noise in the frequency, a long
//!    one blurs the changes; either keeps it away from the tones. The length that keeps it near the
//!    tones for the largest share of the time is taken.
//!
//! A part is refused when no length keeps it near two tones (a carrier, a drift, speech), when it
//! goes from one to the other slower than the stretch and the filter explain (a sine), or when one
//! tone is much weaker than the other (on-off keying).

use super::decim::Decimator;
use super::fir;
use super::nco::Nco;
use super::slice::crossings;
use super::C32;

/// The stretches the products are summed over, in seconds.
const STRETCHES: [f64; 11] =
    [8e-6, 12e-6, 16e-6, 24e-6, 32e-6, 48e-6, 64e-6, 96e-6, 128e-6, 192e-6, 384e-6];
/// The frequency must be within `NEAR` of the deviation from a tone for the share `KEPT` of a
/// burst. Keying in turn, blurred over half its run, is for 0.7 of the time, and what has longer
/// runs for more; a steady drift is for 0.4, speech and noise for less.
const NEAR: f32 = 0.4;
const KEPT: f32 = 0.58;
/// A longer stretch is taken when it leaves less than this share of what a shorter one leaves away
/// from the tones: noise falls by more, the shape of a sine by less.
const BETTER: f32 = 0.8;
/// One tone may be this many times stronger than the other. On-off keying is no tone and noise.
const UNEVEN: f64 = 4.0;
/// The tones lie this far from their middle, in Hz.
const DEVIATION_HZ: (f32, f32) = (4_000.0, 90_000.0);
/// The dead zone about the cut, as a share of the deviation: the frequency's spread about its tone
/// within these bounds.
const DEAD_ZONE: (f32, f32) = (0.15, 0.5);
/// The power is first looked at in pieces this long, in seconds; a hole this many of them long
/// is noise's and not the keying's.
const PIECE_S: f64 = 100e-6;
const HOLE: usize = 3;
/// The shortest part that is looked at, in seconds.
const SHORTEST_S: f64 = 1e-3;
/// The carrier and noise together must be this many times the noise.
const STANDS: f64 = 1.6;
/// The filter passes at least this far on both sides of its middle, in Hz.
const NARROWEST_HZ: f64 = 6_000.0;
/// The stopband of the filter, dB.
const ATTENUATION_DB: f64 = 40.0;

/// A stretch of a channel's IQ, what it was seen in and what its noise is.
pub(super) struct Record<'a> {
    pub iq: &'a [C32],
    pub rate: f64,
    /// The band it was seen in, in Hz from the channel's centre.
    pub band: (f64, f64),
    /// The noise's power in one Hz.
    pub noise: f64,
}

/// Frequency keying found in a [`Record`].
#[derive(Clone, Debug, PartialEq)]
pub(super) struct Keyed {
    /// Where the carrier came and went, in samples.
    pub on: f64,
    pub off: f64,
    /// The higher and the lower tone, in Hz from the channel's centre.
    pub mark: f64,
    pub space: f64,
    /// Its power, and that of the noise beside it.
    pub power: f64,
    pub noise: f64,
    /// How long it kept to the lower tone before the first run, in samples.
    pub lead: f64,
    /// The runs in samples, the higher tone first.
    pub runs: Vec<f64>,
}

impl Record<'_> {
    /// The frequency keying in it, in the order it came.
    pub fn keyed(&self) -> Vec<Keyed> {
        let middle = (self.band.0 + self.band.1) / 2.0;
        let (iq, noise, next) = self.filtered(middle);
        let power: Vec<f32> = iq.iter().map(|z| z.norm_sqr()).collect();
        self.parts(&power, noise)
            .into_iter()
            .filter_map(|(from, to, height)| {
                let part = Part::new(&iq[from..to], next, self.rate);
                let tones = part.tones()?;
                let (mark, space) = tones.powers(&power[from..to]);
                let (mark, space) = (mark - noise, space - noise);
                if mark.max(space) > UNEVEN * mark.min(space) {
                    return None;
                }
                let edges = part.edges(&tones);
                // keying goes over at once, slowed only by the stretch and the filter; a tone in FM
                // keeps near its two ends too, but goes over slowly
                if tones.passage(&edges) > tones.stretch as f64 + 0.5 * self.rate / self.pass() {
                    return None;
                }
                // where each run begins, the first with the carrier
                let mut ends = vec![0.0];
                ends.extend(edges.iter().copied());
                ends.push((to - from) as f64);
                let mut runs: Vec<f64> = ends.windows(2).map(|w| w[1] - w[0]).collect();
                let lead = if tones.begins_high { 0.0 } else { runs.remove(0) };
                Some(Keyed {
                    on: from as f64,
                    off: to as f64,
                    mark: middle + f64::from(tones.middle + tones.deviation),
                    space: middle + f64::from(tones.middle - tones.deviation),
                    power: height - noise,
                    noise,
                    lead,
                    runs,
                })
            })
            .collect()
    }

    /// How far the filter passes on both sides of its middle, in Hz.
    fn pass(&self) -> f64 {
        ((self.band.1 - self.band.0) / 2.0).max(NARROWEST_HZ)
    }

    /// The record with `middle` at zero and all but its band taken away, not delayed, and of the
    /// noise its power and the mean product of two samples in turn.
    fn filtered(&self, middle: f64) -> (Vec<C32>, f64, f64) {
        let mut iq = self.iq.to_vec();
        Nco::new(middle, self.rate).mix(&mut iq);
        let pass = self.pass() / self.rate;
        let stop = pass + (0.3 * pass).max(10e3 / self.rate);
        if stop >= 0.5 {
            return (iq, self.noise * self.rate, 0.0);
        }
        let taps = fir::lowpass(pass, stop, ATTENUATION_DB);
        // their number is odd, so the delay is whole
        let late = taps.len() / 2;
        iq.resize(iq.len() + late, C32::default());
        let mut out = Vec::with_capacity(iq.len());
        Decimator::new(&taps, 1).process(&iq, &mut out);
        out.drain(..late);
        let turned = |by: usize| -> f64 {
            let pairs = taps.iter().zip(&taps[by..]);
            self.noise * self.rate * pairs.map(|(&a, &b)| f64::from(a * b)).sum::<f64>()
        };
        (out, turned(0), turned(1))
    }

    /// Where a carrier is on, from and to a sample, and the power there.
    fn parts(&self, power: &[f32], noise: f64) -> Vec<(usize, usize, f64)> {
        let size = ((PIECE_S * self.rate) as usize).max(1);
        let pieces: Vec<f64> = power
            .chunks(size)
            .map(|c| c.iter().map(|&p| f64::from(p)).sum::<f64>() / c.len() as f64)
            .collect();
        let mut height = pieces.iter().fold(0f64, |m, &p| m.max(p));
        for _ in 0..6 {
            let on = pieces.iter().filter(|&&p| p > (height + noise) / 2.0);
            let (sum, n) = on.fold((0.0, 0usize), |(s, n), p| (s + p, n + 1));
            if n == 0 {
                return Vec::new();
            }
            height = sum / n as f64;
        }
        if height < STANDS * noise {
            return Vec::new();
        }
        let half = (height + noise) / 2.0;
        // a quarter of the power is half the amplitude, but must stand out of the noise
        let over = height - noise;
        let edge = noise + (over / 4.0).max(noise.min(over / 2.0));
        // whole pieces first, holes closed
        let mut parts: Vec<(usize, usize)> = Vec::new();
        for (i, _) in pieces.iter().enumerate().filter(|(_, &p)| p > half) {
            match parts.last_mut() {
                Some(p) if i <= p.1 + HOLE => p.1 = i + 1,
                _ => parts.push((i, i + 1)),
            }
        }
        // then to the sample: the power less that of the edge sums to its least where the carrier
        // comes and to its most where it goes
        let turn = |piece: usize, sign: f64| {
            let from = (piece.saturating_sub(2) * size).min(power.len());
            let to = ((piece + 2) * size).min(power.len());
            let (mut sum, mut best, mut at) = (0.0, 0.0, from);
            for (i, &p) in power[from..to].iter().enumerate() {
                sum += sign * (f64::from(p) - edge);
                if sum > best {
                    (best, at) = (sum, from + i + 1);
                }
            }
            at
        };
        parts
            .into_iter()
            .map(|(a, b)| (turn(a, -1.0), turn(b, 1.0), height))
            .filter(|(a, b, _)| (b.saturating_sub(*a)) as f64 >= SHORTEST_S * self.rate)
            .collect()
    }
}

/// A part's sums of products, from its first sample on, less what noise alone sums to: the filter
/// leaves it about the middle, and it would draw both tones there.
struct Part {
    sums: Vec<(f64, f64)>,
    rate: f64,
}

/// The two tones of a part, and the frequency they were read from.
struct Tones {
    middle: f32,
    deviation: f32,
    /// How far the frequency strays from its tone, in Hz.
    spread: f32,
    kept: f32,
    begins_high: bool,
    frequency: Vec<f32>,
    /// The samples between two frequencies.
    step: usize,
    /// The samples a frequency was read over.
    stretch: usize,
}

impl Part {
    fn new(iq: &[C32], noise: f64, rate: f64) -> Self {
        let mut sum = (0.0, 0.0);
        let mut sums = Vec::with_capacity(iq.len());
        sums.push(sum);
        for w in iq.windows(2) {
            let p = w[1] * w[0].conj();
            sum = (sum.0 + f64::from(p.re) - noise, sum.1 + f64::from(p.im));
            sums.push(sum);
        }
        Self { sums, rate }
    }

    /// The frequency at every `step`-th sample over a stretch of `2 * half` products about it, less
    /// at the part's ends.
    fn frequency(&self, half: usize, step: usize) -> Vec<f32> {
        let last = self.sums.len() - 1;
        let hz = self.rate / core::f64::consts::TAU;
        (0..=last)
            .step_by(step)
            .map(|i| {
                let (a, b) = (self.sums[i.saturating_sub(half)], self.sums[(i + half).min(last)]);
                ((b.1 - a.1).atan2(b.0 - a.0) * hz) as f32
            })
            .collect()
    }

    /// The tones, read over the stretch that keeps nearest to them. `None` when none does.
    fn tones(&self) -> Option<Tones> {
        let mut best: Option<Tones> = None;
        let mut last = 0;
        for s in STRETCHES {
            let half = ((s * self.rate / 2.0).round() as usize).max(1);
            if half == last || 16 * half > self.sums.len() {
                continue;
            }
            last = half;
            let step = (half / 4).max(1);
            if let Some(t) = Tones::of(self.frequency(half, step), step, 2 * half) {
                if best.as_ref().is_none_or(|b| 1.0 - t.kept < BETTER * (1.0 - b.kept)) {
                    best = Some(t);
                }
            }
        }
        best.filter(|t| t.kept >= KEPT)
    }

    /// Where the part goes from one tone to the other, in samples.
    fn edges(&self, t: &Tones) -> Vec<f64> {
        let dead = (2.5 * t.spread).clamp(DEAD_ZONE.0 * t.deviation, DEAD_ZONE.1 * t.deviation);
        crossings(&t.frequency, t.middle, dead, t.begins_high)
            .into_iter()
            // a sum over products `a` to `b` stands for the samples between them
            .map(|e| e * t.step as f64 + 0.5)
            .collect()
    }
}

impl Tones {
    /// The mean power while the frequency was at the higher tone, and at the lower.
    fn powers(&self, power: &[f32]) -> (f64, f64) {
        let (mut sum, mut n) = ([0f64; 2], [0f64; 2]);
        for (&f, &p) in self.frequency.iter().zip(power.iter().step_by(self.step)) {
            let up = usize::from(f > self.middle);
            sum[up] += f64::from(p);
            n[up] += 1.0;
        }
        (sum[1] / n[1], sum[0] / n[0])
    }

    /// How long the frequency takes from half way to one tone to half way to the other, in samples:
    /// the median over `edges`.
    fn passage(&self, edges: &[f64]) -> f64 {
        let near = |f: &&f32| (**f - self.middle).abs() < self.deviation / 2.0;
        let mut long: Vec<usize> = edges
            .iter()
            .map(|e| {
                let (before, after) = self.frequency.split_at(*e as usize / self.step + 1);
                before.iter().rev().take_while(near).count() + after.iter().take_while(near).count()
            })
            .collect();
        let at = long.len() / 2;
        if long.is_empty() {
            return 0.0;
        }
        (*long.select_nth_unstable(at).1 * self.step) as f64
    }

    /// The two tones a frequency keeps to, if they are as far apart as keying puts them.
    fn of(frequency: Vec<f32>, step: usize, stretch: usize) -> Option<Self> {
        let mean = frequency.iter().sum::<f32>() / frequency.len() as f32;
        let mut cut = mean;
        let (mut low, mut high) = (mean, mean);
        for _ in 0..8 {
            let (mut s, mut n) = ([0f32; 2], [0u32; 2]);
            for &f in &frequency {
                let up = usize::from(f > cut);
                s[up] += f;
                n[up] += 1;
            }
            if n[0] == 0 || n[1] == 0 {
                return None;
            }
            (low, high) = (s[0] / n[0] as f32, s[1] / n[1] as f32);
            cut = (low + high) / 2.0;
        }
        // the changes pull a mean towards the middle and leave the median
        let median = |high: bool| {
            let mut side: Vec<f32> =
                frequency.iter().copied().filter(|&f| (f > cut) == high).collect();
            let at = side.len() / 2;
            *side.select_nth_unstable_by(at, f32::total_cmp).1
        };
        if !(DEVIATION_HZ.0..DEVIATION_HZ.1).contains(&((high - low) / 2.0)) {
            return None;
        }
        (low, high) = (median(false), median(true));
        let (middle, deviation) = ((low + high) / 2.0, (high - low) / 2.0);
        let mut off: Vec<f32> =
            frequency.iter().map(|&f| ((f - middle).abs() - deviation).abs()).collect();
        let kept = off.iter().filter(|&&d| d < NEAR * deviation).count() as f32 / off.len() as f32;
        let at = off.len() / 2;
        // the median of a normal spread's size is 0.674 of its deviation
        let spread = *off.select_nth_unstable_by(at, f32::total_cmp).1 / 0.674;
        let begins_high = frequency[0] > middle;
        Some(Self { middle, deviation, spread, kept, begins_high, frequency, step, stretch })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f64 = 500_000.0;

    /// Tones of `hz` in turn, 200 samples each, 40 of them, over 1000 samples of nothing.
    fn keyed_in(band: (f64, f64), hz: [f64; 2]) -> Vec<Keyed> {
        let mut turn = 0f64;
        let mut iq = vec![C32::default(); 10_000];
        for (i, z) in iq[1_000..9_000].iter_mut().enumerate() {
            turn = (turn + hz[i / 200 % 2] / RATE).fract();
            let (s, c) = (core::f64::consts::TAU * turn).sin_cos();
            *z = C32::new(c as f32, s as f32);
        }
        Record { iq: &iq, rate: RATE, band, noise: 1e-10 }.keyed()
    }

    #[test]
    fn a_band_as_wide_as_the_channel_is_read_unfiltered_and_a_narrow_one_filtered() {
        for band in [(-60e3, 60e3), (-240e3, 240e3)] {
            let got = keyed_in(band, [40e3, -20e3]);
            assert_eq!(got.len(), 1, "{band:?}");
            let k = &got[0];
            assert!((k.mark - 40e3).abs() < 500.0 && (k.space + 20e3).abs() < 500.0, "{k:?}");
            assert_eq!((k.runs.len(), k.lead), (40, 0.0), "{band:?}");
            assert!(k.runs.iter().all(|r| (r - 200.0).abs() < 4.0), "{:?}", k.runs);
            let sum = k.lead + k.runs.iter().sum::<f64>();
            assert!((sum - (k.off - k.on)).abs() < 1e-6, "the runs fill the burst: {sum}");
        }
    }

    #[test]
    fn nothing_and_what_hardly_stands_out_of_the_noise_hold_no_part() {
        let of = |power: f32, noise: f64| {
            let iq = [];
            let r = Record { iq: &iq, rate: RATE, band: (0.0, 0.0), noise: 0.0 };
            r.parts(&[power; 2_000], noise)
        };
        assert_eq!(of(0.5, 1.0), vec![], "less than the noise");
        assert_eq!(of(1.3, 1.0), vec![], "less than it must stand out");
        assert_eq!(of(2.0, 1.0), vec![(0, 2_000, 2.0)]);
    }

    #[test]
    fn a_frequency_that_never_moves_has_no_two_tones_and_no_edge_no_passage() {
        assert!(Tones::of(vec![1_000.0; 64], 1, 2).is_none());
        let t = Tones::of([[2e4f32; 8], [-2e4; 8]].concat(), 1, 2).unwrap();
        assert_eq!((t.middle, t.deviation), (0.0, 2e4));
        assert_eq!((t.passage(&[]), t.passage(&[7.5])), (0.0, 0.0));
    }
}
