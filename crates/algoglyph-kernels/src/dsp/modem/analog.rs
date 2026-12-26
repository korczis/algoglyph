//! Analogue modulation, both ways, at baseband: 0 Hz is the carrier.
//!
//! Amplitude: the in-phase axis always carries the message, so its spectrum has both sidebands. The
//! quadrature axis takes one of them away: it is the message through a Hilbert filter, which turns
//! what lies above `edge` Hz by a quarter and fades to nothing at 0 Hz. With a low edge that is SSB,
//! with a wide one VSB, with two messages ISB, and without it DSB. The carrier is a number beside it.
//!
//! Angle: the message turns the carrier (PM), or says how fast it turns (FM).

use core::f64::consts::{PI, TAU};

use super::super::window::{kaiser, kaiser_beta, kaiser_taps};
use super::super::{decim::Decimator, C32};

/// Which sidebands are sent.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Sidebands {
    Both,
    Upper,
    Lower,
    /// Upper and lower, a message each.
    Independent,
}

/// An amplitude modulation.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Amplitude {
    pub sidebands: Sidebands,
    /// The carrier's level: 1 is full (an envelope detector can read a message within -1 to 1), a
    /// small one is a reduced carrier, 0 a suppressed one.
    pub carrier: f64,
    /// Below this many Hz the unwanted sideband fades in instead of being gone. SSB: the lowest
    /// frequency of the message. VSB: the vestige's width.
    pub edge: f64,
    pub rate: f64,
}

/// Why a modulation is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AnalogError {
    /// The rate, or a carrier that is negative or no number.
    Number,
    /// An edge that is not between 1/2000 and 1/4 of the rate.
    Edge,
    /// A deviation that is not positive, or (FM) not under half the rate.
    Deviation,
    /// The envelope of a signal without a full carrier or with one sideband is not its message.
    Envelope,
}

/// The unwanted sideband lies at least this far down, dB.
pub const REJECTION_DB: f64 = 60.0;

impl Amplitude {
    fn check(&self) -> Result<(), AnalogError> {
        let numbers = self.rate.is_finite() && self.rate > 0.0 && self.carrier.is_finite() && self.carrier >= 0.0;
        if !numbers {
            return Err(AnalogError::Number);
        }
        let edge = (self.rate / 2000.0..=self.rate / 4.0).contains(&self.edge);
        if self.sidebands != Sidebands::Both && !edge {
            return Err(AnalogError::Edge);
        }
        Ok(())
    }

    /// A Hilbert filter, odd about its middle; DSB has none.
    fn hilbert(&self) -> Vec<f32> {
        if self.sidebands == Sidebands::Both {
            return vec![0.0];
        }
        // the step of the ideal response at 0 Hz is smoothed over twice the edge
        let n = kaiser_taps(REJECTION_DB + 6.0, 2.0 * self.edge / self.rate) | 1;
        let mid = (n / 2) as i64;
        kaiser(n, kaiser_beta(REJECTION_DB + 6.0)).iter().enumerate().map(|(i, w)| {
            let k = i as i64 - mid;
            if k % 2 == 0 { 0.0 } else { (w * 2.0 / (PI * k as f64)) as f32 }
        }).collect()
    }
}

/// A stream through a filter and beside it, held back as long as the filter takes.
#[derive(Clone, Debug)]
struct Pair {
    filter: Decimator<f32>,
    straight: Decimator<f32>,
}

impl Pair {
    fn new(taps: &[f32]) -> Self {
        let mut middle = vec![0.0; taps.len() / 2 + 1];
        middle[taps.len() / 2] = 1.0;
        Self { filter: Decimator::new(taps, 1), straight: Decimator::new(&middle, 1) }
    }
    fn process(&mut self, x: &[f32]) -> (Vec<f32>, Vec<f32>) {
        let (mut a, mut b) = (Vec::with_capacity(x.len()), Vec::with_capacity(x.len()));
        self.straight.process(x, &mut a);
        self.filter.process(x, &mut b);
        (a, b)
    }
}

/// Messages in, the signal about its carrier out.
#[derive(Clone, Debug)]
pub struct AmplitudeModulator {
    spec: Amplitude,
    main: Pair,
    second: Pair,
}

impl AmplitudeModulator {
    pub fn new(spec: Amplitude) -> Result<Self, AnalogError> {
        spec.check()?;
        let pair = Pair::new(&spec.hilbert());
        Ok(Self { spec, main: pair.clone(), second: pair })
    }

    /// Samples a message comes out later than it went in.
    pub fn delay(&self) -> usize {
        self.main.straight.taps() - 1
    }

    /// Append a sample for each of `message`. `lower` is the lower sideband's own message, read only
    /// for [`Sidebands::Independent`]; where it is shorter it is silence.
    pub fn process(&mut self, message: &[f32], lower: &[f32], out: &mut Vec<C32>) {
        let (m, h) = self.main.process(message);
        let c = self.spec.carrier as f32;
        match self.spec.sidebands {
            Sidebands::Both => out.extend(m.iter().map(|&m| C32::new(c + m, 0.0))),
            Sidebands::Upper => out.extend(m.iter().zip(&h).map(|(&m, &h)| C32::new(c + m, h))),
            Sidebands::Lower => out.extend(m.iter().zip(&h).map(|(&m, &h)| C32::new(c + m, -h))),
            Sidebands::Independent => {
                let mut low = lower[..lower.len().min(message.len())].to_vec();
                low.resize(message.len(), 0.0);
                let (l, g) = self.second.process(&low);
                out.extend((0..m.len()).map(|i| C32::new(c + m[i] + l[i], h[i] - g[i])));
            }
        }
    }
}

/// How the message is read.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AmplitudeDetector {
    /// The length of the sample: no carrier phase needed, a full carrier and both sidebands are.
    Envelope,
    /// The in-phase axis: needs the carrier's phase. What lies in the other sideband is heard too.
    Product,
    /// The same with the other sideband taken away.
    Sideband,
}

/// The signal about its carrier in, messages out.
#[derive(Clone, Debug)]
pub struct AmplitudeDemodulator {
    spec: Amplitude,
    detector: AmplitudeDetector,
    in_phase: Pair,
    quadrature: Pair,
}

impl AmplitudeDemodulator {
    /// The receiver of `spec`. Its carrier level is taken off the message.
    pub fn new(spec: Amplitude, detector: AmplitudeDetector) -> Result<Self, AnalogError> {
        spec.check()?;
        let whole = spec.sidebands == Sidebands::Both;
        match detector {
            AmplitudeDetector::Envelope if !whole || spec.carrier < 1.0 => return Err(AnalogError::Envelope),
            AmplitudeDetector::Sideband if whole => return Err(AnalogError::Edge),
            _ => {}
        }
        let filtered = detector == AmplitudeDetector::Sideband;
        let pair = Pair::new(&if filtered { spec.hilbert() } else { vec![0.0] });
        Ok(Self { spec, detector, in_phase: pair.clone(), quadrature: pair })
    }

    /// Samples a message comes out later than it went in, the modulator's delay not counted.
    pub fn delay(&self) -> usize {
        self.in_phase.straight.taps() - 1
    }

    /// Append the message; for [`Sidebands::Independent`] read by [`AmplitudeDetector::Sideband`],
    /// the upper to `out` and the lower to `lower`.
    pub fn process(&mut self, x: &[C32], out: &mut Vec<f32>, lower: &mut Vec<f32>) {
        let c = self.spec.carrier as f32;
        match self.detector {
            AmplitudeDetector::Envelope => out.extend(x.iter().map(|v| v.norm_sqr().sqrt() - c)),
            AmplitudeDetector::Product => out.extend(x.iter().map(|v| v.re - c)),
            AmplitudeDetector::Sideband => {
                let re: Vec<f32> = x.iter().map(|v| v.re - c).collect();
                let im: Vec<f32> = x.iter().map(|v| v.im).collect();
                let (m, _) = self.in_phase.process(&re);
                let (_, h) = self.quadrature.process(&im);
                // the filter twice is a change of sign, so one sideband adds and the other cancels
                let upper = m.iter().zip(&h).map(|(m, h)| (m - h) / 2.0);
                let below = m.iter().zip(&h).map(|(m, h)| (m + h) / 2.0);
                match self.spec.sidebands {
                    Sidebands::Lower => out.extend(below),
                    Sidebands::Independent => {
                        out.extend(upper);
                        lower.extend(below);
                    }
                    _ => out.extend(upper),
                }
            }
        }
    }
}

/// What the message does to the angle.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Angle {
    /// A message of 1 turns the carrier by this many radians.
    Phase { deviation: f64 },
    /// A message of 1 moves the carrier by this many Hz. NFM and WFM differ in this number.
    Frequency { deviation: f64, rate: f64 },
}

impl Angle {
    /// Turns a sample or, for the phase, turns, for a message of 1.
    fn turns(&self) -> Result<f64, AnalogError> {
        match *self {
            Self::Phase { deviation } if deviation > 0.0 && deviation.is_finite() => Ok(deviation / TAU),
            Self::Frequency { deviation, rate } if deviation > 0.0 && rate.is_finite() && deviation < rate / 2.0 => Ok(deviation / rate),
            _ => Err(AnalogError::Deviation),
        }
    }
}

/// A message in, a signal of constant envelope 1 out.
#[derive(Clone, Debug)]
pub struct AngleModulator {
    spec: Angle,
    turns: f64,
    phase: f64,
}

impl AngleModulator {
    pub fn new(spec: Angle) -> Result<Self, AnalogError> {
        Ok(Self { turns: spec.turns()?, spec, phase: 0.0 })
    }

    /// Append a sample for each of `message`.
    pub fn process(&mut self, message: &[f32], out: &mut Vec<C32>) {
        for &m in message {
            let turn = f64::from(m) * self.turns;
            self.phase = match self.spec {
                Angle::Phase { .. } => turn,
                Angle::Frequency { .. } => (self.phase + turn).rem_euclid(1.0),
            };
            let (s, c) = (TAU * self.phase).sin_cos();
            out.push(C32::new(c as f32, s as f32));
        }
    }
}

/// The signal in, its message out: the step of the phase from sample to sample, for PM summed up.
#[derive(Clone, Debug)]
pub struct AngleDemodulator {
    spec: Angle,
    turns: f64,
    last: C32,
    sum: f64,
}

impl AngleDemodulator {
    pub fn new(spec: Angle) -> Result<Self, AnalogError> {
        Ok(Self { turns: spec.turns()?, spec, last: C32::new(1.0, 0.0), sum: 0.0 })
    }

    /// Append the message. PM is measured from the phase 0, so it needs the carrier's phase, and a
    /// jump of over half a turn between two samples is read the short way round.
    pub fn process(&mut self, x: &[C32], out: &mut Vec<f32>) {
        for &v in x {
            let step = f64::from((v * self.last.conj()).arg()) / TAU;
            self.last = v;
            self.sum += step;
            out.push(match self.spec {
                Angle::Phase { .. } => self.sum / self.turns,
                Angle::Frequency { .. } => step / self.turns,
            } as f32);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::fft::Fft;
    use super::super::super::measure::sinad;
    use super::*;

    const RATE: f64 = 48_000.0;
    const N: usize = 1 << 15;

    fn tone(f: f64, level: f64) -> Vec<f32> {
        (0..N + 8192).map(|i| (level * (TAU * f * i as f64 / RATE).sin()) as f32).collect()
    }

    /// The power within 40 Hz of `f`, dB, by a Blackman-Harris window over the settled part.
    fn level(x: &[C32], f: f64) -> f64 {
        let w = super::super::super::window::blackman_harris(N);
        let part = &x[x.len() - N..];
        let mut re: Vec<f64> = part.iter().zip(&w).map(|(v, w)| f64::from(v.re) * w).collect();
        let mut im: Vec<f64> = part.iter().zip(&w).map(|(v, w)| f64::from(v.im) * w).collect();
        Fft::<f64>::new(N).unwrap().forward(&mut re, &mut im);
        let mid = (f / RATE * N as f64).round() as i64;
        let reach = (40.0 / RATE * N as f64) as i64;
        let sum: f64 = (mid - reach..=mid + reach).map(|k| k.rem_euclid(N as i64) as usize).map(|k| re[k] * re[k] + im[k] * im[k]).sum();
        10.0 * (sum / (N as f64 * w.iter().map(|w| w * w).sum::<f64>())).max(1e-30).log10()
    }

    fn am(sidebands: Sidebands, carrier: f64) -> Amplitude {
        Amplitude { sidebands, carrier, edge: 300.0, rate: RATE }
    }

    fn sent(spec: Amplitude, a: &[f32], b: &[f32]) -> Vec<C32> {
        let mut iq = Vec::new();
        AmplitudeModulator::new(spec).unwrap().process(a, b, &mut iq);
        iq
    }

    fn heard(spec: Amplitude, by: AmplitudeDetector, x: &[C32]) -> (Vec<f32>, Vec<f32>) {
        let (mut a, mut b) = (Vec::new(), Vec::new());
        AmplitudeDemodulator::new(spec, by).unwrap().process(x, &mut a, &mut b);
        (a, b)
    }

    fn clean(audio: &[f32], f: f64) -> f64 {
        sinad(&audio[audio.len() - N..], RATE, &[f], f, (20.0, 20_000.0), 20.0).sinad_db
    }

    #[test]
    fn each_sideband_is_where_it_should_be() {
        for f in [400.0, 1000.0, 9000.0] {
            for (sides, up, down) in [(Sidebands::Both, true, true), (Sidebands::Upper, true, false), (Sidebands::Lower, false, true)] {
                for carrier in [0.0, 0.1, 1.0] {
                    let x = sent(am(sides, carrier), &tone(f, 0.5), &[]);
                    let (hi, lo, mid) = (level(&x, f), level(&x, -f), level(&x, 0.0));
                    // one sideband has twice the amplitude of one of two
                    let on = if up && down { -12.04 } else { -6.02 };
                    for (there, got) in [(up, hi), (down, lo)] {
                        assert!(if there { (got - on).abs() < 0.05 } else { got < on - REJECTION_DB }, "{sides:?} {f}: {hi} {lo}");
                    }
                    let c = 20.0 * f64::max(carrier, 1e-5).log10();
                    assert!(if carrier > 0.0 { (mid - c).abs() < 0.05 } else { mid < -70.0 }, "{carrier}: {mid}");
                }
            }
        }
    }

    #[test]
    fn every_detector_reads_what_it_can() {
        let m = tone(1000.0, 0.8);
        let both = am(Sidebands::Both, 1.0);
        let x = sent(both, &m, &[]);
        let turned: Vec<C32> = x.iter().map(|&z| z * C32::new(0.6, 0.8)).collect();
        assert!(clean(&heard(both, AmplitudeDetector::Envelope, &turned).0, 1000.0) > 100.0);
        assert!(clean(&heard(both, AmplitudeDetector::Product, &x).0, 1000.0) > 100.0);
        for sides in [Sidebands::Upper, Sidebands::Lower] {
            let spec = am(sides, 0.1);
            // a neighbour in the other sideband, as loud
            let mut x = sent(spec, &m, &[]);
            let other = sent(am(if sides == Sidebands::Upper { Sidebands::Lower } else { Sidebands::Upper }, 0.0), &tone(1700.0, 0.8), &[]);
            x.iter_mut().zip(&other).for_each(|(a, b)| *a += *b);
            let filtered = clean(&heard(spec, AmplitudeDetector::Sideband, &x).0, 1000.0);
            let plain = clean(&heard(spec, AmplitudeDetector::Product, &x).0, 1000.0);
            assert!(filtered > 58.0 && plain < 1.0, "{sides:?}: {filtered} {plain}");
        }
    }

    #[test]
    fn independent_sidebands_carry_two_messages() {
        let spec = am(Sidebands::Independent, 0.0);
        let x = sent(spec, &tone(1000.0, 0.5), &tone(1500.0, 0.5));
        let (up, low) = heard(spec, AmplitudeDetector::Sideband, &x);
        assert!(clean(&up, 1000.0) > 58.0 && clean(&low, 1500.0) > 58.0);
        // a missing second message is silence
        let x = sent(spec, &tone(1000.0, 0.5), &[]);
        assert!(level(&x, -1000.0) < -66.0);
    }

    /// The vestige: what a frequency has in one sideband and in the other sums to the same.
    #[test]
    fn a_vestigial_sideband_fades_and_the_message_stays_whole() {
        let spec = Amplitude { edge: 1000.0, ..am(Sidebands::Upper, 0.0) };
        let mut seen = Vec::new();
        for f in [120.0, 300.0, 500.0, 800.0, 1000.0, 3000.0] {
            let x = sent(spec, &tone(f, 1.0), &[]);
            let (up, down) = (10f64.powf(level(&x, f) / 20.0), 10f64.powf(level(&x, -f) / 20.0));
            assert!((up + down - 1.0).abs() < 2e-3, "{f}: {up} {down}");
            assert!(clean(&heard(spec, AmplitudeDetector::Product, &x).0, f) > 90.0);
            seen.push(down);
        }
        assert!(seen.windows(2).all(|w| w[1] < w[0]) && seen[0] > 0.2 && seen[4] < 1e-3, "{seen:?}");
    }

    #[test]
    fn frequency_and_phase_come_back() {
        let m = tone(1000.0, 1.0);
        for spec in [Angle::Frequency { deviation: 2500.0, rate: RATE }, Angle::Frequency { deviation: 12_000.0, rate: RATE }, Angle::Phase { deviation: 1.0 }, Angle::Phase { deviation: 6.0 }] {
            let (mut x, mut y) = (Vec::new(), Vec::new());
            AngleModulator::new(spec).unwrap().process(&m, &mut x);
            AngleDemodulator::new(spec).unwrap().process(&x, &mut y);
            assert!(x.iter().all(|v| (v.norm_sqr() - 1.0).abs() < 1e-5));
            assert!(clean(&y, 1000.0) > 80.0, "{spec:?}: {}", clean(&y, 1000.0));
            assert!(y[100..].iter().zip(&m[100..]).all(|(a, b)| (a - b).abs() < 1e-3), "{spec:?}");
        }
    }

    /// The sidebands of a tone are Bessel functions of the index: Carson (1922). Values of J0 to J2 at
    /// 1 from Abramowitz and Stegun, table 9.1.
    #[test]
    fn a_tone_makes_the_sidebands_of_bessel_and_pm_is_fm_of_the_slope() {
        let m = tone(1000.0, 1.0);
        let (mut fm, mut pm) = (Vec::new(), Vec::new());
        AngleModulator::new(Angle::Frequency { deviation: 1000.0, rate: RATE }).unwrap().process(&m, &mut fm);
        AngleModulator::new(Angle::Phase { deviation: 1.0 }).unwrap().process(&m, &mut pm);
        for (n, j) in [(0.0, 0.765_198), (1.0, 0.440_051), (2.0, 0.114_903)] {
            for side in [-1000.0, 1000.0] {
                for x in [&fm, &pm] {
                    let got = 10f64.powf(level(x, side * n) / 20.0);
                    assert!((got - j).abs() < 1.5e-3, "{n}: {got} against {j}");
                }
            }
        }
        // the same message by its slope through FM is the PM signal
        let slope: Vec<f32> = m.iter().scan(0.0, |last, &v| Some(v - core::mem::replace(last, v))).collect();
        let mut same = Vec::new();
        AngleModulator::new(Angle::Frequency { deviation: RATE / TAU, rate: RATE }).unwrap().process(&slope, &mut same);
        assert!(same.iter().zip(&pm).all(|(a, b)| (*a - *b).norm_sqr() < 1e-6));
    }

    #[test]
    fn blocks_do_not_matter() {
        let (a, b) = (tone(700.0, 0.4), tone(1900.0, 0.3));
        let spec = am(Sidebands::Independent, 0.2);
        let fm = Angle::Frequency { deviation: 5000.0, rate: RATE };
        let run = |k: usize| {
            let (mut tx, mut rx) = (AmplitudeModulator::new(spec).unwrap(), AmplitudeDemodulator::new(spec, AmplitudeDetector::Sideband).unwrap());
            let (mut f, mut g) = (AngleModulator::new(fm).unwrap(), AngleDemodulator::new(fm).unwrap());
            let (mut u, mut l, mut y) = (Vec::new(), Vec::new(), Vec::new());
            for (a, b) in a[..9000].chunks(k).zip(b[..9000].chunks(k)) {
                let (mut x, mut z) = (Vec::new(), Vec::new());
                tx.process(a, b, &mut x);
                rx.process(&x, &mut u, &mut l);
                f.process(a, &mut z);
                g.process(&z, &mut y);
            }
            (u, l, y, tx.delay() + rx.delay())
        };
        let whole = run(9000);
        assert_eq!(run(1), whole);
        assert_eq!(run(127), whole);
        // the delay is what it says
        let late = whole.3;
        assert!((2000..8000).all(|i| (whole.0[i + late] - a[i]).abs() < 2e-3));
    }

    #[test]
    fn refusals() {
        let new = |s: Amplitude, d| (AmplitudeModulator::new(s).err(), AmplitudeDemodulator::new(s, d).err());
        let both = |e| (Some(e), Some(e));
        let up = am(Sidebands::Upper, 0.0);
        for bad in [Amplitude { rate: 0.0, ..up }, Amplitude { carrier: -1.0, ..up }, Amplitude { carrier: f64::NAN, ..up }] {
            assert_eq!(new(bad, AmplitudeDetector::Product), both(AnalogError::Number));
        }
        for edge in [0.0, 13_000.0, f64::NAN] {
            assert_eq!(new(Amplitude { edge, ..up }, AmplitudeDetector::Product), both(AnalogError::Edge));
        }
        for s in [up, am(Sidebands::Both, 0.5)] {
            assert_eq!(new(s, AmplitudeDetector::Envelope), (None, Some(AnalogError::Envelope)));
        }
        assert_eq!(new(am(Sidebands::Both, 1.0), AmplitudeDetector::Sideband), (None, Some(AnalogError::Edge)));
        for a in [Angle::Phase { deviation: 0.0 }, Angle::Phase { deviation: f64::INFINITY }, Angle::Frequency { deviation: 24_000.0, rate: RATE }] {
            assert_eq!(AngleModulator::new(a).err(), Some(AnalogError::Deviation));
            assert_eq!(AngleDemodulator::new(a).err(), Some(AnalogError::Deviation));
        }
    }
}
