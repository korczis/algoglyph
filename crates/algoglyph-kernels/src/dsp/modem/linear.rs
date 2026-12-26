//! Linear modulation: a symbol is a point of a constellation times a pulse. ASK, PSK, QAM and APSK
//! are its tables; an offset, a turn a symbol and differential coding are its parameters.

use super::super::{decim::Decimator, resample::Resampler, C32};
use super::bits::{gray, ungray, Differential};
use super::map::Constellation;
use super::pulse::Pulse;

/// A linear modulation.
#[derive(Clone, Debug, PartialEq)]
pub struct Linear {
    pub constellation: Constellation,
    pub pulse: Pulse,
    /// Samples a symbol.
    pub sps: u32,
    /// The constellation turns by this many radians each symbol: pi/2 for the pi/2-BPSK of 5G NR,
    /// 3 pi/8 for the 8-PSK of EDGE.
    pub turn: f64,
    /// The quadrature comes half a symbol later (OQPSK).
    pub offset: bool,
}

/// Why a modulation is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LinearError {
    /// The pulse's numbers, or the samples a symbol.
    Pulse,
    /// Half a symbol is no whole number of samples.
    OddOffset,
    /// The turn is no number.
    Turn,
}

impl Linear {
    /// The modulation without offset or turn.
    pub fn new(constellation: Constellation, pulse: Pulse, sps: u32) -> Self {
        Self { constellation, pulse, sps, turn: 0.0, offset: false }
    }

    fn check(&self) -> Result<(), LinearError> {
        if !self.pulse.is_valid(self.sps) {
            Err(LinearError::Pulse)
        } else if self.offset && self.sps % 2 == 1 {
            Err(LinearError::OddOffset)
        } else if !self.turn.is_finite() {
            Err(LinearError::Turn)
        } else {
            Ok(())
        }
    }

    fn half(&self) -> usize {
        if self.offset { self.sps as usize / 2 } else { 0 }
    }
}

/// Holds one axis back by some samples.
#[derive(Clone, Debug)]
struct Lag {
    ring: Vec<f32>,
    at: usize,
}

impl Lag {
    fn new(by: usize) -> Self {
        Self { ring: vec![0.0; by], at: 0 }
    }
    fn next(&mut self, v: f32) -> f32 {
        if self.ring.is_empty() {
            return v;
        }
        let old = core::mem::replace(&mut self.ring[self.at], v);
        self.at = (self.at + 1) % self.ring.len();
        old
    }
}

/// Counts symbols and gives the turn of each.
#[derive(Clone, Debug)]
struct Turner {
    /// Turns (not radians) a symbol.
    step: f64,
    phase: f64,
}

impl Turner {
    fn new(radians: f64) -> Self {
        Self { step: radians / core::f64::consts::TAU, phase: 0.0 }
    }
    fn next(&mut self) -> C32 {
        let (s, c) = (core::f64::consts::TAU * self.phase).sin_cos();
        self.phase = (self.phase + self.step).rem_euclid(1.0);
        C32::new(c as f32, s as f32)
    }
}

/// Symbols in, a baseband signal of mean power 1 out.
#[derive(Clone, Debug)]
pub struct LinearModulator {
    spec: Linear,
    shape: Resampler<C32>,
    turner: Turner,
    lag: Lag,
    points: Vec<C32>,
}

impl LinearModulator {
    pub fn new(spec: Linear) -> Result<Self, LinearError> {
        spec.check()?;
        let taps: Vec<f32> = spec.pulse.taps(spec.sps).iter().map(|h| (h / f64::from(spec.sps)) as f32).collect();
        Ok(Self {
            shape: Resampler::with_taps(&taps, spec.sps as usize, 1),
            turner: Turner::new(spec.turn),
            lag: Lag::new(spec.half()),
            points: Vec::new(),
            spec,
        })
    }

    /// Append `sps` samples for each label. The tail of the last symbols needs
    /// [`LinearDemodulator::latency`] more symbols, of any value, to come out.
    pub fn process(&mut self, labels: &[u32], out: &mut Vec<C32>) {
        self.points.clear();
        for &l in labels {
            self.points.push(self.spec.constellation.point(l) * self.turner.next());
        }
        let from = out.len();
        self.shape.process(&self.points, out);
        for v in &mut out[from..] {
            v.im = self.lag.next(v.im);
        }
    }
}

/// The matched receiver of a signal whose carrier and symbol instants are known: points out, one a
/// symbol. What finds the carrier and the instants stands before it.
#[derive(Clone, Debug)]
pub struct LinearDemodulator {
    filter: Decimator<C32>,
    turner: Turner,
    lag: Lag,
    latency: usize,
    /// Outputs to drop before the first symbol.
    early: usize,
    lagged: Vec<C32>,
}

impl LinearDemodulator {
    pub fn new(spec: &Linear) -> Result<Self, LinearError> {
        spec.check()?;
        let sps = spec.sps as usize;
        let h = spec.pulse.taps(spec.sps);
        // both filters' delay and the offset, filled up to whole symbols
        let delay = h.len() - 1 + spec.half();
        let latency = delay.div_ceil(sps);
        let mut taps = vec![0.0; latency * sps - delay];
        taps.extend(h.iter().map(|v| (v / f64::from(spec.sps)) as f32));
        Ok(Self {
            filter: Decimator::new(&taps, sps),
            turner: Turner::new(-spec.turn),
            lag: Lag::new(spec.half()),
            latency,
            early: latency,
            lagged: Vec::new(),
        })
    }

    /// How many symbols later a symbol comes out than it went in.
    pub fn latency(&self) -> usize {
        self.latency
    }

    /// Append the received points, turned back, in the order they were sent.
    pub fn process(&mut self, samples: &[C32], out: &mut Vec<C32>) {
        self.lagged.clear();
        for &v in samples {
            self.lagged.push(C32::new(self.lag.next(v.re), v.im));
        }
        let from = out.len();
        self.filter.process(&self.lagged, out);
        let drop = self.early.min(out.len() - from);
        self.early -= drop;
        out.drain(from..from + drop);
        for v in &mut out[from..] {
            *v = *v * self.turner.next();
        }
    }
}

/// Differential phase keying on `m` phases: a label names a step of the phase, Gray coded, and
/// every step may carry a fixed `extra` turn: pi/4 for pi/4-DQPSK, pi/8 for pi/8-D8PSK.
#[derive(Clone, Debug)]
pub struct DifferentialPhase {
    m: u32,
    code: Differential,
    last: C32,
    extra: C32,
}

impl DifferentialPhase {
    /// `m` is a power of two from 2 to 64, as for [`Constellation::psk`]; `extra` in radians is also
    /// the turn the [`Linear`] modulation gets.
    pub fn new(m: u32, extra: f64) -> Self {
        let (s, c) = extra.sin_cos();
        Self { m, code: Differential::new(m), last: C32::new(1.0, 0.0), extra: C32::new(c as f32, -s as f32) }
    }

    /// The label of the phase to send, for [`Constellation::psk`], from the data label.
    pub fn encode(&mut self, label: u32) -> u32 {
        gray(self.code.encode(ungray(label & (self.m - 1))))
    }

    /// The data label from this point and the one before it, by the angle between them. It needs no
    /// carrier phase; it costs noise, for both points carry some. Give it points as received, not
    /// turned back.
    pub fn decide(&mut self, z: C32) -> u32 {
        let d = z * self.last.conj() * self.extra;
        self.last = z;
        let m = self.m as f32;
        gray((d.arg() / core::f32::consts::TAU * m).round().rem_euclid(m) as u32 % self.m)
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::super::bits::unpack;
    use super::super::map::Levels;
    use super::super::metrics::{evm, Errors};
    use super::*;
    use core::f64::consts::{FRAC_PI_2, FRAC_PI_4, PI};

    const RRC: Pulse = Pulse::RootRaisedCosine { roll: 0.25, span: 16 };

    fn labels(n: usize, m: u32, seed: u64) -> Vec<u32> {
        let mut s = seed;
        (0..n).map(|_| {
            s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (s >> 40) as u32 % m
        }).collect()
    }

    /// Send, add noise at `es_n0` dB, receive: the points, as many as sent.
    fn link(spec: &Linear, sent: &[u32], es_n0: Option<f64>, turned_back: bool) -> Vec<C32> {
        let mut rx_spec = spec.clone();
        if !turned_back {
            rx_spec.turn = 0.0;
        }
        let mut rx = LinearDemodulator::new(&rx_spec).unwrap();
        let mut all = sent.to_vec();
        all.resize(sent.len() + rx.latency(), 0);
        let (mut iq, mut got) = (Vec::new(), Vec::new());
        LinearModulator::new(spec.clone()).unwrap().process(&all, &mut iq);
        if let Some(db) = es_n0 {
            add_noise(&mut iq, 10.0 * f64::from(spec.sps).log10() - db, 11);
        }
        rx.process(&iq, &mut got);
        assert_eq!(got.len(), sent.len());
        got
    }

    /// The tail of the normal distribution, by Simpson's rule on Craig's integral (1991).
    fn q(x: f64) -> f64 {
        let n = 2000;
        let f = |i: usize| {
            let s = (FRAC_PI_2 * i as f64 / n as f64).sin();
            if i == 0 { 0.0 } else { (-x * x / (2.0 * s * s)).exp() }
        };
        let sum: f64 = (0..=n).map(|i| f(i) * if i == 0 || i == n { 1.0 } else if i % 2 == 1 { 4.0 } else { 2.0 }).sum();
        sum * FRAC_PI_2 / n as f64 / 3.0 / PI
    }

    fn within(e: Errors, theory: f64, what: &str) {
        let (lo, hi) = e.interval(4.0);
        assert!(e.wrong >= 100, "{what}: too few errors, {e:?}");
        assert!(lo <= theory && theory <= hi, "{what}: {} against {theory}, {e:?}", e.rate());
    }

    #[test]
    fn every_table_comes_back_without_noise() {
        let mut tables: Vec<Constellation> = [4, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
            .iter().map(|&m| Constellation::qam(m).unwrap()).collect();
        for m in [2, 4, 8, 16, 32, 64] {
            tables.push(Constellation::psk(m, 0.0).unwrap());
        }
        for m in [2, 4, 8, 16] {
            tables.push(Constellation::ask(m, Levels::Unipolar).unwrap());
            tables.push(Constellation::ask(m, Levels::Bipolar).unwrap());
        }
        let long = Pulse::RootRaisedCosine { roll: 0.35, span: 40 };
        for c in tables {
            for (pulse, sps, offset, turn) in [(long, 4, false, 0.0), (Pulse::Rect, 5, false, 0.7), (Pulse::HalfSine, 8, true, 0.0), (long, 2, true, 0.0)] {
                let spec = Linear { turn, offset, ..Linear::new(c.clone(), pulse, sps) };
                let sent = labels(3000, 1 << c.bits(), 5);
                let got: Vec<u32> = link(&spec, &sent, None, true).iter().map(|&z| c.nearest(z)).collect();
                assert_eq!(got, sent, "{} points, {pulse:?}, offset {offset}", 1 << c.bits());
            }
        }
    }

    #[test]
    fn the_signal_has_power_one_and_blocks_do_not_matter() {
        let spec = Linear { turn: FRAC_PI_2, offset: true, ..Linear::new(Constellation::qam(16).unwrap(), RRC, 4) };
        let sent = labels(20_000, 16, 9);
        let (mut whole, mut points) = (Vec::new(), Vec::new());
        LinearModulator::new(spec.clone()).unwrap().process(&sent, &mut whole);
        LinearDemodulator::new(&spec).unwrap().process(&whole, &mut points);
        let power = whole.iter().map(|v| v.norm_sqr()).sum::<f32>() / whole.len() as f32;
        assert!((power - 1.0).abs() < 0.02, "{power}");
        for (n, k) in [(1, 1), (7, 13), (4001, 9973)] {
            let (mut tx, mut rx) = (LinearModulator::new(spec.clone()).unwrap(), LinearDemodulator::new(&spec).unwrap());
            let (mut cut, mut got) = (Vec::new(), Vec::new());
            sent.chunks(n).for_each(|c| tx.process(c, &mut cut));
            cut.chunks(k).for_each(|c| rx.process(c, &mut got));
            assert!(cut == whole && got == points, "blocks of {n} and {k}");
        }
    }

    /// Exact error rates: Proakis and Salehi, Digital Communications, 5th ed., chapter 4.
    #[test]
    fn errors_are_those_of_theory() {
        for (m, db) in [(4u32, 7.0), (16, 14.0), (64, 20.0), (256, 26.0)] {
            let c = Constellation::qam(m).unwrap();
            let sent = labels(120_000, m, 3);
            let spec = Linear::new(c.clone(), RRC, 4);
            let got: Vec<u32> = link(&spec, &sent, Some(db), true).iter().map(|&z| c.nearest(z)).collect();
            let (es, side) = (10f64.powf(db / 10.0), f64::from(m).sqrt());
            let one_axis = 2.0 * (1.0 - 1.0 / side) * q((3.0 * es / (f64::from(m) - 1.0)).sqrt());
            within(Errors::between(&got, &sent), 1.0 - (1.0 - one_axis).powi(2), &format!("{m}-QAM"));
        }
        // BPSK, and OQPSK, whose bits are as good as those of BPSK at the same energy a bit
        let sent = labels(200_000, 2, 4);
        let bpsk = Linear { turn: FRAC_PI_2, ..Linear::new(Constellation::psk(2, 0.0).unwrap(), RRC, 4) };
        let got: Vec<u32> = link(&bpsk, &sent, Some(5.0), true).iter().map(|&z| bpsk.constellation.nearest(z)).collect();
        let theory = q((2.0 * 10f64.powf(0.5)).sqrt());
        within(Errors::between(&got, &sent), theory, "pi/2-BPSK");
        let sent = labels(120_000, 4, 4);
        let oqpsk = Linear { offset: true, ..Linear::new(Constellation::qam(4).unwrap(), Pulse::HalfSine, 8) };
        let got: Vec<u32> = link(&oqpsk, &sent, Some(5.0 + 10.0 * 2f64.log10()), true).iter().map(|&z| oqpsk.constellation.nearest(z)).collect();
        within(Errors::between(&unpack(&got, 2), &unpack(&sent, 2)), theory, "OQPSK");
    }

    #[test]
    fn differential_phase_needs_no_carrier_phase_and_errs_as_theory_says() {
        let turned = |v: &[C32], a: f32| -> Vec<C32> { v.iter().map(|&z| z * C32::new(a.cos(), a.sin())).collect() };
        for (m, extra) in [(2, 0.0), (4, 0.0), (4, FRAC_PI_4), (8, 0.0), (8, PI / 8.0), (16, 0.0)] {
            let data = labels(4000, m, 8);
            let mut tx = DifferentialPhase::new(m, extra);
            let sent: Vec<u32> = data.iter().map(|&d| tx.encode(d)).collect();
            let spec = Linear { turn: extra, ..Linear::new(Constellation::psk(m, 0.0).unwrap(), RRC, 4) };
            let points = link(&spec, &sent, None, false);
            for a in [0.0, 1.0, -2.5] {
                let mut rx = DifferentialPhase::new(m, extra);
                let got: Vec<u32> = turned(&points, a).iter().map(|&z| rx.decide(z)).collect();
                assert_eq!(got[1..], data[1..], "{m} phases, extra {extra}, turned {a}");
            }
        }
        // DBPSK: half of e^(-Eb/N0)
        let data = labels(200_000, 2, 6);
        let mut code = DifferentialPhase::new(2, 0.0);
        let sent: Vec<u32> = data.iter().map(|&d| code.encode(d)).collect();
        let spec = Linear::new(Constellation::psk(2, 0.0).unwrap(), RRC, 4);
        let mut rx = DifferentialPhase::new(2, 0.0);
        let got: Vec<u32> = turned(&link(&spec, &sent, Some(6.0), false), 0.9).iter().map(|&z| rx.decide(z)).collect();
        within(Errors::between(&got[1..], &data[1..]), 0.5 * (-(10f64.powf(0.6))).exp(), "DBPSK");
    }

    /// Minimum shift keying is this offset keying: a constant envelope, and a phase that turns by a
    /// quarter in each half symbol.
    #[test]
    fn oqpsk_with_half_sines_is_minimum_shift_keying() {
        let sps = 16;
        let spec = Linear { offset: true, ..Linear::new(Constellation::qam(4).unwrap(), Pulse::HalfSine, sps) };
        let mut iq = Vec::new();
        LinearModulator::new(spec).unwrap().process(&labels(500, 4, 2), &mut iq);
        let body = &iq[sps as usize..];
        for v in body {
            assert!((v.norm_sqr() - 1.0).abs() < 1e-3, "{}", v.norm_sqr());
        }
        // the phase may turn back only between two half symbols; there the step across is 0
        for (i, w) in body.windows(2).enumerate() {
            let step = f64::from((w[1] * w[0].conj()).arg()).abs();
            let corner = (i + 1) % (sps as usize / 2) == 0;
            let on = (step - PI / f64::from(sps)).abs() < 1e-3;
            assert!(on || (corner && step < 1e-3), "{i}: {step}");
        }
    }

    #[test]
    fn noise_is_the_error_vector() {
        let spec = Linear::new(Constellation::qam(64).unwrap(), RRC, 4);
        let sent = labels(50_000, 64, 1);
        let ideal: Vec<C32> = sent.iter().map(|&l| spec.constellation.point(l)).collect();
        let e = evm(&link(&spec, &sent, Some(20.0), true), &ideal);
        assert!((e - 0.1).abs() < 0.002, "{e}");
    }

    #[test]
    fn refusals() {
        let ok = Linear::new(Constellation::qam(4).unwrap(), Pulse::Rect, 5);
        let why = |s: Linear| (LinearModulator::new(s.clone()).err(), LinearDemodulator::new(&s).err());
        let both = |e| (Some(e), Some(e));
        assert_eq!(why(ok.clone()), (None, None));
        assert_eq!(why(Linear { sps: 1, ..ok.clone() }), both(LinearError::Pulse));
        assert_eq!(why(Linear { offset: true, ..ok.clone() }), both(LinearError::OddOffset));
        assert_eq!(why(Linear { turn: f64::NAN, ..ok }), both(LinearError::Turn));
    }
}
