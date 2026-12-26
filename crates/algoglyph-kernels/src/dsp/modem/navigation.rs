//! The subcarriers of satellite navigation: BOC, CBOC and AltBOC, as the Galileo Open Service Signal
//! in Space ICD writes them. Codes are 0 or 1 a chip, a 0 being +1.

use super::super::C32;

fn sign(chip: u8) -> f64 {
    1.0 - 2.0 * f64::from(chip & 1)
}

/// The sign of a sine of `cycles` periods a chip at the middle of sample `i` of `per` in a chip.
fn square(cycles: u32, i: usize, per: usize) -> f64 {
    let half = (2 * cycles as usize * (2 * i + 1)) / (2 * per);
    if half % 2 == 0 { 1.0 } else { -1.0 }
}

/// A subcarrier under a code.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Subcarrier {
    /// The sign of a sine, `ratio` periods a chip: BOC(m, n) has the ratio m / n.
    Boc { ratio: u32 },
    /// The composite of Galileo E1, CBOC(6, 1, 1/11): BOC(1, 1) with ten elevenths of the power and
    /// BOC(6, 1) with one, added for the data (E1-B) and taken away for the pilot (E1-C).
    Cboc { pilot: bool },
}

impl Subcarrier {
    /// Samples a chip must be a multiple of this.
    pub fn grain(&self) -> usize {
        match self {
            Self::Boc { ratio } => 2 * (*ratio).max(1) as usize,
            Self::Cboc { .. } => 12,
        }
    }

    /// One chip's worth, `per` samples, of mean power 1. `None` when `per` does not divide evenly.
    pub fn chip(&self, per: usize) -> Option<Vec<f32>> {
        if per == 0 || per % self.grain() != 0 {
            return None;
        }
        Some((0..per).map(|i| match *self {
            Self::Boc { ratio } => square(ratio.max(1), i, per),
            Self::Cboc { pilot } => {
                let minor = (1.0 / 11f64).sqrt() * square(6, i, per);
                (10.0 / 11f64).sqrt() * square(1, i, per) + if pilot { -minor } else { minor }
            }
        } as f32).collect())
    }

    /// Append `code` under the subcarrier, `per` samples a chip; `false`, and nothing, when `per`
    /// does not fit.
    pub fn modulate(&self, code: &[u8], per: usize, out: &mut Vec<f32>) -> bool {
        let Some(chip) = self.chip(per) else { return false };
        out.extend(code.iter().flat_map(|&c| chip.iter().map(move |v| v * sign(c) as f32)));
        true
    }

    /// Append each chip read through the subcarrier: near +1 for a 0, -1 for a 1.
    pub fn demodulate(&self, x: &[f32], per: usize, out: &mut Vec<f32>) -> bool {
        let Some(chip) = self.chip(per) else { return false };
        out.extend(x.chunks_exact(per).map(|p| p.iter().zip(&chip).map(|(a, b)| a * b).sum::<f32>() / per as f32));
        true
    }
}

/// The correlation of `x` with itself `lag` samples later, as a circle, over its power. A BOC signal has
/// side peaks beside the main one, which a tracker can take for it.
pub fn autocorrelation(x: &[f32], lag: usize) -> f64 {
    let n = x.len();
    let at = |lag: usize| (0..n).map(|i| f64::from(x[i]) * f64::from(x[(i + lag) % n])).sum::<f64>();
    at(lag) / at(0)
}

/// The four codes of Galileo E5, a chip each: E5a data and pilot, E5b data and pilot.
pub type E5 = [u8; 4];

/// Samples a chip of AltBOC(15, 10) must be a multiple of this: 12 eighths of its subcarrier.
pub const E5_GRAIN: usize = 12;

/// The two four-valued subcarriers of AltBOC over an eighth of a period, times 2.
fn e5_subcarriers(eighth: usize) -> (f64, f64) {
    let r = 2f64.sqrt();
    let s = [r + 1.0, 1.0, -1.0, -r - 1.0, -r - 1.0, -1.0, 1.0, r + 1.0];
    let p = [1.0 - r, 1.0, -1.0, r - 1.0, r - 1.0, -1.0, 1.0, 1.0 - r];
    (s[eighth % 8], p[eighth % 8])
}

/// The eighth of the subcarrier's period at sample `i`: 3/2 periods a chip.
fn e5_eighth(i: usize, per: usize) -> usize {
    i * E5_GRAIN / per
}

/// Append Galileo E5's AltBOC(15, 10) signal, `per` samples a chip, constant envelope 1; `false`, and
/// nothing, when `per` is not a multiple of [`E5_GRAIN`]. E5a lies below the carrier, E5b above it.
pub fn altboc(chips: &[E5], per: usize, out: &mut Vec<C32>) -> bool {
    if per == 0 || per % E5_GRAIN != 0 {
        return false;
    }
    for (n, chip) in chips.iter().enumerate() {
        let [ai, aq, bi, bq] = chip.map(sign);
        // each product of the other three keeps the envelope constant
        let (pai, paq, pbi, pbq) = (aq * bi * bq, ai * bi * bq, bq * ai * aq, bi * ai * aq);
        for i in 0..per {
            let e = e5_eighth(n * per + i, per);
            // a quarter of a period earlier
            let ((s, p), (sq, pq)) = (e5_subcarriers(e), e5_subcarriers(e + 6));
            // (i + j q)(c -+ j c')
            let below = |i: f64, q: f64, c: f64, d: f64| (i * c + q * d, q * c - i * d);
            let above = |i: f64, q: f64, c: f64, d: f64| (i * c - q * d, q * c + i * d);
            let parts = [below(ai, aq, s, sq), above(bi, bq, s, sq), below(pai, paq, p, pq), above(pbi, pbq, p, pq)];
            let (re, im) = parts.iter().fold((0.0, 0.0), |a, b| (a.0 + b.0, a.1 + b.1));
            let k = 1.0 / (4.0 * 2f64.sqrt());
            out.push(C32::new((re * k) as f32, (im * k) as f32));
        }
    }
    true
}

/// Append the four codes of each whole chip, positive for a 0, read through the subcarrier of each
/// side; `false`, and nothing, as for [`altboc`]. It needs the carrier's phase.
pub fn altboc_demodulate(x: &[C32], per: usize, out: &mut Vec<[f32; 4]>) -> bool {
    if per == 0 || per % E5_GRAIN != 0 {
        return false;
    }
    for (n, chip) in x.chunks_exact(per).enumerate() {
        let mut got = [0.0; 4];
        for (i, v) in chip.iter().enumerate() {
            let e = e5_eighth(n * per + i, per);
            let (s, sq) = (e5_subcarriers(e).0, e5_subcarriers(e + 6).0);
            let (re, im) = (f64::from(v.re), f64::from(v.im));
            // times the conjugate of each side's subcarrier
            got[0] += re * s - im * sq;
            got[1] += im * s + re * sq;
            got[2] += re * s + im * sq;
            got[3] += im * s - re * sq;
        }
        out.push(got.map(|v| (v / per as f64) as f32));
    }
    true
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::super::spread::gps_ca;
    use super::*;

    const CBOC: [Subcarrier; 2] = [Subcarrier::Cboc { pilot: false }, Subcarrier::Cboc { pilot: true }];

    #[test]
    fn codes_come_back_through_noise() {
        let code = gps_ca(1).unwrap();
        for s in [Subcarrier::Boc { ratio: 1 }, Subcarrier::Boc { ratio: 6 }, CBOC[0], CBOC[1]] {
            for k in [1, 2] {
                let per = s.grain() * k;
                let (mut x, mut got) = (Vec::new(), Vec::new());
                assert!(s.modulate(&code, per, &mut x));
                let power = x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32;
                assert!((power - 1.0).abs() < 1e-3, "{s:?}: {power}");
                assert!(s.demodulate(&x, per, &mut got));
                assert!(got.iter().zip(&code).all(|(v, c)| (v - sign(*c) as f32).abs() < 1e-3));
            }
            assert!(!s.modulate(&code, s.grain() + 1, &mut Vec::new()) && !s.demodulate(&[], 0, &mut Vec::new()));
        }
    }

    /// The peaks beside the main one: -1/2 at half a chip for BOC(1, 1), as its triangle has it, and
    /// 5/6 of the height with the sign turned for each half period of a finer one, less a step a peak.
    #[test]
    fn the_side_peaks_are_where_theory_has_them() {
        let code = gps_ca(3).unwrap();
        let of = |s: Subcarrier, per, lag| {
            let mut x = Vec::new();
            s.modulate(&code, per, &mut x);
            autocorrelation(&x, lag)
        };
        assert!((of(Subcarrier::Boc { ratio: 1 }, 24, 12) + 0.5).abs() < 0.07);
        for k in 1..6 {
            let expected = (-1f64).powi(k) * (1.0 - f64::from(k) / 12.0);
            let got = of(Subcarrier::Boc { ratio: 6 }, 24, 2 * k as usize);
            assert!((got - expected).abs() < 0.07, "{k}: {got} {expected}");
        }
        // the composite's peak is sharper than that of BOC(1, 1): why Galileo has it
        assert!(of(CBOC[1], 24, 1) < of(Subcarrier::Boc { ratio: 1 }, 24, 1) - 0.03);
    }

    #[test]
    fn altboc_has_a_constant_envelope_eight_phases_and_four_codes() {
        let codes: Vec<Vec<u8>> = (1..=4).map(|p| gps_ca(p).unwrap()).collect();
        let mut chips: Vec<E5> = (0..1023).map(|i| [codes[0][i], codes[1][i], codes[2][i], codes[3][i]]).collect();
        chips.extend((0..16u8).map(|k| [k & 1, k >> 1 & 1, k >> 2 & 1, k >> 3]));
        for per in [12, 24] {
            let mut x = Vec::new();
            assert!(altboc(&chips, per, &mut x));
            for v in &x {
                assert!((v.norm_sqr() - 1.0).abs() < 1e-6, "{v:?}");
                let eighths = f64::from(v.arg()) / core::f64::consts::TAU * 8.0;
                assert!((eighths - eighths.round()).abs() < 1e-5, "{v:?}");
            }
            add_noise(&mut x, -6.0, 2);
            let mut got = Vec::new();
            assert!(altboc_demodulate(&x, per, &mut got));
            // one chip can be read wrong, a code cannot
            for (k, code) in codes.iter().enumerate() {
                let own: f64 = got.iter().zip(code).map(|(g, &c)| f64::from(g[k]) * sign(c)).sum::<f64>() / 1023.0;
                let other: f64 = got.iter().zip(&codes[(k + 1) % 4]).map(|(g, &c)| f64::from(g[k]) * sign(c)).sum::<f64>() / 1023.0;
                assert!(own > 0.5 && other.abs() < 0.15, "{k}: {own} {other}");
            }
        }
        assert!(!altboc(&chips, 13, &mut Vec::new()) && !altboc_demodulate(&[], 0, &mut Vec::new()));
    }
}
