//! High blend: a weak FM station's treble is mostly noise, so cut it as far as the noise asks.
//!
//! The noise is read where the multiplex carries no programme: an FM discriminator turns the
//! channel's white noise into a density that grows as f^2, so its power between 64 and 96 kHz
//! (above RDS, below the channel edge) gives the density `k` at every frequency. De-emphasised,
//! the audio band 30 Hz-15 kHz then holds `k * F(15 kHz)` of noise (see [`deemphasised_noise`]),
//! and the audio's own power less that is the programme. When their ratio is below the target,
//! a second-order low-pass moves down until the noise left under it meets the target (programme
//! power is assumed to sit below the cutoff, as speech and music mostly do); above the target
//! the audio passes untouched.

use super::decim::Decimator;
use super::fir::windowed_sinc;
use super::window::{kaiser_beta, kaiser_taps};

/// The band the noise is read in, Hz.
pub const NOISE_BAND: (f64, f64) = (64_000.0, 96_000.0);
/// The audio band the SNR is reckoned over, Hz.
pub const AUDIO_BAND: (f64, f64) = (30.0, 15_000.0);
/// Below this audio SNR the treble is cut, dB.
pub const TARGET_SNR_DB: f64 = 38.0;
/// The cutoff never goes below this, Hz.
pub const MIN_CUTOFF: f64 = 3_000.0;
/// Measurements average over this, seconds.
pub const TIME_CONSTANT: f64 = 0.3;
/// The cutoff falls with this time constant (hiss is cut soon) and rises with the slower one
/// (the treble comes back gently): a programme's loud and quiet passages move the reading every
/// second, and a cutoff that followed them at one speed would pump.
pub const CUT_SECONDS: f64 = 0.5;
pub const OPEN_SECONDS: f64 = 2.0;

/// The integral of `f^2 / (1 + (2 pi tau f)^2)` from 0 to `f`: de-emphasised FM noise.
pub fn deemphasised_noise(f: f64, tau: f64) -> f64 {
    let a = core::f64::consts::TAU * tau;
    f / (a * a) - (a * f).atan() / (a * a * a)
}

/// The share of the audio band's de-emphasised noise that lies below `fc`.
pub fn noise_share(fc: f64, tau: f64) -> f64 {
    let (lo, hi) = AUDIO_BAND;
    let base = deemphasised_noise(lo, tau);
    (deemphasised_noise(fc.clamp(lo, hi), tau) - base) / (deemphasised_noise(hi, tau) - base)
}

/// The cutoff that brings an audio SNR of `snr_db` to the target, by bisection on
/// [`noise_share`]; the top of the audio band when it is already there.
pub fn cutoff_for(snr_db: f64, tau: f64) -> f64 {
    if snr_db >= TARGET_SNR_DB {
        return AUDIO_BAND.1;
    }
    let want = 10f64.powf((snr_db - TARGET_SNR_DB) / 10.0);
    let (mut lo, mut hi) = (MIN_CUTOFF, AUDIO_BAND.1);
    if noise_share(lo, tau) >= want {
        return MIN_CUTOFF;
    }
    for _ in 0..40 {
        let mid = (lo + hi) / 2.0;
        if noise_share(mid, tau) > want {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    lo
}

fn ema(rate: f64, n: usize) -> f64 {
    ema_over(rate, n, TIME_CONSTANT)
}

fn ema_over(rate: f64, n: usize, seconds: f64) -> f64 {
    1.0 - (-(n as f64) / (rate * seconds)).exp()
}

/// Reads the noise density of a multiplex (as the discriminator gives it, before de-emphasis).
#[derive(Clone, Debug)]
pub struct NoiseMeter {
    band: Decimator<f32>,
    rate: f64,
    power: f64,
    started: bool,
    buf: Vec<f32>,
}

impl NoiseMeter {
    pub fn new(rate: f64) -> Self {
        let (lo, hi) = NOISE_BAND;
        let beta = kaiser_beta(60.0);
        let n = kaiser_taps(60.0, 8_000.0 / rate);
        let (up, down) = (
            windowed_sinc(n, hi / rate, beta),
            windowed_sinc(n, lo / rate, beta),
        );
        let taps: Vec<f32> = up.iter().zip(&down).map(|(a, b)| a - b).collect();
        Self {
            band: Decimator::new(&taps, 1),
            rate,
            power: 0.0,
            started: false,
            buf: Vec::new(),
        }
    }

    pub fn process(&mut self, mpx: &[f32]) {
        self.buf.clear();
        self.band.process(mpx, &mut self.buf);
        if self.buf.is_empty() {
            return;
        }
        let p = self.buf.iter().map(|v| (*v as f64).powi(2)).sum::<f64>() / self.buf.len() as f64;
        if self.started {
            self.power += ema(self.rate, self.buf.len()) * (p - self.power);
        } else {
            (self.power, self.started) = (p, true);
        }
    }

    /// The one-sided noise density's coefficient `k` (density `k * f^2`).
    pub fn k(&self) -> f64 {
        let (lo, hi) = NOISE_BAND;
        self.power * 3.0 / (hi.powi(3) - lo.powi(3))
    }
}

/// A second-order Butterworth low-pass whose cutoff may move between blocks (RBJ biquad,
/// transposed direct form II).
#[derive(Clone, Debug)]
pub struct Lowpass2 {
    rate: f64,
    b: [f64; 3],
    a: [f64; 2],
    z: [f64; 2],
}

impl Lowpass2 {
    pub fn new(rate: f64, fc: f64) -> Self {
        let mut f = Self {
            rate,
            b: [1.0, 0.0, 0.0],
            a: [0.0, 0.0],
            z: [0.0; 2],
        };
        f.set(fc);
        f
    }

    pub fn set(&mut self, fc: f64) {
        let w = core::f64::consts::TAU * fc / self.rate;
        let alpha = w.sin() * core::f64::consts::FRAC_1_SQRT_2;
        let (c, a0) = (w.cos(), 1.0 + alpha);
        let b1 = (1.0 - c) / a0;
        self.b = [b1 / 2.0, b1, b1 / 2.0];
        self.a = [-2.0 * c / a0, (1.0 - alpha) / a0];
    }

    pub fn process(&mut self, x: f32) -> f32 {
        let x = x as f64;
        let y = self.b[0] * x + self.z[0];
        self.z[0] = self.b[1] * x - self.a[0] * y + self.z[1];
        self.z[1] = self.b[2] * x - self.a[1] * y;
        y as f32
    }
}

/// The high blend of a receiver: fed the multiplex (for the noise) and the de-emphasised audio
/// (for the programme), it filters the output audio.
#[derive(Clone, Debug)]
pub struct HighBlend {
    meter: NoiseMeter,
    tau: f64,
    audio_rate: f64,
    mid_rate: f64,
    total: f64,
    started: bool,
    filter: Lowpass2,
    filter_side: Lowpass2,
    cutoff: f64,
    /// The audio SNR it reckons, dB.
    pub snr_db: f32,
    /// Whether it acts; when off it still measures.
    pub enabled: bool,
}

/// Coefficients are updated every this many output samples.
const UPDATE: usize = 240;

impl HighBlend {
    /// For a multiplex at `mpx_rate`, its de-emphasised audio at `mid_rate`, output at
    /// `audio_rate`, de-emphasis `tau`.
    pub fn new(mpx_rate: f64, mid_rate: f64, audio_rate: f64, tau: f64) -> Self {
        Self {
            meter: NoiseMeter::new(mpx_rate),
            tau,
            audio_rate,
            mid_rate,
            total: 0.0,
            started: false,
            filter: Lowpass2::new(audio_rate, AUDIO_BAND.1),
            filter_side: Lowpass2::new(audio_rate, AUDIO_BAND.1),
            cutoff: AUDIO_BAND.1,
            snr_db: 99.0,
            enabled: false,
        }
    }

    /// The multiplex, before de-emphasis.
    pub fn measure_noise(&mut self, mpx: &[f32]) {
        self.meter.process(mpx);
    }

    /// The de-emphasised audio band (any rate up to the multiplex's, filtered to 15 kHz).
    pub fn measure_audio(&mut self, mid: &[f32]) {
        if mid.is_empty() {
            return;
        }
        let p = mid.iter().map(|v| (*v as f64).powi(2)).sum::<f64>() / mid.len() as f64;
        if self.started {
            self.total += ema(self.mid_rate, mid.len()) * (p - self.total);
        } else {
            (self.total, self.started) = (p, true);
        }
        let noise = self.meter.k()
            * (deemphasised_noise(AUDIO_BAND.1, self.tau)
                - deemphasised_noise(AUDIO_BAND.0, self.tau));
        let programme = (self.total - noise).max(self.total * 1e-6);
        self.snr_db = (10.0 * (programme / noise.max(1e-30)).log10()).clamp(-20.0, 99.0) as f32;
    }

    /// The cutoff now, Hz; the top of the audio band when it passes everything.
    pub fn cutoff_hz(&self) -> f32 {
        if self.enabled {
            self.cutoff as f32
        } else {
            AUDIO_BAND.1 as f32
        }
    }

    /// Filter the output audio in place.
    pub fn process(&mut self, audio: &mut [f32]) {
        self.process_pair(audio, None);
    }

    /// Filter the mono channel and, when given, the stereo difference channel (as long), with
    /// the same moving cutoff.
    pub fn process_pair(&mut self, mono: &mut [f32], mut side: Option<&mut [f32]>) {
        let target = cutoff_for(self.snr_db as f64, self.tau);
        let mut start = 0;
        while start < mono.len() {
            let end = (start + UPDATE).min(mono.len());
            // glide in log frequency, so a fade is even to the ear
            let over = if target < self.cutoff {
                CUT_SECONDS
            } else {
                OPEN_SECONDS
            };
            let g = ema_over(self.audio_rate, end - start, over);
            self.cutoff = (self.cutoff.ln() + g * (target.ln() - self.cutoff.ln())).exp();
            let fc = self.cutoff.min(0.45 * self.audio_rate);
            self.filter.set(fc);
            self.filter_side.set(fc);
            let pass = !self.enabled || self.cutoff >= AUDIO_BAND.1 * 0.999;
            for v in mono[start..end].iter_mut() {
                let y = self.filter.process(*v);
                if !pass {
                    *v = y;
                }
            }
            if let Some(side) = side.as_deref_mut() {
                for v in side[start..end].iter_mut() {
                    let y = self.filter_side.process(*v);
                    if !pass {
                        *v = y;
                    }
                }
            }
            start = end;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_noise_share_rises_from_nothing_to_all() {
        assert!(noise_share(30.0, 50e-6).abs() < 1e-12);
        assert!((noise_share(15_000.0, 50e-6) - 1.0).abs() < 1e-12);
        let mut last = 0.0;
        for f in [1_000.0, 3_000.0, 5_000.0, 8_000.0, 12_000.0] {
            let s = noise_share(f, 50e-6);
            assert!(s > last, "{f}: {s}");
            last = s;
        }
        // de-emphasis flattens the f^2 noise above 3.2 kHz: 39 % of it lies below 8 kHz
        // (F(8k) / F(15k) with F(f) = f / a^2 - atan(a f) / a^3, a = 2 pi 50 us)
        let share = noise_share(8_000.0, 50e-6);
        assert!((share - 0.394).abs() < 0.002, "{share}");
    }

    #[test]
    fn the_cutoff_meets_the_target() {
        assert_eq!(cutoff_for(TARGET_SNR_DB + 1.0, 50e-6), AUDIO_BAND.1);
        assert_eq!(cutoff_for(0.0, 50e-6), MIN_CUTOFF);
        for snr in [30.0, 34.0, 37.0] {
            let fc = cutoff_for(snr, 50e-6);
            let after = snr - 10.0 * noise_share(fc, 50e-6).log10();
            assert!(
                (after - TARGET_SNR_DB).abs() < 0.01,
                "{snr}: {fc} -> {after}"
            );
        }
    }

    #[test]
    fn the_lowpass_is_butterworth() {
        let fs = 48_000.0;
        // the bilinear transform squeezes the response toward Nyquist: steeper than analogue
        for (f, want) in [(1_000.0, 0.0), (6_000.0, -3.01), (12_000.0, -15.4)] {
            let mut lp = Lowpass2::new(fs, 6_000.0);
            let x: Vec<f32> = (0..48_000)
                .map(|i| (core::f64::consts::TAU * f * i as f64 / fs).sin() as f32)
                .collect();
            let y: Vec<f32> = x.iter().map(|&v| lp.process(v)).collect();
            let rms = |s: &[f32]| {
                (s.iter().map(|v| (*v as f64).powi(2)).sum::<f64>() / s.len() as f64).sqrt()
            };
            let db = 20.0 * (rms(&y[4_800..]) / rms(&x[4_800..])).log10();
            assert!((db - want).abs() < 1.0, "{f}: {db}");
        }
    }

    #[test]
    fn a_quiet_meter_reads_no_noise_and_the_blend_passes() {
        let mut b = HighBlend::new(400_000.0, 80_000.0, 48_000.0, 50e-6);
        b.enabled = true;
        b.measure_noise(&vec![0.0; 4_000]);
        b.measure_audio(&vec![0.5; 800]);
        assert!(b.snr_db > 90.0, "{}", b.snr_db);
        let mut a = vec![0.25f32; 480];
        let before = a.clone();
        b.process(&mut a);
        assert_eq!(a, before);
        assert_eq!(b.cutoff_hz(), AUDIO_BAND.1 as f32);
        b.measure_audio(&[]);
    }

    #[test]
    fn it_cuts_soon_and_opens_gently() {
        let mut b = HighBlend::new(400_000.0, 80_000.0, 48_000.0, 50e-6);
        b.enabled = true;
        let mut audio = vec![0.0f32; 24_000]; // half a second
        b.snr_db = 20.0;
        b.process(&mut audio);
        let cut = b.cutoff_hz() as f64;
        assert!(cut < 6_500.0, "after 0.5 s of cutting: {cut}");
        b.snr_db = 60.0;
        b.process(&mut audio);
        let opened = b.cutoff_hz() as f64;
        // 0.5 s at a 2 s time constant covers about a fifth of the way back, in log frequency
        let share = (opened.ln() - cut.ln()) / (15_000f64.ln() - cut.ln());
        assert!((0.15..0.3).contains(&share), "{cut} -> {opened}: {share}");
    }
}
