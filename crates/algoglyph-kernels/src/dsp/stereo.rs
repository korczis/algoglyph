//! FM stereo: the 19 kHz pilot recovered by a phase-locked loop, the L-R channel brought down
//! from the 38 kHz suppressed carrier (twice the pilot's phase), and how much of it to let in.
//!
//! The multiplex is `M + p sin(t) + S sin(2t) + rds(3t)`, with `t` the pilot's phase,
//! `M = (L+R)/2` and `S = (L-R)/2` (both scaled by the same deviation). The loop's phase
//! detector is the multiplex times `cos(phi)`, which averages to `p/2 sin(t - phi)`; it is
//! divided by the measured `p/2`, so the loop's bandwidth does not depend on how loud the pilot
//! is. Locked, `2 x(t) sin(2 phi)` averages to `S`. Its noise is worse than the mono channel's:
//! the discriminator's noise grows as `f^2`, and `S` comes from 23-53 kHz. [`side_noise_ratio`]
//! gives by how much, and [`stereo_share`] how much of `S` keeps the audio at a target SNR.

use core::f64::consts::TAU;

/// The pilot's frequency, Hz.
pub const PILOT: f64 = 19_000.0;
/// The loop's natural frequency, Hz, and damping.
pub const LOOP_HZ: f64 = 20.0;
const DAMPING: f64 = core::f64::consts::FRAC_1_SQRT_2;
/// The pilot is taken as present above this amplitude (a fraction of full deviation; broadcasts
/// send 8-10 %).
pub const PILOT_MIN: f64 = 0.02;
/// Lock and level measurements average over this, seconds.
const LOCK_SECONDS: f64 = 0.1;

/// The noise of the de-emphasised L-R channel over the mono channel's, both over 30 Hz-15 kHz,
/// for de-emphasis `tau`: both sidebands of 38 kHz, each `f^2`-shaped (about 117, +20.7 dB, at
/// 50 us).
pub fn side_noise_ratio(tau: f64) -> f64 {
    let a = TAU * tau;
    let d = |f: f64| 1.0 / (1.0 + (a * f).powi(2));
    let (lo, hi, n) = (30.0, 15_000.0, 3_000);
    let step = (hi - lo) / n as f64;
    let (mut side, mut mono) = (0.0, 0.0);
    for i in 0..n {
        let f = lo + (i as f64 + 0.5) * step;
        let c = 2.0 * PILOT;
        side += ((c + f).powi(2) + (c - f).powi(2)) * d(f);
        mono += f * f * d(f);
    }
    side / mono
}

/// How much of the L-R channel (0 mono .. 1 full stereo) keeps the audio's SNR at `target_db`
/// when the mono SNR is `snr_db`: adding `g * S` adds `g^2` of the side noise.
pub fn stereo_share(snr_db: f64, target_db: f64, tau: f64) -> f64 {
    let room = 10f64.powf((snr_db - target_db) / 10.0) - 1.0;
    if room <= 0.0 {
        return 0.0;
    }
    (room / side_noise_ratio(tau)).sqrt().min(1.0)
}

/// The pilot's phase-locked loop.
#[derive(Clone, Debug)]
pub struct PilotPll {
    /// The loop's phase, radians, wrapped to [0, 2 pi).
    phase: f64,
    /// Whole pilot cycles counted since the start (RDS clocks its bits from these).
    cycles: u64,
    /// Radians per sample, and its rest value.
    step: f64,
    rest: f64,
    kp: f64,
    ki: f64,
    integ: f64,
    /// Averages of x sin(phi) (half the pilot's amplitude) and x cos(phi) (the phase error).
    i_avg: f64,
    q_avg: f64,
    k_avg: f64,
}

impl PilotPll {
    pub fn new(rate: f64) -> Self {
        let wn = TAU * LOOP_HZ / rate;
        let rest = TAU * PILOT / rate;
        Self {
            phase: 0.0,
            cycles: 0,
            step: rest,
            rest,
            kp: 2.0 * DAMPING * wn,
            ki: wn * wn,
            integ: 0.0,
            i_avg: 0.0,
            q_avg: 0.0,
            k_avg: 1.0 - (-1.0 / (rate * LOCK_SECONDS)).exp(),
        }
    }

    /// Advance by one sample `x` of the multiplex; returns (sin phi, cos phi) of the pilot's
    /// phase at that sample, before the advance.
    #[inline]
    pub fn step(&mut self, x: f64) -> (f64, f64) {
        let (s, c) = self.phase.sin_cos();
        self.i_avg += self.k_avg * (x * s - self.i_avg);
        self.q_avg += self.k_avg * (x * c - self.q_avg);
        // the detector, normalised by the pilot's measured amplitude (whatever its phase); with
        // no pilot the loop runs free at 19 kHz, so RDS on a mono station still has a clock
        let amp = self.i_avg.hypot(self.q_avg);
        let err = if 2.0 * amp > PILOT_MIN {
            (x * c) / amp
        } else {
            self.integ *= 0.999;
            0.0
        };
        self.integ += self.ki * err;
        // never far from 19 kHz: a broadcast pilot is within 2 Hz of it
        self.integ = self.integ.clamp(-self.rest * 1e-3, self.rest * 1e-3);
        self.step = self.rest + self.integ;
        self.phase += self.step + self.kp * err;
        if self.phase >= TAU {
            self.phase -= TAU;
            self.cycles += 1;
        } else if self.phase < 0.0 {
            self.phase += TAU;
        }
        (s, c)
    }

    /// The pilot's amplitude, a fraction of full deviation.
    pub fn level(&self) -> f64 {
        2.0 * self.i_avg.hypot(self.q_avg)
    }

    /// The remaining phase error, radians.
    pub fn error(&self) -> f64 {
        self.q_avg.atan2(self.i_avg.abs().max(1e-12))
    }

    /// Whether a pilot is present and the loop sits on it (within 10 degrees).
    pub fn locked(&self) -> bool {
        self.level() > PILOT_MIN && self.error().abs() < 10f64.to_radians() && self.i_avg > 0.0
    }

    /// The pilot's phase now as whole cycles plus a fraction (RDS's bit clock is 1/16 of it).
    pub fn cycles(&self) -> f64 {
        self.cycles as f64 + self.phase / TAU
    }
}

/// The stereo decoder: the pilot loop and the L-R channel at the multiplex rate.
#[derive(Clone, Debug)]
pub struct StereoDecoder {
    pub pll: PilotPll,
}

impl StereoDecoder {
    pub fn new(rate: f64) -> Self {
        Self {
            pll: PilotPll::new(rate),
        }
    }

    /// For each sample of `mpx`, append `2 x sin(2 phi)` (the L-R channel before filtering) to
    /// `side`, and `phi` (the pilot's phase, as cycles: whole + fraction) to `cycles` when given.
    pub fn process(&mut self, mpx: &[f32], side: &mut Vec<f32>, mut cycles: Option<&mut Vec<f64>>) {
        side.reserve(mpx.len());
        for &x in mpx {
            if let Some(c) = cycles.as_deref_mut() {
                c.push(self.pll.cycles());
            }
            let (s, c) = self.pll.step(x as f64);
            side.push((2.0 * x as f64 * 2.0 * s * c) as f32);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn side_noise_is_about_twenty_db_above_mono() {
        let r = side_noise_ratio(50e-6);
        assert!(
            (10.0 * r.log10() - 20.7).abs() < 0.3,
            "{}",
            10.0 * r.log10()
        );
        assert!(
            side_noise_ratio(75e-6) > r,
            "75 us de-emphasises the mono noise more"
        );
    }

    #[test]
    fn the_share_keeps_the_target() {
        assert_eq!(stereo_share(30.0, 38.0, 50e-6), 0.0);
        assert_eq!(stereo_share(80.0, 38.0, 50e-6), 1.0);
        let g = stereo_share(50.0, 38.0, 50e-6);
        assert!(g > 0.0 && g < 1.0);
        let after = 50.0 - 10.0 * (1.0 + g * g * side_noise_ratio(50e-6)).log10();
        assert!((after - 38.0).abs() < 1e-9, "{after}");
    }

    #[test]
    fn the_loop_locks_to_a_pilot_and_not_to_nothing() {
        let rate = 400_000.0;
        let mut pll = PilotPll::new(rate);
        // a pilot 1.5 Hz off and at a random phase, at 9 %, under programme at 15 kHz
        for i in 0..(rate as usize / 2) {
            let t = i as f64 / rate;
            let x = 0.09 * (TAU * (PILOT + 1.5) * t + 2.0).sin() + 0.4 * (TAU * 15_000.0 * t).sin();
            pll.step(x);
        }
        assert!(pll.locked(), "level {} error {}", pll.level(), pll.error());
        assert!((pll.level() - 0.09).abs() < 0.005, "{}", pll.level());
        assert!(
            pll.error().abs() < 1f64.to_radians(),
            "{}",
            pll.error().to_degrees()
        );
        // in quadrature to the loop's start, it still finds it
        let mut q = PilotPll::new(rate);
        for i in 0..(rate as usize / 2) {
            q.step(0.09 * (TAU * PILOT * i as f64 / rate).cos());
        }
        assert!(q.locked(), "level {} error {}", q.level(), q.error());
        let mut quiet = PilotPll::new(rate);
        for i in 0..(rate as usize / 4) {
            quiet.step(0.4 * (TAU * 1_000.0 * i as f64 / rate).sin());
        }
        assert!(!quiet.locked());
        // free-running at the rest frequency: a quarter second is 4750 cycles
        assert!(
            (quiet.cycles() - PILOT / 4.0).abs() < 0.5,
            "{}",
            quiet.cycles()
        );
    }

    #[test]
    fn the_loop_counts_cycles() {
        let rate = 400_000.0;
        let mut pll = PilotPll::new(rate);
        let n = rate as usize; // one second
        for i in 0..n {
            pll.step(0.09 * (TAU * PILOT * i as f64 / rate).sin());
        }
        assert!((pll.cycles() - PILOT).abs() < 1.0, "{}", pll.cycles());
    }
}
