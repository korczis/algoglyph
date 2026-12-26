//! A numerically controlled oscillator: mixes a stream by `-freq`, so a signal at `freq` lands at
//! zero. The phase is kept in double precision across calls; within a call the phasor turns by
//! complex multiplication from an exact start, so the error never accumulates past one block.

use super::C32;

/// A phase-continuous mixer.
#[derive(Clone, Debug)]
pub struct Nco {
    /// Cycles per sample.
    step: f64,
    /// The phase in cycles, in [0, 1).
    phase: f64,
}

impl Nco {
    /// An oscillator at `freq` Hz for a stream at `rate` samples per second.
    pub fn new(freq: f64, rate: f64) -> Self {
        Self {
            step: freq / rate,
            phase: 0.0,
        }
    }

    /// Turn at `freq` Hz from now on, from the phase it has.
    pub fn retune(&mut self, freq: f64, rate: f64) {
        self.step = freq / rate;
    }

    /// Multiply `x` by e^(-j 2 pi freq t), in place.
    pub fn mix(&mut self, x: &mut [C32]) {
        let tau = 2.0 * core::f64::consts::PI;
        let (mut re, mut im) = ((tau * self.phase).cos(), -(tau * self.phase).sin());
        let (sr, si) = ((tau * self.step).cos(), -(tau * self.step).sin());
        for v in x.iter_mut() {
            let (a, b) = (v.re as f64, v.im as f64);
            *v = C32::new((a * re - b * im) as f32, (a * im + b * re) as f32);
            let r = re * sr - im * si;
            im = re * si + im * sr;
            re = r;
        }
        self.phase = (self.phase + self.step * x.len() as f64).rem_euclid(1.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn brings_a_carrier_to_dc() {
        let (rate, f) = (1_000_000.0, 123_456.0);
        let tau = 2.0 * core::f64::consts::PI;
        let mut x: Vec<C32> = (0..100_000)
            .map(|i| {
                let p = tau * f * i as f64 / rate;
                C32::new(p.cos() as f32, p.sin() as f32)
            })
            .collect();
        let mut nco = Nco::new(f, rate);
        for chunk in x.chunks_mut(4_097) {
            nco.mix(chunk);
        }
        for v in &x {
            assert!((v.re - 1.0).abs() < 1e-4 && v.im.abs() < 1e-4, "{v:?}");
        }
    }
}
