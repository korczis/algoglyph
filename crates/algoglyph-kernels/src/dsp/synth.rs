//! Test signals with known parts, so a receiver's output can be judged against them: tones,
//! broadcast pre-emphasis, the FM stereo multiplex, frequency modulation, noise, int8 quantising.

use super::C32;

const TAU: f64 = 2.0 * core::f64::consts::PI;

/// The broadcaster's pre-emphasis at `rate`: the exact inverse of [`super::fm::Deemphasis`]
/// with the same time constant `tau` (seconds).
pub fn preemphasis(x: &mut [f64], rate: f64, tau: f64) {
    let a = (-1.0 / (rate * tau)).exp();
    let mut prev = 0.0;
    for v in x.iter_mut() {
        let cur = *v;
        *v = (cur - a * prev) / (1.0 - a);
        prev = cur;
    }
}

/// A sum of sines at `freqs` (each phase-shifted by its index), `level` each, `n` samples.
pub fn tones(freqs: &[f64], level: f64, rate: f64, n: usize) -> Vec<f64> {
    (0..n)
        .map(|i| {
            let t = i as f64 / rate;
            freqs
                .iter()
                .enumerate()
                .map(|(k, f)| level * (TAU * f * t + k as f64).sin())
                .sum()
        })
        .collect()
}

/// A stereo FM multiplex at `rate` from left and right tones (pre-emphasised with `tau`):
/// (L+R) + a 19 kHz pilot at 9 % + (L-R) on a 38 kHz suppressed carrier, scaled to at most 1
/// (full deviation). Without `stereo`, only L+R.
pub fn multiplex(
    left: &[f64],
    right: &[f64],
    rate: f64,
    seconds: f64,
    tau: f64,
    stereo: bool,
) -> Vec<f64> {
    let n = (seconds * rate) as usize;
    let mut l = tones(left, 0.08, rate, n);
    let mut r = tones(right, 0.08, rate, n);
    preemphasis(&mut l, rate, tau);
    preemphasis(&mut r, rate, tau);
    let mut m: Vec<f64> = (0..n)
        .map(|i| {
            let t = i as f64 / rate;
            let mut v = 0.45 * (l[i] + r[i]);
            if stereo {
                v += 0.09 * (TAU * 19_000.0 * t).sin()
                    + 0.45 * (l[i] - r[i]) * (TAU * 38_000.0 * t).sin();
            }
            v
        })
        .collect();
    let peak = m.iter().fold(1.0f64, |a, v| a.max(v.abs()));
    m.iter_mut().for_each(|v| *v /= peak);
    m
}

/// An RDS subcarrier for a multiplex whose pilot is `sin(2 pi 19 kHz t)`: `bits` (repeated)
/// differentially coded, each sent biphase (shaped) over 16 pilot cycles, as BPSK on `sin(3 t)` at
/// `level` (a fraction of full deviation; stations use 2-5 %).
pub fn rds(bits: &[u8], rate: f64, n: usize, level: f64) -> Vec<f64> {
    let (mut k_last, mut e) = (u64::MAX, 0u8);
    (0..n)
        .map(|i| {
            let c = 19_000.0 * i as f64 / rate;
            let pos = c / 16.0;
            let k = pos.floor() as u64;
            if k != k_last {
                e ^= bits[(k % bits.len() as u64) as usize];
                k_last = k;
            }
            // biphase, shaped: one period of a sine per bit (positive half first for a 1), so
            // the spectrum stays within a few kHz of 57 kHz as a station's shaping filter keeps it
            let chip = if e == 1 { 1.0 } else { -1.0 } * (TAU * pos.fract()).sin();
            level * chip * (TAU * 3.0 * c).sin()
        })
        .collect()
}

/// Frequency-modulate `mpx` (at most 1) onto a carrier `offset` Hz from the centre, with
/// `deviation` Hz at full scale and an amplitude of `level_db` dBFS: complex baseband at `rate`.
pub fn fm(mpx: &[f64], rate: f64, offset: f64, deviation: f64, level_db: f64) -> Vec<C32> {
    let amp = 10f64.powf(level_db / 20.0);
    let mut phase = 0.0f64;
    mpx.iter()
        .map(|&m| {
            phase = (phase + TAU * (offset + deviation * m) / rate) % TAU;
            C32::new((amp * phase.cos()) as f32, (amp * phase.sin()) as f32)
        })
        .collect()
}

/// Amplitude-modulate `audio` (at most 1) onto a carrier `offset` Hz from the centre with
/// modulation index `depth`, the carrier at `level_db` dBFS: complex baseband at `rate`.
pub fn am(audio: &[f64], rate: f64, offset: f64, depth: f64, level_db: f64) -> Vec<C32> {
    let amp = 10f64.powf(level_db / 20.0);
    audio
        .iter()
        .enumerate()
        .map(|(i, &a)| {
            let ph = TAU * offset * i as f64 / rate;
            let e = amp * (1.0 + depth * a);
            C32::new((e * ph.cos()) as f32, (e * ph.sin()) as f32)
        })
        .collect()
}

/// Add complex Gaussian noise of total power `level_db` dBFS, from a seeded generator.
pub fn add_noise(x: &mut [C32], level_db: f64, seed: u64) {
    let sigma = 10f64.powf(level_db / 20.0) / 2f64.sqrt();
    let mut s = seed.max(1);
    let mut uniform = move || {
        s ^= s << 13;
        s ^= s >> 7;
        s ^= s << 17;
        ((s >> 11) as f64 + 0.5) / (1u64 << 53) as f64
    };
    for v in x.iter_mut() {
        let (u1, u2) = (uniform(), uniform());
        let r = sigma * (-2.0 * u1.ln()).sqrt();
        v.re += (r * (TAU * u2).cos()) as f32;
        v.im += (r * (TAU * u2).sin()) as f32;
    }
}

/// Round to the 8-bit grid of an SDR's ADC (full scale 1), as the device would deliver it.
pub fn quantise_int8(x: &mut [C32]) {
    let q = |v: f32| (v * 127.0).round().clamp(-128.0, 127.0) / 127.0;
    for v in x.iter_mut() {
        *v = C32::new(q(v.re), q(v.im));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preemphasis_inverts_deemphasis() {
        let rate = 400_000.0;
        let x = tones(&[1_000.0, 9_000.0], 0.3, rate, 4_000);
        let mut y = x.clone();
        preemphasis(&mut y, rate, 50e-6);
        let mut d = crate::dsp::fm::Deemphasis::new(rate, 50e-6);
        let mut z: Vec<f32> = y.iter().map(|&v| v as f32).collect();
        d.process(&mut z);
        for (a, b) in x.iter().zip(&z) {
            assert!((a - *b as f64).abs() < 1e-4);
        }
    }

    #[test]
    fn multiplex_stays_within_full_scale_and_fm_keeps_its_level() {
        let m = multiplex(&[1_000.0], &[3_000.0], 400_000.0, 0.01, 50e-6, true);
        assert!(m.iter().all(|v| v.abs() <= 1.0 + 1e-12));
        let iq = fm(&m, 400_000.0, 10_000.0, 75_000.0, -6.0);
        let p = iq.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / iq.len() as f64;
        assert!((10.0 * p.log10() + 6.0).abs() < 0.01);
    }

    #[test]
    fn noise_has_its_power_and_quantising_snaps_to_the_grid() {
        let mut x = vec![C32::default(); 100_000];
        add_noise(&mut x, -20.0, 3);
        let p = x.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / x.len() as f64;
        assert!((10.0 * p.log10() + 20.0).abs() < 0.1);
        quantise_int8(&mut x);
        assert!(x
            .iter()
            .all(|v| ((v.re * 127.0).round() - v.re * 127.0).abs() < 1e-4));
    }
}
