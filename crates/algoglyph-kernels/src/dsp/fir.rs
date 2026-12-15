//! Linear-phase FIR design by the window method, and the frequency response that checks it.

use super::window::{kaiser, kaiser_beta, kaiser_taps};

/// A low-pass filter whose passband ends at `pass` and whose stopband starts at `stop`, both as
/// fractions of the sample rate (0 < pass < stop <= 0.5), attenuating the stopband by at least
/// `atten_db` dB. Kaiser window, cutoff midway; the taps sum to one (unity gain at DC).
pub fn lowpass(pass: f64, stop: f64, atten_db: f64) -> Vec<f32> {
    assert!(
        0.0 < pass && pass < stop && stop <= 0.5,
        "need 0 < pass < stop <= 0.5"
    );
    let n = kaiser_taps(atten_db, stop - pass);
    windowed_sinc(n, (pass + stop) / 2.0, kaiser_beta(atten_db))
}

/// `n` taps of a windowed-sinc low-pass with cutoff `fc` (a fraction of the sample rate) and a
/// Kaiser window of `beta`, normalised to unity gain at DC.
pub fn windowed_sinc(n: usize, fc: f64, beta: f64) -> Vec<f32> {
    let w = kaiser(n, beta);
    let mid = (n - 1) as f64 / 2.0;
    let h: Vec<f64> = (0..n)
        .map(|i| {
            let t = i as f64 - mid;
            let s = if t == 0.0 {
                2.0 * fc
            } else {
                (2.0 * core::f64::consts::PI * fc * t).sin() / (core::f64::consts::PI * t)
            };
            s * w[i]
        })
        .collect();
    let sum: f64 = h.iter().sum();
    h.iter().map(|v| (v / sum) as f32).collect()
}

/// The magnitude response in dB of `taps` at `f` (a fraction of the sample rate).
pub fn response_db(taps: &[f32], f: f64) -> f64 {
    let (mut re, mut im) = (0.0f64, 0.0f64);
    for (i, &t) in taps.iter().enumerate() {
        let ph = -2.0 * core::f64::consts::PI * f * i as f64;
        re += t as f64 * ph.cos();
        im += t as f64 * ph.sin();
    }
    10.0 * (re * re + im * im).max(1e-30).log10()
}

/// The worst stopband level (dB) of `taps` from `stop` to one half, sampled finely.
pub fn worst_stopband_db(taps: &[f32], stop: f64) -> f64 {
    let points = 4 * taps.len().max(64);
    (0..=points)
        .map(|k| stop + (0.5 - stop) * k as f64 / points as f64)
        .map(|f| response_db(taps, f))
        .fold(f64::NEG_INFINITY, f64::max)
}

/// The largest passband deviation (dB) of `taps` from 0 to `pass`.
pub fn passband_ripple_db(taps: &[f32], pass: f64) -> f64 {
    let points = 4 * taps.len().max(64);
    (0..=points)
        .map(|k| response_db(taps, pass * k as f64 / points as f64).abs())
        .fold(0.0, f64::max)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lowpass_meets_its_specification() {
        for &(pass, stop, atten) in &[(0.1, 0.15, 80.0), (0.0125, 0.0375, 90.0), (0.2, 0.3, 60.0)] {
            let h = lowpass(pass, stop, atten);
            assert_eq!(h.len() % 2, 1);
            let worst = worst_stopband_db(&h, stop);
            assert!(
                worst < -atten + 1.0,
                "{pass}/{stop}: stopband {worst:.1} dB"
            );
            let ripple = passband_ripple_db(&h, pass);
            assert!(ripple < 0.05, "{pass}/{stop}: ripple {ripple:.3} dB");
        }
    }

    #[test]
    fn taps_are_symmetric_with_unity_dc_gain() {
        let h = lowpass(0.1, 0.2, 70.0);
        let n = h.len();
        for i in 0..n {
            assert!((h[i] - h[n - 1 - i]).abs() < 1e-7);
        }
        let sum: f32 = h.iter().sum();
        assert!((sum - 1.0).abs() < 1e-5);
    }

    #[test]
    #[should_panic(expected = "need 0 < pass < stop")]
    fn refuses_an_inverted_band() {
        lowpass(0.3, 0.2, 60.0);
    }
}
