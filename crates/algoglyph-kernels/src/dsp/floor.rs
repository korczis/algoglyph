//! The noise floor as a curve along the band: at each place an ordered statistic of the levels
//! around it (OS-CFAR: Rohling 1983, IEEE Trans. AES 19(4)), brought to the mean of the noise.
//!
//! One median for the whole band is wrong wherever the noise is not flat, and everywhere once
//! signals fill half of it. [`LocalFloor`] takes a low rank of a window instead: signals only add
//! power, so they push the noise up the order but leave its low ranks to it, until they fill most
//! of the window. A mean of the window's levels would follow its strongest signal.
//!
//! Noise averaged over `m` spectra is gamma distributed with shape `m`, so a rank of it stands a
//! known distance from its mean; [`noise_quantile_db`] gives the distance and the curve is raised
//! by it. The same distribution gives [`threshold_db`], the level that noise alone exceeds with a
//! chosen probability. Both use the Wilson-Hilferty cube, within 0.35 dB of the exact quantile for
//! the ranks used here (the tests hold it to the closed form at `m` = 1).
//!
//! The rank is taken at a few points of the band and drawn straight between them in dB, so the
//! work does not grow with the display. Levels may be given in dB: an order does not change.
//!
//! Nothing here is the only way to do it. A floor is anything that implements [`Floor`], a plain
//! closure included, and [`super::spectrum::Spectrum::refloor`] takes any: replace the measurement,
//! wrap another one and change what it answers, or answer a curve of your own. [`stretch`] draws a
//! curve given at a few points, so a script needs to say no more than those. See it work:
//! `cargo run -p algoglyph-kernels --example noise_floor`.
//!
//! ```
//! use algoglyph_kernels::dsp::floor::{Floor, FloorRules, LocalFloor};
//! use algoglyph_kernels::dsp::spectrum::{PeakRules, SpectrumAnalyzer};
//! use algoglyph_kernels::dsp::synth::add_noise;
//! use algoglyph_kernels::dsp::C32;
//!
//! let mut iq = vec![C32::default(); 8 * 4096];
//! add_noise(&mut iq, -40.0, 1);
//! let mut analyser = SpectrumAnalyzer::new(4096, 1024).unwrap();
//! analyser.process(&iq);
//! let seen = analyser.take().unwrap();
//!
//! // replace the median by the local floor
//! let mut local = LocalFloor::new(4096, FloorRules::default()).unwrap();
//! seen.refloor(&mut local);
//!
//! // intercept it: measure as before, then lift what this antenna is known to hum at
//! seen.refloor(&mut |levels: &[f32], averages: u32, out: &mut [f32]| {
//!     local.measure(levels, averages, out);
//!     out[100..140].iter_mut().for_each(|v| *v += 12.0);
//! });
//!
//! // nothing in this noise stands 30 dB above its floor
//! let rules = PeakRules { margin_db: 30.0, count: 1, min_separation: 1 };
//! let mut found = 0;
//! seen.peaks(rules, |_| found += 1);
//! assert_eq!(found, 0);
//!
//! // inject a curve of your own: the peaks are held against whatever stands there
//! seen.floor_mut().fill(-200.0);
//! seen.peaks(rules, |_| found += 1);
//! assert_eq!(found, 1);
//! ```

/// What says where the noise stands along a band. A closure of the same arguments is one.
pub trait Floor {
    /// `levels` are the transform's bins in dB, lowest frequency first, each averaged over
    /// `averages` spectra. `out` holds the floor so far, evenly spaced over the same band, and
    /// takes the new one, so a floor may also correct the one before it.
    fn measure(&mut self, levels: &[f32], averages: u32, out: &mut [f32]);
}

impl<F: FnMut(&[f32], u32, &mut [f32])> Floor for F {
    fn measure(&mut self, levels: &[f32], averages: u32, out: &mut [f32]) {
        self(levels, averages, out);
    }
}

/// Draw the curve given at `points`, evenly spaced from one end of the band to the other, straight
/// between them into `out`; one point is a flat line, none leaves `out` as it is.
///
/// ```
/// let mut out = [0.0; 4];
/// algoglyph_kernels::dsp::floor::stretch(&[0.0, 8.0], &mut out);
/// assert_eq!(out, [1.0, 3.0, 5.0, 7.0]);
/// ```
pub fn stretch(points: &[f32], out: &mut [f32]) {
    let Some(last) = points.len().checked_sub(1) else {
        return;
    };
    let bins = out.len() as f32;
    for (k, o) in out.iter_mut().enumerate() {
        let x = (k as f32 + 0.5) / bins * last as f32;
        let i = (x as usize).min(last.saturating_sub(1));
        let (a, b) = (points[i], points[(i + 1).min(last)]);
        *o = a + (b - a) * (x - i as f32);
    }
}

/// Where the floor is measured and how: [`FloorRules::default`] suits a band with stations up to
/// a tenth of its width.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FloorRules {
    /// The points along the band at which it is measured, at least 2.
    pub points: usize,
    /// The part of the band each measurement looks at, above 0 and at most 1. A signal wider than
    /// about half of it is taken for noise.
    pub reach: f64,
    /// The rank taken, as a part of the window, 0.1 to 0.5 (0.5 is the median).
    pub rank: f64,
}

impl Default for FloorRules {
    fn default() -> Self {
        Self {
            points: 33,
            reach: 0.25,
            rank: 0.2,
        }
    }
}

/// The fewest levels a measurement may look at.
pub const FEWEST: usize = 16;

/// The standard normal quantile, Abramowitz and Stegun 26.2.23 (error below 4.5e-4).
fn normal_quantile(p: f64) -> f64 {
    let tail = p.min(1.0 - p);
    let t = (-2.0 * tail.ln()).sqrt();
    let z = t
        - (2.515517 + t * (0.802853 + t * 0.010328))
            / (1.0 + t * (1.432788 + t * (0.189269 + t * 0.001308)));
    if p < 0.5 {
        -z
    } else {
        z
    }
}

/// The level, in dB from the mean, below which noise averaged over `averages` spectra lies with
/// probability `p` (between 0 and 1, neither).
pub fn noise_quantile_db(averages: u32, p: f64) -> f64 {
    let v = 1.0 / (9.0 * f64::from(averages.max(1)));
    30.0 * (1.0 - v + normal_quantile(p) * v.sqrt()).max(1e-3).log10()
}

/// The level, in dB above the mean of the noise, that the strongest of `group` independent bins of
/// noise exceeds with probability `false_alarm`, each averaged over `averages` spectra.
///
/// ```
/// use algoglyph_kernels::dsp::floor::threshold_db;
/// // one false alarm in ten thousand bins: averaging 16 spectra buys about 6 dB
/// let (one, sixteen) = (threshold_db(1, 1, 1e-4), threshold_db(16, 1, 1e-4));
/// assert!((9.0..10.5).contains(&one) && (3.0..4.0).contains(&sixteen));
/// ```
pub fn threshold_db(averages: u32, group: usize, false_alarm: f64) -> f64 {
    // 1 - (1 - q)^group = false_alarm, without losing a small q to rounding
    let q = -((-false_alarm).ln_1p() / group.max(1) as f64).exp_m1();
    noise_quantile_db(averages, 1.0 - q)
}

/// The floor's measurement for spectra of one size. It allocates only when it is made.
#[derive(Clone, Debug)]
pub struct LocalFloor {
    rank: usize,
    p: f64,
    at: Vec<f32>,
    window: Vec<f32>,
}

impl LocalFloor {
    /// For spectra of `size` levels; `None` where `rules` are out of range or a window would hold
    /// fewer than [`FEWEST`] levels.
    pub fn new(size: usize, rules: FloorRules) -> Option<Self> {
        let FloorRules { points, reach, rank } = rules;
        let fits = (2..=size).contains(&points)
            && reach > 0.0
            && reach <= 1.0
            && (0.1..=0.5).contains(&rank);
        let window = (reach * size as f64).round();
        if !fits || window < FEWEST as f64 {
            return None;
        }
        let window = window as usize;
        Some(Self {
            rank: ((window as f64 * rank) as usize).min(window - 1),
            p: rank,
            at: vec![0.0; points],
            window: vec![0.0; window],
        })
    }

    /// The floor last measured, at its points alone.
    pub fn points(&self) -> &[f32] {
        &self.at
    }
}

impl Floor for LocalFloor {
    /// The mean of the noise along `levels`. Levels of another size than this was made for change
    /// nothing if they do not fill a window.
    fn measure(&mut self, levels: &[f32], averages: u32, out: &mut [f32]) {
        if levels.len() < self.window.len() {
            return;
        }
        let (n, w, last) = (levels.len(), self.window.len(), self.at.len() - 1);
        let raise = noise_quantile_db(averages, self.p) as f32;
        for (i, at) in self.at.iter_mut().enumerate() {
            // at the edges the window stays whole and lies inside the band
            let start = (i * (n - 1) / last).saturating_sub(w / 2).min(n - w);
            self.window.copy_from_slice(&levels[start..start + w]);
            let (_, v, _) = self.window.select_nth_unstable_by(self.rank, f32::total_cmp);
            *at = *v - raise;
        }
        stretch(&self.at, out);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Levels in dB of noise whose mean is `mean(k)` dB, averaged over `m` spectra.
    struct Noise(u64);
    impl Noise {
        fn unit(&mut self) -> f64 {
            self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
            let mut z = self.0;
            z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
            z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
            ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
        }
        fn levels(&mut self, n: usize, m: u32, mean: impl Fn(usize) -> f64) -> Vec<f32> {
            (0..n)
                .map(|k| {
                    let e: f64 = (0..m).map(|_| -(1.0 - self.unit()).ln()).sum();
                    (mean(k) + 10.0 * (e / f64::from(m)).log10()) as f32
                })
                .collect()
        }
    }

    fn rank_of(levels: &[f32], p: f64) -> f32 {
        let mut v = levels.to_vec();
        v.sort_unstable_by(f32::total_cmp);
        v[(v.len() as f64 * p) as usize]
    }

    /// The largest error of a floor against the truth, away from nothing: every bin counts.
    fn worst(got: impl Fn(usize) -> f64, truth: impl Fn(usize) -> f64, n: usize) -> f64 {
        (0..n).map(|k| (got(k) - truth(k)).abs()).fold(0.0, f64::max)
    }

    #[test]
    fn the_quantiles_are_the_gamma_distributions() {
        // one spectrum: noise power is exponential, and its quantile is -ln(1 - p)
        for p in [0.1, 0.2, 0.25, 0.5, 0.9, 0.99, 0.9999] {
            let exact = 10.0 * (-(1.0f64 - p).ln()).log10();
            let got = noise_quantile_db(1, p);
            assert!((got - exact).abs() < 0.35, "{p}: {got} {exact}");
        }
        // more averages: narrower, around the mean
        assert!(noise_quantile_db(8, 0.2) > noise_quantile_db(1, 0.2));
        assert!(noise_quantile_db(1000, 0.2).abs() < 0.15);
        assert_eq!(noise_quantile_db(0, 0.2), noise_quantile_db(1, 0.2));
    }

    #[test]
    fn noise_exceeds_the_threshold_as_often_as_asked() {
        let mut noise = Noise(7);
        for (m, group) in [(1, 1), (1, 4), (8, 1), (8, 4)] {
            for asked in [1e-2, 1e-3] {
                let least = threshold_db(m, group, asked) as f32;
                let trials = 400_000 / group;
                let over = noise
                    .levels(trials * group, m, |_| 0.0)
                    .chunks(group)
                    .filter(|g| g.iter().any(|&v| v > least))
                    .count();
                let got = over as f64 / trials as f64;
                assert!((0.5..1.6).contains(&(got / asked)), "{m} {group} {asked}: {got}");
            }
        }
    }

    #[test]
    fn flat_noise_reads_its_mean_everywhere() {
        let mut noise = Noise(1);
        for (n, m) in [(1024, 4), (4096, 1), (4096, 16), (16_384, 8)] {
            let levels = noise.levels(n, m, |_| -80.0);
            let mut out = vec![0.0; 1024];
            LocalFloor::new(n, FloorRules::default()).unwrap().measure(&levels, m, &mut out);
            let off = worst(|k| f64::from(out[k]), |_| -80.0, 1024);
            // 256 levels to a window at the least: the rank itself scatters by a few tenths
            assert!(off < 1.2, "{n} {m}: {off}");
        }
    }

    /// The scene one median cannot read: noise that slopes by 10 dB, and stations on `busy` of the
    /// band. The local floor must beat both the median and one low rank of the whole band, else
    /// the simpler of them would do.
    #[test]
    fn a_sloping_crowded_band_is_read_better_than_by_one_number() {
        let (n, m) = (4096usize, 8);
        let truth = |k: usize| -85.0 + 10.0 * k as f64 / n as f64;
        for busy in [0.0, 0.3, 0.6] {
            let mean = |k: usize| truth(k) + if (k % 341) as f64 / 341.0 < busy { 30.0 } else { 0.0 };
            let levels = Noise(3).levels(n, m, mean);
            let mut out = vec![0.0; n];
            LocalFloor::new(n, FloorRules::default()).unwrap().measure(&levels, m, &mut out);
            let local = worst(|k| f64::from(out[k]), truth, n);
            let one = |p: f64| {
                let v = f64::from(rank_of(&levels, p)) - noise_quantile_db(m, p);
                worst(|_| v, truth, n)
            };
            let (median, low) = (one(0.5), one(0.2));
            println!("busy {busy}: local {local:.2} dB, median {median:.2}, low rank {low:.2}");
            assert!(local < 3.0, "{busy}: {local}");
            assert!(local + 2.0 < low.min(median), "{busy}: {local} {median} {low}");
        }
    }

    #[test]
    fn a_signal_wider_than_its_window_is_taken_for_noise() {
        // the limit the rules state: a multiplex over the whole window raises the floor with it
        let levels = Noise(5).levels(4096, 8, |k| if k < 2048 { -50.0 } else { -80.0 });
        let mut out = vec![0.0; 1024];
        LocalFloor::new(4096, FloorRules::default()).unwrap().measure(&levels, 8, &mut out);
        assert!(out[128] > -52.0 && out[1000] < -79.0, "{} {}", out[128], out[1000]);
    }

    #[test]
    fn a_curve_is_drawn_straight_between_its_points() {
        let mut out = [9.0; 4];
        stretch(&[], &mut out);
        assert_eq!(out, [9.0; 4]);
        stretch(&[-3.0], &mut out);
        assert_eq!(out, [-3.0; 4]);
        stretch(&[0.0, 8.0], &mut out);
        assert_eq!(out, [1.0, 3.0, 5.0, 7.0]);
        stretch(&[0.0, 8.0, 0.0], &mut out);
        assert_eq!(out, [2.0, 6.0, 6.0, 2.0]);
    }

    #[test]
    fn levels_too_few_for_the_window_change_nothing() {
        let mut f = LocalFloor::new(4096, FloorRules::default()).unwrap();
        let mut out = [1.0; 8];
        f.measure(&[-80.0; 64], 1, &mut out);
        assert_eq!(out, [1.0; 8]);
        f.measure(&[-80.0; 4096], 1000, &mut out);
        assert_eq!(f.points().len(), 33);
        assert!(out.iter().chain(f.points()).all(|v| (v + 80.0).abs() < 0.2));
    }

    #[test]
    fn rules_out_of_range_are_refused() {
        let ok = FloorRules::default();
        assert!(LocalFloor::new(64, ok).is_some());
        for (size, r) in [
            (32, ok),
            (4096, FloorRules { points: 1, ..ok }),
            (64, FloorRules { points: 65, ..ok }),
            (4096, FloorRules { reach: 0.0, ..ok }),
            (4096, FloorRules { reach: 1.1, ..ok }),
            (4096, FloorRules { reach: f64::NAN, ..ok }),
            (4096, FloorRules { rank: 0.09, ..ok }),
            (4096, FloorRules { rank: 0.6, ..ok }),
        ] {
            assert!(LocalFloor::new(size, r).is_none(), "{size} {r:?}");
        }
    }

    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn throughput() {
        for n in [1024, 4096, 16_384] {
            let levels = Noise(9).levels(n, 4, |_| -80.0);
            let (mut f, mut out) = (LocalFloor::new(n, FloorRules::default()).unwrap(), vec![0.0; 1024]);
            let mut best = f64::INFINITY;
            for _ in 0..200 {
                let start = std::time::Instant::now();
                f.measure(std::hint::black_box(&levels), 4, &mut out);
                std::hint::black_box(&out);
                best = best.min(start.elapsed().as_secs_f64());
            }
            println!("local floor of {n}: {:.0} us", best * 1e6);
        }
    }
}
