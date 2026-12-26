//! Many carriers at once: OFDM with a cyclic prefix, and DFT-s-OFDM, whose symbols are spread over
//! the carriers first so that the peaks are lower. The points come from [`super::map`]; with
//! [`super::code`] around them it is COFDM.

use core::f64::consts::TAU;

use super::super::{fft::Fft, C32};

/// A multicarrier waveform.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Ofdm {
    /// The transform: a power of two from 16 to 8192.
    pub size: usize,
    /// Carriers in use: even, half on each side of the middle one, which stays empty.
    pub carriers: usize,
    /// Samples of the symbol's end repeated before it.
    pub prefix: usize,
    /// Spread each symbol's points over the carriers by a DFT.
    pub spread: bool,
}

/// Why a waveform is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OfdmError {
    Size,
    Carriers,
    Prefix,
    /// The points do not fill whole symbols.
    Points,
}

/// Both directions of an [`Ofdm`].
#[derive(Clone, Debug)]
pub struct OfdmModem {
    spec: Ofdm,
    fft: Fft<f32>,
    /// The spreading DFT's phasors, e^(-j 2 pi k / carriers) / sqrt(carriers).
    twiddle: Vec<C32>,
    /// What each carrier went through.
    channel: Vec<C32>,
}

impl OfdmModem {
    pub fn new(spec: Ofdm) -> Result<Self, OfdmError> {
        if !(16..=8192).contains(&spec.size) {
            return Err(OfdmError::Size);
        }
        let fft = Fft::new(spec.size).ok_or(OfdmError::Size)?;
        if spec.carriers < 2 || spec.carriers % 2 == 1 || spec.carriers > spec.size - 2 {
            return Err(OfdmError::Carriers);
        }
        if spec.prefix > spec.size {
            return Err(OfdmError::Prefix);
        }
        let k = (spec.carriers as f64).sqrt().recip();
        let twiddle = (0..spec.carriers).map(|i| {
            let (s, c) = (TAU * i as f64 / spec.carriers as f64).sin_cos();
            C32::new((k * c) as f32, (-k * s) as f32)
        }).collect();
        Ok(Self { spec, fft, twiddle, channel: vec![C32::new(1.0, 0.0); spec.carriers] })
    }

    /// Samples a symbol.
    pub fn symbol(&self) -> usize {
        self.spec.size + self.spec.prefix
    }

    /// The transform's bin of the carrier `k`, the lowest frequency first.
    fn bin(&self, k: usize) -> usize {
        let half = self.spec.carriers / 2;
        if k < half { self.spec.size - half + k } else { k - half + 1 }
    }

    fn dft(&self, x: &[C32], back: bool) -> Vec<C32> {
        let n = x.len();
        (0..n).map(|k| {
            x.iter().enumerate().fold(C32::default(), |a, (i, &v)| {
                let w = self.twiddle[i * k % n];
                a + v * if back { w.conj() } else { w }
            })
        }).collect()
    }

    /// Append the symbols that carry `points`, `carriers` in each, at mean power 1.
    pub fn modulate(&self, points: &[C32], out: &mut Vec<C32>) -> Result<(), OfdmError> {
        let (n, used) = (self.spec.size, self.spec.carriers);
        if points.len() % used != 0 {
            return Err(OfdmError::Points);
        }
        let k = (used as f32).sqrt().recip();
        for symbol in points.chunks_exact(used) {
            let spread;
            let symbol = if self.spec.spread { spread = self.dft(symbol, false); &spread } else { symbol };
            // the inverse transform is the forward one with the axes exchanged
            let (mut re, mut im) = (vec![0.0; n], vec![0.0; n]);
            for (c, p) in symbol.iter().enumerate() {
                (im[self.bin(c)], re[self.bin(c)]) = (p.re * k, p.im * k);
            }
            self.fft.forward(&mut re, &mut im);
            let at = |i: usize| C32::new(im[i], re[i]);
            out.extend((n - self.spec.prefix..n).map(at));
            out.extend((0..n).map(at));
        }
        Ok(())
    }

    /// The carriers of one symbol's samples, its prefix first.
    fn carriers(&self, samples: &[C32]) -> Vec<C32> {
        let body = &samples[self.spec.prefix..];
        let mut re: Vec<f32> = body.iter().map(|v| v.re).collect();
        let mut im: Vec<f32> = body.iter().map(|v| v.im).collect();
        self.fft.forward(&mut re, &mut im);
        let k = (self.spec.carriers as f32).sqrt() / self.spec.size as f32;
        (0..self.spec.carriers).map(|c| self.bin(c)).map(|b| C32::new(re[b] * k, im[b] * k)).collect()
    }

    /// Learn the channel from one symbol of known `points`, none of them zero.
    pub fn train(&mut self, samples: &[C32], points: &[C32]) -> Result<(), OfdmError> {
        if samples.len() != self.symbol() || points.len() != self.spec.carriers {
            return Err(OfdmError::Points);
        }
        let sent = if self.spec.spread { self.dft(points, false) } else { points.to_vec() };
        let got = self.carriers(samples);
        for ((h, y), x) in self.channel.iter_mut().zip(got).zip(sent) {
            let p = x.norm_sqr().max(1e-12);
            let v = y * x.conj();
            *h = C32::new(v.re / p, v.im / p);
        }
        Ok(())
    }

    /// Append the points of whole symbols, each carrier divided by its channel, and to `weight` the
    /// power of that channel: how much a point of it is worth. Spread points share one weight.
    pub fn demodulate(&self, samples: &[C32], out: &mut Vec<C32>, weight: &mut Vec<f32>) -> Result<(), OfdmError> {
        if samples.len() % self.symbol() != 0 {
            return Err(OfdmError::Points);
        }
        for symbol in samples.chunks_exact(self.symbol()) {
            let mut y = self.carriers(symbol);
            for (v, h) in y.iter_mut().zip(&self.channel) {
                let z = *v * h.conj();
                let p = h.norm_sqr().max(1e-12);
                *v = C32::new(z.re / p, z.im / p);
            }
            if self.spec.spread {
                y = self.dft(&y, true);
                let mean = self.channel.iter().map(|h| h.norm_sqr().max(1e-12).recip()).sum::<f32>() / y.len() as f32;
                weight.extend(y.iter().map(|_| mean.recip()));
            } else {
                weight.extend(self.channel.iter().map(|h| h.norm_sqr()));
            }
            out.extend(y);
        }
        Ok(())
    }

    /// Where a symbol starts in the first `size + 2 * symbol` samples and more, from the likeness of a
    /// prefix to the end it repeats, and the carrier's offset in carrier spacings, -1/2 to 1/2 (van de
    /// Beek, Sandell and Borjesson, 1997). `None` when too short, without a prefix, or when no place
    /// is alike by half.
    pub fn find(&self, samples: &[C32]) -> Option<(usize, f64)> {
        let (n, cp, whole) = (self.spec.size, self.spec.prefix, self.symbol());
        let symbols = samples.len().checked_sub(n + cp)? / whole;
        if cp == 0 || symbols == 0 {
            return None;
        }
        let mut best = (0.5f32, None);
        for start in 0..whole {
            let (mut sum, mut power) = (C32::default(), 0.0);
            for s in 0..symbols {
                for i in start + s * whole..start + s * whole + cp {
                    let (a, b) = (samples[i], samples[i + n]);
                    sum += b * a.conj();
                    power += (a.norm_sqr() + b.norm_sqr()) / 2.0;
                }
            }
            let alike = sum.norm_sqr().sqrt() / power;
            if alike > best.0 {
                best = (alike, Some((start, f64::from(sum.arg()) / TAU)));
            }
        }
        best.1
    }
}

/// The peak power over the mean, dB.
pub fn peak_to_average(x: &[C32]) -> f64 {
    let (mut most, mut sum) = (0f32, 0f64);
    for v in x {
        most = most.max(v.norm_sqr());
        sum += f64::from(v.norm_sqr());
    }
    10.0 * (f64::from(most) * x.len() as f64 / sum).log10()
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::super::bits::{pack, unpack};
    use super::super::code;
    use super::super::map::Constellation;
    use super::super::metrics::Errors;
    use super::*;

    const PLAIN: Ofdm = Ofdm { size: 64, carriers: 52, prefix: 16, spread: false };

    fn labels(n: usize, m: u32) -> Vec<u32> {
        let mut s = 31u64;
        (0..n).map(|_| {
            s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (s >> 40) as u32 % m
        }).collect()
    }

    fn points(c: &Constellation, l: &[u32]) -> Vec<C32> {
        l.iter().map(|&l| c.point(l)).collect()
    }

    /// Through echoes, by samples late.
    fn echoes(x: &[C32], taps: &[(usize, C32)]) -> Vec<C32> {
        (0..x.len()).map(|i| taps.iter().filter(|(d, _)| *d <= i).fold(C32::default(), |a, &(d, h)| a + x[i - d] * h)).collect()
    }

    #[test]
    fn the_signal_is_the_sum_its_definition_says_and_comes_back() {
        let table = Constellation::qam(256).unwrap();
        for spread in [false, true] {
            for (size, carriers, prefix) in [(16, 14, 0), (64, 52, 16), (256, 180, 18), (8192, 24, 100)] {
                let modem = OfdmModem::new(Ofdm { size, carriers, prefix, spread }).unwrap();
                let sent = labels(3 * carriers, 256);
                let (mut x, mut got, mut w) = (Vec::new(), Vec::new(), Vec::new());
                modem.modulate(&points(&table, &sent), &mut x).unwrap();
                assert_eq!(x.len(), 3 * modem.symbol());
                assert_eq!(x[..prefix], x[size..size + prefix]);
                if !spread {
                    let i = 5;
                    let direct = sent[..carriers].iter().enumerate().fold(C32::default(), |a, (k, &l)| {
                        let f = if k < carriers / 2 { k as f64 - carriers as f64 / 2.0 } else { k as f64 - carriers as f64 / 2.0 + 1.0 };
                        let (s, c) = (TAU * f * f64::from(i) / size as f64).sin_cos();
                        a + table.point(l) * C32::new(c as f32, s as f32)
                    });
                    let k = (carriers as f32).sqrt().recip();
                    assert!((C32::new(direct.re * k, direct.im * k) - x[prefix + i as usize]).norm_sqr() < 1e-8);
                }
                modem.demodulate(&x, &mut got, &mut w).unwrap();
                assert_eq!(got.iter().map(|&p| table.nearest(p)).collect::<Vec<_>>(), sent);
                assert!(w.iter().all(|v| (v - 1.0).abs() < 1e-6));
            }
        }
    }

    #[test]
    fn echoes_within_the_prefix_are_undone_and_longer_ones_are_not() {
        let table = Constellation::qam(64).unwrap();
        for spread in [false, true] {
            let mut modem = OfdmModem::new(Ofdm { spread, ..PLAIN }).unwrap();
            let sent = labels(52 * 40, 64);
            let mut x = Vec::new();
            modem.modulate(&points(&table, &sent), &mut x).unwrap();
            for (late, whole) in [(16, true), (40, false)] {
                let y = echoes(&x, &[(0, C32::new(0.9, 0.1)), (3, C32::new(0.1, -0.3)), (late, C32::new(-0.2, 0.1))]);
                let (first, rest) = y.split_at(modem.symbol());
                modem.train(first, &points(&table, &sent[..52])).unwrap();
                let (mut got, mut w) = (Vec::new(), Vec::new());
                modem.demodulate(rest, &mut got, &mut w).unwrap();
                let e = Errors::between(&got.iter().map(|&p| table.nearest(p)).collect::<Vec<_>>(), &sent[52..]);
                assert!(if whole { e.wrong == 0 } else { e.rate() > 0.05 }, "{late} {spread}: {e:?}");
            }
        }
    }

    #[test]
    fn the_start_and_the_offset_are_found_and_not_in_noise() {
        let modem = OfdmModem::new(Ofdm { size: 256, carriers: 200, prefix: 32, spread: false }).unwrap();
        let mut x = Vec::new();
        modem.modulate(&points(&Constellation::qam(16).unwrap(), &labels(200 * 12, 16)), &mut x).unwrap();
        for (cut, offset) in [(0, 0.0), (100, 0.3), (287, -0.45)] {
            let mut y: Vec<C32> = x[cut..].iter().enumerate().map(|(i, &v)| {
                let (s, c) = (TAU * offset * i as f64 / 256.0).sin_cos();
                v * C32::new(c as f32, s as f32)
            }).collect();
            add_noise(&mut y, -15.0, 4);
            let (start, by) = modem.find(&y).unwrap();
            assert_eq!(start, (288 - cut) % 288);
            assert!((by - offset).abs() < 0.01, "{by} against {offset}");
        }
        let mut noise = vec![C32::default(); 288 * 12];
        add_noise(&mut noise, 0.0, 9);
        assert_eq!(modem.find(&noise), None);
        assert_eq!(modem.find(&x[..300]), None);
        assert_eq!(modem.find(&x[..10]), None);
        assert_eq!(OfdmModem::new(Ofdm { prefix: 0, ..PLAIN }).unwrap().find(&x), None);
    }

    #[test]
    fn spreading_lowers_the_peaks() {
        let peaks = |spread| {
            let modem = OfdmModem::new(Ofdm { size: 512, carriers: 120, prefix: 0, spread }).unwrap();
            let mut x = Vec::new();
            modem.modulate(&points(&Constellation::qam(4).unwrap(), &labels(120 * 200, 4)), &mut x).unwrap();
            let mean: f64 = x.chunks(512).map(peak_to_average).sum::<f64>() / 200.0;
            mean
        };
        let (plain, spread) = (peaks(false), peaks(true));
        assert!(plain - spread > 1.5, "{plain} {spread}");
    }

    /// COFDM: an echo as loud as the signal takes some carriers away; the code brings their bits back.
    #[test]
    fn a_code_across_the_carriers_survives_a_channel_with_holes() {
        let table = Constellation::qam(4).unwrap();
        let mut modem = OfdmModem::new(PLAIN).unwrap();
        let data = unpack(&labels(52 * 30 - code::TAIL, 2), 1);
        let coded = code::interleave(&code::encode(&data), 16);
        let mut all = labels(52, 4);
        all.extend(pack(&coded, 2));
        let mut x = Vec::new();
        modem.modulate(&points(&table, &all), &mut x).unwrap();
        let mut y = echoes(&x, &[(0, C32::new(0.7, 0.0)), (7, C32::new(0.0, 0.7))]);
        add_noise(&mut y, -9.0, 12);
        // the training symbol is sent often enough that its own noise does not matter: here without any
        let clean = echoes(&x, &[(0, C32::new(0.7, 0.0)), (7, C32::new(0.0, 0.7))]);
        modem.train(&clean[..modem.symbol()], &points(&table, &all[..52])).unwrap();
        let (mut got, mut w) = (Vec::new(), Vec::new());
        modem.demodulate(&y[modem.symbol()..], &mut got, &mut w).unwrap();
        let mut soft = vec![0.0; 2 * got.len()];
        for ((p, w), s) in got.iter().zip(&w).zip(soft.chunks_mut(2)) {
            table.soft(*p, 0.12 / w.max(1e-6), s);
        }
        let hard: Vec<u8> = soft.iter().map(|&s| u8::from(s < 0.0)).collect();
        let uncoded = Errors::between(&hard, &coded);
        let decoded = Errors::between(&code::decode(&code::deinterleave(&soft, 16)), &data);
        assert!(uncoded.rate() > 0.02 && decoded.wrong == 0 && decoded.of == data.len() as u64, "{uncoded:?} {decoded:?}");
    }

    #[test]
    fn refusals() {
        let why = |s| OfdmModem::new(s).err();
        for size in [8, 100, 16_384] {
            assert_eq!(why(Ofdm { size, ..PLAIN }), Some(OfdmError::Size));
        }
        for carriers in [0, 51, 64] {
            assert_eq!(why(Ofdm { carriers, ..PLAIN }), Some(OfdmError::Carriers));
        }
        assert_eq!(why(Ofdm { prefix: 65, ..PLAIN }), Some(OfdmError::Prefix));
        let mut m = OfdmModem::new(PLAIN).unwrap();
        let x = [C32::default(); 80];
        assert_eq!(m.modulate(&x[..51], &mut Vec::new()), Err(OfdmError::Points));
        assert_eq!(m.demodulate(&x[..79], &mut Vec::new(), &mut Vec::new()), Err(OfdmError::Points));
        assert_eq!(m.train(&x, &x[..51]), Err(OfdmError::Points));
        assert_eq!(m.train(&x[..79], &x[..52]), Err(OfdmError::Points));
    }
}
