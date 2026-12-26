//! Spread spectrum: a symbol takes far more band than it needs. By a code (DSSS), by hopping (FHSS)
//! or by a chirp (CSS, the principle LoRa uses; this is no LoRa receiver).

use core::f64::consts::TAU;

use super::super::{fft::Fft, C32};

/// The GPS coarse acquisition code of satellite `prn` (1 to 32): 1023 chips, each 0 or 1. One of the
/// Gold codes of two registers of ten bits (IS-GPS-200, section 3.3.2.3).
pub fn gps_ca(prn: usize) -> Option<Vec<u8>> {
    // which two stages of the second register are added
    const TAPS: [(u32, u32); 32] = [
        (2, 6), (3, 7), (4, 8), (5, 9), (1, 9), (2, 10), (1, 8), (2, 9), (3, 10), (2, 3), (3, 4),
        (5, 6), (6, 7), (7, 8), (8, 9), (9, 10), (1, 4), (2, 5), (3, 6), (4, 7), (5, 8), (6, 9),
        (1, 3), (4, 6), (5, 7), (6, 8), (7, 9), (8, 10), (1, 6), (2, 7), (3, 8), (4, 9),
    ];
    let (a, b) = *TAPS.get(prn.checked_sub(1)?)?;
    // stage n is bit n - 1
    let (mut g1, mut g2) = (0x3ffu32, 0x3ffu32);
    let parity = |r: u32, stages: &[u32]| stages.iter().fold(0, |p, s| p ^ (r >> (s - 1)) & 1);
    Some((0..1023).map(|_| {
        let chip = ((g1 >> 9) ^ parity(g2, &[a, b])) & 1;
        g1 = ((g1 << 1) | parity(g1, &[3, 10])) & 0x3ff;
        g2 = ((g2 << 1) | parity(g2, &[2, 3, 6, 8, 9, 10])) & 0x3ff;
        chip as u8
    }).collect())
}

fn sign(chip: u8) -> f32 {
    1.0 - 2.0 * f32::from(chip & 1)
}

/// Append each point times the whole code.
pub fn spread(points: &[C32], code: &[u8], out: &mut Vec<C32>) {
    out.extend(points.iter().flat_map(|&p| code.iter().map(move |&c| C32::new(p.re * sign(c), p.im * sign(c)))));
}

/// Append the mean of each whole code length of chips, times the code: the points, with noise a code
/// length weaker.
pub fn despread(chips: &[C32], code: &[u8], out: &mut Vec<C32>) {
    if code.is_empty() {
        return;
    }
    let k = (code.len() as f32).recip();
    out.extend(chips.chunks_exact(code.len()).map(|part| {
        let sum = part.iter().zip(code).fold(C32::default(), |a, (&v, &c)| a + C32::new(v.re * sign(c), v.im * sign(c)));
        C32::new(sum.re * k, sum.im * k)
    }));
}

/// What a search for a code found.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Acquired {
    /// Chips before the code starts.
    pub start: usize,
    /// The carrier's offset, one of those tried, in turns a chip.
    pub offset: f64,
    /// The peak over the mean of all places: noise alone stays under about 12.
    pub peak: f64,
}

/// Look for a code of any phase at each of `offsets` (turns a chip), adding up the power of all whole
/// code lengths. Offsets half of one over the code's length apart lose little between them; finer ones cannot be
/// told from each other. `None` without one, or where nothing stands out.
pub fn acquire(chips: &[C32], code: &[u8], offsets: &[f64]) -> Option<Acquired> {
    let n = code.len();
    if n == 0 || chips.len() < n {
        return None;
    }
    let (mut best, mut sum) = (Acquired { start: 0, offset: 0.0, peak: 0.0 }, 0.0);
    for &offset in offsets {
        let mut power = vec![0.0; n];
        for block in chips.chunks_exact(n) {
            let still: Vec<C32> = block.iter().enumerate().map(|(i, &v)| {
                let (s, c) = (TAU * offset * i as f64).sin_cos();
                v * C32::new(c as f32, -s as f32)
            }).collect();
            for (start, p) in power.iter_mut().enumerate() {
                let at = still[start..].iter().chain(&still[..start]);
                let c = at.zip(code).fold(C32::default(), |a, (&v, &c)| a + C32::new(v.re * sign(c), v.im * sign(c)));
                *p += f64::from(c.norm_sqr());
            }
        }
        for (start, p) in power.into_iter().enumerate() {
            sum += p;
            if p > best.peak {
                best = Acquired { start, offset, peak: p };
            }
        }
    }
    best.peak /= sum / (n * offsets.len()) as f64;
    (best.peak > 15.0).then_some(best)
}

/// Move the carrier as `hops` say, in turns a sample, each for `dwell` samples, over and over; with
/// `back` the same way back. The phase starts anew with each hop, as a synthesiser's does, so what is
/// inside a hop must not need the phase of the one before. `from` is the number of the first sample.
pub fn hop(x: &mut [C32], hops: &[f64], dwell: usize, from: usize, back: bool) {
    if hops.is_empty() || dwell == 0 {
        return;
    }
    for (i, v) in x.iter_mut().enumerate() {
        let i = from + i;
        let turns = hops[i / dwell % hops.len()] * (i % dwell) as f64;
        let (s, c) = (TAU * if back { -turns } else { turns }).sin_cos();
        *v = *v * C32::new(c as f32, s as f32);
    }
}

/// The rising chirp of `2^factor` chips, `grain` samples each. The phase after `x` chips of `n` is
/// x^2 / (2 n) - x / 2 turns: from half the band below to half above. In whole numbers modulo
/// 2 n grain^2, so nothing is lost for a large x.
fn rising(factor: u32, grain: usize) -> Option<Vec<C32>> {
    if !(5..=12).contains(&factor) || !(1..=64).contains(&grain) {
        return None;
    }
    let (n, g) = (1u64 << factor, grain as u64);
    let circle = 2 * n * g * g;
    Some((0..n * g).map(|i| {
        let (s, c) = (TAU * ((i * i + (circle - n * g) * i) % circle) as f64 / circle as f64).sin_cos();
        C32::new(c as f32, s as f32)
    }).collect())
}

/// Append the chirps of `symbols` at `grain` samples a chip (1 to 64), as a transmitter sends them and
/// as they are drawn: every `grain`th sample is that of [`Chirps::modulate`]. `None` for a factor that
/// is not 5 to 12, or another grain.
pub fn chirps(factor: u32, grain: usize, symbols: &[u32], out: &mut Vec<C32>) -> Option<()> {
    let up = rising(factor, grain)?;
    for &s in symbols {
        out.extend((0..up.len()).map(|i| up[(i + s as usize * grain) % up.len()]));
    }
    Some(())
}

/// Chirp spread spectrum: a symbol is one of `2^factor` places at which a rising chirp starts, one
/// sample a chip.
#[derive(Clone, Debug)]
pub struct Chirps {
    fft: Fft<f32>,
    up: Vec<C32>,
}

impl Chirps {
    /// `factor` is 5 to 12.
    pub fn new(factor: u32) -> Option<Self> {
        let up = rising(factor, 1)?;
        Some(Self { fft: Fft::new(up.len())?, up })
    }

    /// Samples a symbol, and the number of symbols there are.
    pub fn size(&self) -> usize {
        self.up.len()
    }

    /// Append one chirp a symbol; the bits of a symbol above the largest are ignored.
    pub fn modulate(&self, symbols: &[u32], out: &mut Vec<C32>) {
        let n = self.size();
        for &s in symbols {
            out.extend((0..n).map(|i| self.up[(i + s as usize) % n]));
        }
    }

    /// Append the likeliest symbol of each whole chirp. It needs no phase: times the falling chirp, a
    /// place becomes a frequency, and the strongest is the symbol.
    pub fn demodulate(&self, x: &[C32], out: &mut Vec<u32>) {
        for part in x.chunks_exact(self.size()) {
            let (mut re, mut im): (Vec<f32>, Vec<f32>) = part.iter().zip(&self.up)
                .map(|(&v, u)| v * u.conj()).map(|v| (v.re, v.im)).unzip();
            self.fft.forward(&mut re, &mut im);
            let mut best = (f32::NEG_INFINITY, 0);
            for (k, (a, b)) in re.iter().zip(&im).enumerate() {
                let p = a * a + b * b;
                if p > best.0 {
                    best = (p, k as u32);
                }
            }
            out.push(best.1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::super::map::Constellation;
    use super::super::metrics::Errors;
    use super::*;

    fn labels(n: usize, m: u32) -> Vec<u32> {
        (0..n as u32).map(|i| (i.wrapping_mul(2_654_435_761) >> 16) % m).collect()
    }

    /// The first ten chips in octal: IS-GPS-200, table 3-Ia.
    #[test]
    fn the_codes_are_those_of_gps() {
        for (prn, octal) in [(1, 0o1440), (2, 0o1620), (3, 0o1710), (4, 0o1744), (5, 0o1133), (6, 0o1455), (7, 0o1131)] {
            let first = gps_ca(prn).unwrap()[..10].iter().fold(0, |a, &c| (a << 1) | u32::from(c));
            assert_eq!(first, octal, "{prn}");
        }
        assert_eq!((gps_ca(0), gps_ca(33)), (None, None));
        // a Gold code: 512 ones, and only three values beside the peak, with itself and with others
        let codes: Vec<Vec<i32>> = (1..=32).map(|p| gps_ca(p).unwrap().iter().map(|&c| 1 - 2 * i32::from(c)).collect()).collect();
        for (i, a) in codes.iter().enumerate() {
            assert_eq!(a.iter().sum::<i32>(), -1);
            for b in &codes[i..(i + 3).min(32)] {
                for lag in 0..1023 {
                    let c: i32 = (0..1023).map(|k| a[k] * b[(k + lag) % 1023]).sum();
                    assert!([-65, -1, 63].contains(&c) || (c == 1023 && lag == 0 && a == b), "{c}");
                }
            }
        }
    }

    #[test]
    fn a_code_is_found_below_the_noise_and_read() {
        let (code, table) = (gps_ca(5).unwrap(), Constellation::psk(2, 0.0).unwrap());
        let sent = labels(200, 2);
        let points: Vec<C32> = sent.iter().map(|&l| table.point(l)).collect();
        let mut x = Vec::new();
        spread(&points, &code, &mut x);
        let mut y: Vec<C32> = x[1023 - 300..].iter().enumerate().map(|(i, &v)| {
            let (s, c) = (TAU * 5e-4 * i as f64).sin_cos();
            v * C32::new(c as f32, s as f32)
        }).collect();
        add_noise(&mut y, 15.0, 6);
        let offsets = [-1e-3, -5e-4, 0.0, 5e-4, 1e-3];
        let found = acquire(&y[..1023 * 10], &code, &offsets).unwrap();
        assert_eq!((found.start, found.offset), (300, 5e-4));
        // another satellite's code is not there
        assert_eq!(acquire(&y[..1023 * 10], &gps_ca(9).unwrap(), &offsets), None);
        hop(&mut y, &[5e-4], usize::MAX, 0, true);
        let mut got = Vec::new();
        despread(&y[300..], &code, &mut got);
        assert_eq!(got.iter().map(|&p| table.nearest(p)).collect::<Vec<_>>(), sent[1..]);
        let nothing: [C32; 0] = [];
        assert_eq!(acquire(&nothing, &code, &offsets), None);
        assert_eq!(acquire(&y, &[], &offsets), None);
        assert_eq!(acquire(&y[..2000], &code, &[]), None);
        got.clear();
        despread(&y, &[], &mut got);
        assert!(got.is_empty());
    }

    #[test]
    fn hopping_is_undone_only_by_the_same_hops() {
        let table = Constellation::qam(4).unwrap();
        let clean: Vec<C32> = labels(4000, 4).iter().map(|&l| table.point(l)).collect();
        let hops = [0.1, -0.3, 0.25, 0.0, -0.12];
        let mut x = clean.clone();
        hop(&mut x[..1003], &hops, 40, 0, false);
        hop(&mut x[1003..], &hops, 40, 1003, false);
        let near = |x: &[C32]| x.iter().zip(&clean).filter(|(a, b)| (**a - **b).norm_sqr() < 1e-6).count();
        let mut right = x.clone();
        hop(&mut right, &hops, 40, 0, true);
        assert_eq!(near(&right), 4000);
        hop(&mut x, &[0.1, 0.2], 40, 0, true);
        assert!(near(&x) < 1000);
        let before = x.clone();
        hop(&mut x, &[], 40, 0, true);
        hop(&mut x, &hops, 0, 0, true);
        assert!(x == before);
    }

    #[test]
    fn finer_chirps_are_the_same_chirps_and_stay_in_their_band() {
        let sent = labels(20, 128);
        let (mut coarse, mut fine) = (Vec::new(), Vec::new());
        Chirps::new(7).unwrap().modulate(&sent, &mut coarse);
        chirps(7, 4, &sent, &mut fine).unwrap();
        assert_eq!(fine.len(), 4 * coarse.len());
        for (a, b) in coarse.iter().zip(fine.iter().step_by(4)) {
            assert!((a.re - b.re).abs() < 1e-5 && (a.im - b.im).abs() < 1e-5);
        }
        for part in fine.chunks(512) {
            // a quarter of the band a sample: the frequency in chip rates stays within half of one
            assert!(part.windows(2).all(|w| f64::from((w[1] * w[0].conj()).arg()).abs() / TAU * 4.0 < 0.501));
        }
        for (factor, grain) in [(4, 4), (13, 4), (7, 0), (7, 65)] {
            assert!(chirps(factor, grain, &sent, &mut fine).is_none());
        }
    }

    #[test]
    fn every_chirp_is_itself_and_errs_as_orthogonal_symbols_do() {
        assert!(Chirps::new(4).is_none() && Chirps::new(13).is_none());
        for factor in 5..=12 {
            let css = Chirps::new(factor).unwrap();
            let n = css.size() as u32;
            let sent: Vec<u32> = (0..n).step_by((n as usize / 64).max(1)).collect();
            let (mut x, mut got) = (Vec::new(), Vec::new());
            css.modulate(&sent, &mut x);
            assert!(x.iter().all(|v| (v.norm_sqr() - 1.0).abs() < 1e-5));
            // any phase will do
            x.iter_mut().for_each(|v| *v = *v * C32::new(0.6, -0.8));
            css.demodulate(&x, &mut got);
            assert_eq!(got, sent, "{factor}");
        }
        // 32 orthogonal symbols without phase: Proakis and Salehi, 5th ed., equation 4.5-44
        let css = Chirps::new(5).unwrap();
        let sent = labels(40_000, 32);
        let (mut x, mut got) = (Vec::new(), Vec::new());
        css.modulate(&sent, &mut x);
        add_noise(&mut x, 10.0 * 32f64.log10() - 9.0, 14);
        css.demodulate(&x, &mut got);
        let (es, mut theory, mut choose) = (10f64.powf(0.9), 0.0, 1.0);
        for k in 1..32 {
            let k = f64::from(k);
            choose *= (32.0 - k) / k;
            theory -= choose * (-1f64).powi(k as i32) / (k + 1.0) * (-es * k / (k + 1.0)).exp();
        }
        let e = Errors::between(&got, &sent);
        let (lo, hi) = e.interval(4.0);
        assert!(e.wrong > 100 && lo <= theory && theory <= hi, "{} against {theory}", e.rate());
    }
}
