//! The One Euro filter (Casiez, Roussel, Vogel, CHI 2012): a first-order low-pass whose cutoff
//! rises with the signal's speed. Slow, it smooths; fast, it follows.
//!
//! For a sample `x` a time `dt` after the last one, with `x̂` the last output:
//!
//! ```text
//!   α(f)   = 1 / (1 + τ/dt),  τ = 1 / (2πf)
//!   dx̂    += α(d_cutoff) · ((x − x̂)/dt − dx̂)
//!   cutoff = min_cutoff + beta · |dx̂|
//!   x̂     += α(cutoff) · (x − x̂)
//! ```
//!
//! The speed is taken from the last *output*, as the paper's algorithm does, not from the last
//! input. This module has no dependency and allocates nothing.

/// Largest number of channels a bank holds.
pub const MAX_CHANNELS: usize = 256;

/// A bank of One Euro filters sharing one clock and one set of parameters.
#[derive(Clone, Debug)]
pub struct OneEuroBank {
    channels: usize,
    min_cutoff: f64,
    beta: f64,
    d_cutoff: f64,
    x: [f64; MAX_CHANNELS],
    dx: [f64; MAX_CHANNELS],
    t_prev: f64,
    primed: bool,
}

/// The weight a first-order low-pass of this cutoff (Hz) gives a sample `dt` seconds later.
fn alpha(cutoff: f64, dt: f64) -> f64 {
    let tau = 1.0 / (2.0 * core::f64::consts::PI * cutoff);
    1.0 / (1.0 + tau / dt)
}

impl OneEuroBank {
    pub const fn new() -> Self {
        Self {
            channels: 0,
            min_cutoff: 1.0,
            beta: 0.0,
            d_cutoff: 1.0,
            x: [0.0; MAX_CHANNELS],
            dx: [0.0; MAX_CHANNELS],
            t_prev: 0.0,
            primed: false,
        }
    }

    /// Sets the parameters (cutoffs in Hz, beta in Hz per unit of speed) and forgets the
    /// history. Channels beyond [`MAX_CHANNELS`] are clamped.
    pub fn init(&mut self, channels: usize, min_cutoff: f64, beta: f64, d_cutoff: f64) {
        self.channels = channels.min(MAX_CHANNELS);
        self.min_cutoff = min_cutoff;
        self.beta = beta;
        self.d_cutoff = d_cutoff;
        self.reset();
    }

    pub fn reset(&mut self) {
        self.primed = false;
        self.x = [0.0; MAX_CHANNELS];
        self.dx = [0.0; MAX_CHANNELS];
    }

    pub fn channels(&self) -> usize {
        self.channels
    }

    /// Filters `input` at time `t_ms` into `output`. The first sample passes through (a value
    /// that is not finite there reads as 0); later, a sample that does not move time forward, or
    /// a value that is not finite, repeats the last output.
    pub fn filter(&mut self, t_ms: f64, input: &[f32], output: &mut [f32]) {
        let n = self.channels.min(input.len()).min(output.len());
        if !self.primed {
            for i in 0..n {
                let v = input[i] as f64;
                self.x[i] = if v.is_finite() { v } else { 0.0 };
                self.dx[i] = 0.0;
                output[i] = self.x[i] as f32;
            }
            self.t_prev = t_ms;
            self.primed = true;
            return;
        }
        let dt = (t_ms - self.t_prev) / 1000.0;
        // written so that a time that is not a number does not advance either
        if dt.is_nan() || dt <= 0.0 {
            for i in 0..n {
                output[i] = self.x[i] as f32;
            }
            return;
        }
        self.t_prev = t_ms;
        let a_d = alpha(self.d_cutoff, dt);
        for i in 0..n {
            let v = input[i] as f64;
            if !v.is_finite() {
                output[i] = self.x[i] as f32;
                continue;
            }
            let d = (v - self.x[i]) / dt;
            self.dx[i] += a_d * (d - self.dx[i]);
            let cutoff = self.min_cutoff + self.beta * self.dx[i].abs();
            self.x[i] += alpha(cutoff, dt) * (v - self.x[i]);
            output[i] = self.x[i] as f32;
        }
    }
}

impl Default for OneEuroBank {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bank(channels: usize, min_cutoff: f64, beta: f64) -> OneEuroBank {
        let mut b = OneEuroBank::default();
        b.init(channels, min_cutoff, beta, 1.0);
        b
    }

    #[test]
    fn constant_input_is_untouched() {
        let mut b = bank(3, 1.0, 0.0);
        let mut out = [0.0f32; 3];
        for i in 0..100 {
            b.filter(i as f64 * 33.0, &[0.25, -1.5, 3.0], &mut out);
            assert_eq!(out, [0.25, -1.5, 3.0]);
        }
    }

    #[test]
    fn a_step_converges() {
        let mut b = bank(1, 1.0, 0.0);
        let mut out = [0.0f32; 1];
        b.filter(0.0, &[0.0], &mut out);
        let mut prev = 0.0;
        for i in 1..=90 {
            b.filter(i as f64 * 1000.0 / 30.0, &[1.0], &mut out);
            assert!(out[0] >= prev, "monotone towards the step");
            prev = out[0];
        }
        assert!((out[0] - 1.0).abs() < 1e-3, "converged to {}", out[0]);
    }

    #[test]
    fn jitter_is_reduced() {
        let mut b = bank(1, 1.0, 0.0);
        let mut out = [0.0f32; 1];
        let (mut raw, mut smooth, mut last_raw, mut last_smooth) = (0.0, 0.0, 0.0f64, 0.0f64);
        for i in 0..600 {
            // a slow sine plus alternating noise of ±0.01, at 30 samples a second
            let t = i as f64 * 1000.0 / 30.0;
            let x = (t / 1000.0).sin() * 0.1 + if i % 2 == 0 { 0.01 } else { -0.01 };
            b.filter(t, &[x as f32], &mut out);
            if i > 30 {
                raw += (x - last_raw).abs();
                smooth += (out[0] as f64 - last_smooth).abs();
            }
            last_raw = x;
            last_smooth = out[0] as f64;
        }
        assert!(raw / smooth > 3.0, "jitter reduced by {}", raw / smooth);
    }

    #[test]
    fn time_that_stands_still_repeats_the_last_output() {
        let mut b = bank(1, 1.0, 0.0);
        let mut out = [0.0f32; 1];
        b.filter(10.0, &[1.0], &mut out);
        for t in [10.0, 3.0, f64::NAN] {
            b.filter(t, &[5.0], &mut out);
            assert_eq!(out[0], 1.0, "t = {t}");
        }
        b.filter(43.0, &[f32::NAN], &mut out);
        assert_eq!(out[0], 1.0);
    }

    #[test]
    fn a_first_value_that_is_not_finite_reads_as_zero_and_reset_forgets() {
        let mut b = bank(MAX_CHANNELS + 1, 1.0, 0.0);
        assert_eq!(b.channels(), MAX_CHANNELS);
        let mut out = [9.0f32; 2];
        b.filter(0.0, &[f32::INFINITY, 4.0], &mut out);
        assert_eq!(out, [0.0, 4.0]);
        b.reset();
        b.filter(0.0, &[7.0, 8.0], &mut out);
        assert_eq!(out, [7.0, 8.0]);
    }

    /// The lag behind a steady ramp of `speed`, in seconds, once the filter has settled.
    fn ramp_lag(min_cutoff: f64, beta: f64, speed: f64, dt: f64) -> f64 {
        let mut b = bank(1, min_cutoff, beta);
        let mut out = [0.0f32; 1];
        let mut x = 0.0;
        for k in 0..2000 {
            x = speed * k as f64 * dt;
            b.filter(k as f64 * dt * 1000.0, &[x as f32], &mut out);
        }
        (x - out[0] as f64) / speed
    }

    #[test]
    fn with_beta_zero_a_ramp_is_followed_one_time_constant_late() {
        // x̂ lags a ramp by (1 − α)/α · dt, and α = 1/(1 + τ/dt) makes that τ = 1/(2πf), whatever dt
        for (f, dt) in [(1.0, 1.0 / 60.0), (2.0, 1.0 / 60.0), (1.0, 1.0 / 30.0)] {
            let tau = 1.0 / (2.0 * core::f64::consts::PI * f);
            assert!((ramp_lag(f, 0.0, 10.0, dt) - tau).abs() < 1e-4);
        }
    }

    #[test]
    fn with_beta_the_lag_is_the_root_of_its_own_equation() {
        // settled on a ramp of speed v, x − x̂ before the update is v(L + dt), so dx̂ = v(1 + L/dt)
        // and L = 1/(2π(f + βv(1 + L/dt))): 2πβv/dt · L² + 2π(f + βv) · L − 1 = 0
        let (f, beta, v, dt) = (1.0, 0.007, 600.0, 1.0 / 60.0);
        let pi2 = 2.0 * core::f64::consts::PI;
        let (a, b) = (pi2 * beta * v / dt, pi2 * (f + beta * v));
        let want = (-b + (b * b + 4.0 * a).sqrt()) / (2.0 * a);
        assert!((want - 0.01685).abs() < 1e-5, "{want}");
        assert!(
            (ramp_lag(f, beta, v, dt) - want).abs() < 1e-4,
            "{}",
            ramp_lag(f, beta, v, dt)
        );
    }
}
