//! Measures: a radix-2 FFT, the windowed power spectrum, tone power, the dominant frequency and
//! SINAD (signal to noise and distortion) over a set of known tones.
//!
//! The window is the 4-term Blackman-Harris (sidelobes below -92 dB, main lobe +/- 4 bins), so
//! a tone between bins leaks nothing a 90 dB measurement would see; a tone's power is the sum of
//! the bins within its `width`, which must cover the main lobe (4 bins either side).

/// In-place radix-2 FFT of `re` and `im` (their length a power of two).
pub fn fft(re: &mut [f64], im: &mut [f64]) {
    let n = re.len();
    assert!(
        n.is_power_of_two() && im.len() == n,
        "need two slices of one power-of-two length"
    );
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let ang = -2.0 * core::f64::consts::PI / len as f64;
        let (wr, wi) = (ang.cos(), ang.sin());
        for start in (0..n).step_by(len) {
            let (mut cr, mut ci) = (1.0, 0.0);
            for k in 0..len / 2 {
                let (a, b) = (start + k, start + k + len / 2);
                let (tr, ti) = (re[b] * cr - im[b] * ci, re[b] * ci + im[b] * cr);
                re[b] = re[a] - tr;
                im[b] = im[a] - ti;
                re[a] += tr;
                im[a] += ti;
                let c = cr * wr - ci * wi;
                ci = cr * wi + ci * wr;
                cr = c;
            }
        }
        len <<= 1;
    }
}

/// The one-sided power spectrum of the largest power-of-two prefix of `x`, windowed with the
/// 4-term Blackman-Harris: `(bin width in Hz, power per bin)`.
pub fn power_spectrum(x: &[f32], rate: f64) -> (f64, Vec<f64>) {
    let n = if x.is_empty() {
        0
    } else {
        1usize << (usize::BITS - 1 - x.len().leading_zeros())
    };
    assert!(n >= 16, "need at least 16 samples");
    let mut re: Vec<f64> = (0..n)
        .map(|i| {
            let w = 2.0 * core::f64::consts::PI * i as f64 / n as f64;
            let bh =
                0.35875 - 0.48829 * w.cos() + 0.14128 * (2.0 * w).cos() - 0.01168 * (3.0 * w).cos();
            x[i] as f64 * bh
        })
        .collect();
    let mut im = vec![0.0; n];
    fft(&mut re, &mut im);
    (
        rate / n as f64,
        (0..=n / 2).map(|k| re[k] * re[k] + im[k] * im[k]).collect(),
    )
}

/// The frequency of the strongest bin above 20 Hz, refined by parabolic interpolation.
pub fn dominant_frequency(x: &[f32], rate: f64) -> f64 {
    let (df, p) = power_spectrum(x, rate);
    let lo = ((20.0 / df).ceil() as usize).max(1);
    let k = (lo..p.len() - 1)
        .max_by(|&a, &b| p[a].total_cmp(&p[b]))
        .unwrap_or(lo);
    let (a, b, c) = (
        p[k - 1].max(1e-300).ln(),
        p[k].max(1e-300).ln(),
        p[k + 1].max(1e-300).ln(),
    );
    // A Gaussian fits the main lobe's log well enough for a fraction of a bin.
    let shift = 0.5 * (a - c) / (a - 2.0 * b + c);
    (k as f64 + if shift.is_finite() { shift } else { 0.0 }) * df
}

/// The measured response of a receiver to known tones.
#[derive(Clone, Debug, PartialEq)]
pub struct Sinad {
    /// Each tone's level in dB relative to the reference tone.
    pub response_db: Vec<(f64, f64)>,
    /// Tone power over everything else between `band.0` and `band.1`, in dB.
    pub sinad_db: f64,
}

/// SINAD of `x` over `tones` (Hz) within `band` (Hz), each tone taking `width` Hz either side;
/// levels relative to `reference` (one of the tones).
pub fn sinad(
    x: &[f32],
    rate: f64,
    tones: &[f64],
    reference: f64,
    band: (f64, f64),
    width: f64,
) -> Sinad {
    let (df, p) = power_spectrum(x, rate);
    let bin = |f: f64| (f / df).round() as isize;
    let near = |k: usize, f: f64| ((k as f64 * df) - f).abs() <= width;
    let power_at = |f: f64| -> f64 {
        let (c, w) = (bin(f), (width / df).ceil() as isize);
        (c - w..=c + w)
            .filter(|&k| k >= 0 && (k as usize) < p.len())
            .map(|k| p[k as usize])
            .sum()
    };
    let refp = power_at(reference).max(1e-300);
    let response_db = tones
        .iter()
        .map(|&f| (f, 10.0 * (power_at(f).max(1e-300) / refp).log10()))
        .collect();
    let (mut sig, mut rest) = (0.0, 0.0);
    for (k, &v) in p.iter().enumerate() {
        let f = k as f64 * df;
        if f < band.0 || f > band.1 {
            continue;
        }
        if tones.iter().any(|&t| near(k, t)) {
            sig += v;
        } else {
            rest += v;
        }
    }
    Sinad {
        response_db,
        sinad_db: 10.0 * (sig / rest.max(1e-300)).log10(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fft_of_an_impulse_is_flat_and_of_a_tone_is_a_line() {
        let (mut re, mut im) = (vec![0.0; 8], vec![0.0; 8]);
        re[0] = 1.0;
        fft(&mut re, &mut im);
        assert!(re.iter().all(|v| (v - 1.0).abs() < 1e-12) && im.iter().all(|v| v.abs() < 1e-12));
        let n = 64;
        let mut re: Vec<f64> = (0..n)
            .map(|i| (2.0 * core::f64::consts::PI * 5.0 * i as f64 / n as f64).cos())
            .collect();
        let mut im = vec![0.0; n];
        fft(&mut re, &mut im);
        assert!((re[5] - 32.0).abs() < 1e-9 && (re[59] - 32.0).abs() < 1e-9);
        assert!(re[6].abs() < 1e-9);
    }

    #[test]
    fn finds_a_tone_between_bins() {
        let rate = 48_000.0;
        let x: Vec<f32> = (0..16_384)
            .map(|i| (2.0 * core::f64::consts::PI * 1_234.5 * i as f64 / rate).sin() as f32)
            .collect();
        assert!((dominant_frequency(&x, rate) - 1_234.5).abs() < 1.0);
    }

    #[test]
    fn sinad_of_clean_tones_is_high_and_of_noise_is_low() {
        let rate = 48_000.0;
        let tones = [1_000.0, 3_000.0];
        let mut seed = 1u32;
        let mut noise = || {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            seed as f64 / u32::MAX as f64 - 0.5
        };
        let clean: Vec<f32> = (0..32_768)
            .map(|i| {
                tones
                    .iter()
                    .map(|f| (2.0 * core::f64::consts::PI * f * i as f64 / rate).sin())
                    .sum::<f64>() as f32
            })
            .collect();
        let s = sinad(&clean, rate, &tones, 1_000.0, (50.0, 15_000.0), 30.0);
        assert!(s.sinad_db > 90.0, "{s:?}");
        assert!(s.response_db.iter().all(|(_, db)| db.abs() < 0.1));
        let noisy: Vec<f32> = clean.iter().map(|v| v + noise() as f32).collect();
        let s = sinad(&noisy, rate, &tones, 1_000.0, (50.0, 15_000.0), 30.0);
        assert!(s.sinad_db < 30.0, "{s:?}");
    }
}
