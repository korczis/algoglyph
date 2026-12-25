//! The Kaiser window and its design formulas (Kaiser 1974; Oppenheim and Schafer, 3rd ed.,
//! section 7.6), and the 4-term Blackman-Harris window (Harris 1978) spectra are taken with.

/// The zeroth-order modified Bessel function of the first kind, by its power series.
pub fn bessel_i0(x: f64) -> f64 {
    let q = x * x / 4.0;
    let (mut sum, mut term) = (1.0, 1.0);
    let mut k = 1.0;
    while term > sum * 1e-17 {
        term *= q / (k * k);
        sum += term;
        k += 1.0;
    }
    sum
}

/// The Kaiser `beta` for a stopband attenuation of `atten_db` dB.
pub fn kaiser_beta(atten_db: f64) -> f64 {
    if atten_db > 50.0 {
        0.1102 * (atten_db - 8.7)
    } else if atten_db >= 21.0 {
        0.5842 * (atten_db - 21.0).powf(0.4) + 0.07886 * (atten_db - 21.0)
    } else {
        0.0
    }
}

/// The number of taps for `atten_db` dB over a transition of `transition` (a fraction of the
/// sample rate), rounded up to an odd count so the filter has an integer delay.
pub fn kaiser_taps(atten_db: f64, transition: f64) -> usize {
    let n = ((atten_db - 7.95) / (14.36 * transition)).ceil().max(1.0) as usize + 1;
    n | 1
}

/// A Kaiser window of `n` points.
pub fn kaiser(n: usize, beta: f64) -> Vec<f64> {
    if n == 1 {
        return vec![1.0];
    }
    let denom = bessel_i0(beta);
    let m = (n - 1) as f64;
    (0..n)
        .map(|i| {
            let r = 2.0 * i as f64 / m - 1.0;
            bessel_i0(beta * (1.0 - r * r).max(0.0).sqrt()) / denom
        })
        .collect()
}

/// The 4-term Blackman-Harris window (sidelobes below -92 dB, main lobe +/- 4 bins) at the phase
/// `w`, from 0 to 2 pi over the window: 1 in its middle, 6e-5 at its ends.
pub fn blackman_harris_at(w: f64) -> f64 {
    0.35875 - 0.48829 * w.cos() + 0.14128 * (2.0 * w).cos() - 0.01168 * (3.0 * w).cos()
}

/// A symmetric 4-term Blackman-Harris window of `n` points divided by its sum (unit coherent
/// gain): a full-scale complex tone on a bin reads 1, 0 dBFS, there.
pub fn blackman_harris(n: usize) -> Vec<f64> {
    if n == 1 {
        return vec![1.0];
    }
    let step = core::f64::consts::TAU / (n as f64 - 1.0);
    let w: Vec<f64> = (0..n)
        .map(|i| blackman_harris_at(step * i as f64))
        .collect();
    let sum: f64 = w.iter().sum();
    w.iter().map(|v| v / sum).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blackman_harris_is_symmetric_with_unit_coherent_gain() {
        for n in [1, 2, 64, 65, 4096] {
            let w = blackman_harris(n);
            assert_eq!(w.len(), n);
            assert!((w.iter().sum::<f64>() - 1.0).abs() < 1e-12, "{n}");
            for i in 0..n {
                assert!((w[i] - w[n - 1 - i]).abs() < 1e-15, "{n}: {i}");
            }
        }
        assert!((blackman_harris_at(core::f64::consts::PI) - 1.0).abs() < 1e-12);
        assert!((blackman_harris_at(0.0) - 6e-5).abs() < 1e-12);
    }

    #[test]
    fn bessel_matches_known_values() {
        assert!((bessel_i0(0.0) - 1.0).abs() < 1e-15);
        assert!((bessel_i0(1.0) - 1.266_065_877_752_008_4).abs() < 1e-14);
        assert!((bessel_i0(5.0) - 27.239_871_823_604_45).abs() < 1e-11);
    }

    #[test]
    fn window_is_symmetric_and_peaks_at_one() {
        let w = kaiser(31, 8.0);
        for i in 0..31 {
            assert!((w[i] - w[30 - i]).abs() < 1e-15);
        }
        assert!((w[15] - 1.0).abs() < 1e-15);
        assert!(w[0] < 0.01);
    }

    #[test]
    fn design_formulas() {
        assert_eq!(kaiser_beta(10.0), 0.0);
        assert!((kaiser_beta(80.0) - 7.857_18).abs() < 1e-4);
        let n = kaiser_taps(80.0, 0.05);
        assert_eq!(n % 2, 1);
        assert!((100..=103).contains(&n), "{n}");
    }
}
