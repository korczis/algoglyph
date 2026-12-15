//! Rational polyphase resampling: up by `L`, filter, down by `M`, computing only the outputs
//! kept and never the inserted zeros. The state carries across calls.

use super::{fir, Sample};

/// A resampler from `rate * L / M`, with its anti-imaging and anti-aliasing filter.
#[derive(Clone, Debug)]
pub struct Resampler<T: Sample> {
    up: usize,
    down: usize,
    /// `phases[p][j]` = h[p + j * up] * up: the taps that meet input sample n - j at phase p.
    phases: Vec<Vec<f32>>,
    /// The last `hist` inputs, then the block being processed.
    buf: Vec<T>,
    hist: usize,
    /// The next output's time in the up-sampled stream, relative to `buf[0]` times `up`.
    t: usize,
}

impl<T: Sample> Resampler<T> {
    /// A resampler by `up / down` whose filter passes `pass` and stops from `stop` (both in Hz
    /// at the input rate `rate`), attenuating the stopband by `atten_db` dB.
    pub fn new(rate: f64, up: usize, down: usize, pass: f64, stop: f64, atten_db: f64) -> Self {
        assert!(up >= 1 && down >= 1, "need up, down >= 1");
        let fs = rate * up as f64;
        let taps = fir::lowpass(pass / fs, stop / fs, atten_db);
        Self::with_taps(&taps, up, down)
    }

    /// A resampler with the given filter, designed at the up-sampled rate.
    pub fn with_taps(taps: &[f32], up: usize, down: usize) -> Self {
        let per = taps.len().div_ceil(up);
        let phases = (0..up)
            .map(|p| {
                (0..per)
                    .map(|j| taps.get(p + j * up).map_or(0.0, |&h| h * up as f32))
                    .collect()
            })
            .collect();
        Self {
            up,
            down,
            phases,
            buf: vec![T::default(); per - 1],
            hist: per - 1,
            t: (per - 1) * up,
        }
    }

    /// The ratio as `(up, down)`.
    pub fn ratio(&self) -> (usize, usize) {
        (self.up, self.down)
    }

    /// Resample `input` and append the outputs to `out`.
    pub fn process(&mut self, input: &[T], out: &mut Vec<T>) {
        self.buf.extend_from_slice(input);
        let len = self.buf.len();
        // An output at up-sampled time t uses input n = t / up and the `per` inputs before it.
        while self.t / self.up < len {
            let n = self.t / self.up;
            let taps = &self.phases[self.t % self.up];
            let mut acc = T::default();
            for (j, &k) in taps.iter().enumerate() {
                acc += self.buf[n - j].scale(k);
            }
            out.push(acc);
            self.t += self.down;
        }
        let drop = len - self.hist;
        self.buf.copy_within(drop.., 0);
        self.buf.truncate(self.hist);
        self.t -= drop * self.up;
    }
}

#[cfg(test)]
mod tests {
    use super::super::measure;
    use super::*;

    fn tone(rate: f64, f: f64, n: usize) -> Vec<f32> {
        (0..n)
            .map(|i| (2.0 * core::f64::consts::PI * f * i as f64 / rate).sin() as f32)
            .collect()
    }

    #[test]
    fn output_length_follows_the_ratio() {
        let mut r = Resampler::<f32>::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 70.0);
        let mut out = Vec::new();
        r.process(&vec![0.0; 80_000], &mut out);
        assert!((out.len() as i64 - 48_000).abs() <= 1, "{}", out.len());
        assert_eq!(r.ratio(), (3, 5));
    }

    #[test]
    fn a_tone_keeps_its_frequency_and_level() {
        let mut r = Resampler::<f32>::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 70.0);
        let mut out = Vec::new();
        r.process(&tone(80_000.0, 1_000.0, 40_000), &mut out);
        let y = &out[2_000..];
        let rms = (y.iter().map(|v| v * v).sum::<f32>() / y.len() as f32).sqrt();
        assert!(
            (rms - core::f32::consts::FRAC_1_SQRT_2).abs() < 0.005,
            "rms {rms}"
        );
        let f = measure::dominant_frequency(y, 48_000.0);
        assert!((f - 1_000.0).abs() < 5.0, "{f}");
    }

    #[test]
    fn rejects_what_would_alias() {
        // 21 kHz at 80 kHz would fold to 27 kHz... above the new Nyquist (24 kHz): it must go.
        let mut r = Resampler::<f32>::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 70.0);
        let mut out = Vec::new();
        r.process(&tone(80_000.0, 21_000.0, 40_000), &mut out);
        let y = &out[2_000..];
        let rms = (y.iter().map(|v| v * v).sum::<f32>() / y.len() as f32).sqrt();
        assert!(
            20.0 * (rms / core::f32::consts::FRAC_1_SQRT_2).log10() < -65.0,
            "leak {rms}"
        );
    }

    #[test]
    fn any_block_size_gives_the_same_stream() {
        let x = tone(80_000.0, 3_000.0, 5_000);
        let mut whole = Vec::new();
        Resampler::<f32>::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 60.0).process(&x, &mut whole);
        for block in [1, 3, 17, 640, 4_999] {
            let mut r = Resampler::<f32>::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 60.0);
            let mut out = Vec::new();
            for c in x.chunks(block) {
                r.process(c, &mut out);
            }
            assert_eq!(out, whole, "block {block}");
        }
    }
}
