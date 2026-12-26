//! Continuous-phase modulation: the frequency carries the symbols and the envelope stays constant.
//! M-FSK, CPFSK, MSK, GFSK and GMSK are its parameters: the levels, the index and the pulse.

use core::f64::consts::TAU;

use super::super::C32;
use super::bits::{gray, ungray};
use super::pulse::raised_cosine;

/// How the frequency moves over a symbol.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum FrequencyPulse {
    /// One frequency for the whole symbol: FSK of continuous phase, and MSK at the index 1/2.
    Rect,
    /// That through a Gaussian filter of bandwidth-time product `bt`, cut to `span` symbols (1 to 5):
    /// GFSK, and GMSK at the index 1/2.
    Gaussian { bt: f64, span: u32 },
    /// A raised cosine of roll-off `roll` (0 to 1) cut to `span` symbols (even, 2 to 16): the
    /// frequency stands on its level in the middle of every symbol, as the 4-level FSK of land mobile
    /// radio does after the receiver's filter.
    RaisedCosine { roll: f64, span: u32 },
}

/// A continuous-phase modulation of index `p / q`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cpm {
    /// The frequencies, a power of two from 2 to 64. Labels are Gray coded from the lowest up.
    pub m: u32,
    /// The index `h = p / q`: neighbouring tones lie `h` symbol rates apart.
    pub p: u32,
    pub q: u32,
    pub pulse: FrequencyPulse,
    /// Samples a symbol.
    pub sps: u32,
}

/// Why a modulation or its receiver is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CpmError {
    Order,
    /// `p` or `q` is zero, or over 64.
    Index,
    Pulse,
    /// Fewer samples a symbol than the band of the tones asks for, or more than 256.
    Rate,
    /// More than 4096 states for the sequence detector.
    States,
    /// The bank of tones needs whole-numbered `h` and a rectangular pulse.
    NotOrthogonal,
}

impl Cpm {
    /// Minimum shift keying.
    pub fn msk(sps: u32) -> Self {
        Self { m: 2, p: 1, q: 2, pulse: FrequencyPulse::Rect, sps }
    }

    /// Gaussian minimum shift keying: `bt` is 0.3 for GSM.
    pub fn gmsk(bt: f64, sps: u32) -> Self {
        Self { pulse: FrequencyPulse::Gaussian { bt, span: 4 }, ..Self::msk(sps) }
    }

    fn span(&self) -> usize {
        match self.pulse {
            FrequencyPulse::Rect => 1,
            FrequencyPulse::Gaussian { span, .. } | FrequencyPulse::RaisedCosine { span, .. } => span as usize,
        }
    }

    fn check(&self) -> Result<(), CpmError> {
        if !self.m.is_power_of_two() || !(2..=64).contains(&self.m) {
            return Err(CpmError::Order);
        }
        if !(1..=64).contains(&self.p) || !(1..=64).contains(&self.q) {
            return Err(CpmError::Index);
        }
        let shaped = match self.pulse {
            FrequencyPulse::Rect => true,
            FrequencyPulse::Gaussian { bt, span } => (0.1..=10.0).contains(&bt) && (1..=5).contains(&span),
            FrequencyPulse::RaisedCosine { roll, span } => (0.0..=1.0).contains(&roll) && span % 2 == 0 && (2..=16).contains(&span),
        };
        if !shaped {
            return Err(CpmError::Pulse);
        }
        // the outermost tones and a symbol rate beside each must fit
        let band = f64::from(self.m - 1) * f64::from(self.p) / f64::from(self.q) + 2.0;
        if !(2..=256).contains(&self.sps) || f64::from(self.sps) < band {
            return Err(CpmError::Rate);
        }
        Ok(())
    }

    /// The phase one symbol of level 1 has given by each sample, in turns over `h`: from 0 to 1/2
    /// over `span` symbols. A sample stands in the middle of its interval.
    fn response(&self) -> Vec<f64> {
        let (n, sps) = (self.span() * self.sps as usize, f64::from(self.sps));
        let fine = 16;
        let rate = |t: f64| match self.pulse {
            FrequencyPulse::Rect => 1.0,
            FrequencyPulse::Gaussian { bt, .. } => {
                // a rectangle through the Gaussian: a difference of two normal distributions
                let k = TAU * bt / 2f64.ln().sqrt();
                normal(k * (t + 0.5)) - normal(k * (t - 0.5))
            }
            FrequencyPulse::RaisedCosine { roll, .. } => raised_cosine(t, roll),
        };
        let mut sum = 0.0;
        let mut at = Vec::with_capacity(n);
        for i in 0..n * fine {
            let t = (i as f64 + 0.5) / fine as f64 / sps - self.span() as f64 / 2.0;
            if i % fine == fine / 2 {
                at.push(sum);
            }
            sum += rate(t);
        }
        at.iter().map(|v| v / sum / 2.0).collect()
    }

    fn level(&self, label: u32) -> i64 {
        2 * i64::from(ungray(label & (self.m - 1))) - i64::from(self.m - 1)
    }
}

/// The normal distribution, by the error function's approximation 7.1.26 of Abramowitz and Stegun
/// (within 1.5e-7).
fn normal(x: f64) -> f64 {
    let z = x.abs() / 2f64.sqrt();
    let t = 1.0 / (1.0 + 0.327_591_1 * z);
    let poly = [1.061_405_429, -1.453_152_027, 1.421_413_741, -0.284_496_736, 0.254_829_592]
        .iter().fold(0.0, |a, c| (a + c) * t);
    let tail = poly * (-z * z).exp() / 2.0;
    if x < 0.0 { tail } else { 1.0 - tail }
}

/// Symbols in, a signal of constant envelope 1 out.
#[derive(Clone, Debug)]
pub struct CpmModulator {
    spec: Cpm,
    response: Vec<f64>,
    /// The levels still turning, the newest last.
    levels: Vec<i64>,
    /// What the finished ones left, in units of 1 / (2 q) turns: whole, so it never drifts.
    settled: i64,
}

impl CpmModulator {
    pub fn new(spec: Cpm) -> Result<Self, CpmError> {
        spec.check()?;
        Ok(Self { response: spec.response(), levels: vec![0; spec.span()], settled: 0, spec })
    }

    /// Append `sps` samples for each label. A symbol of a pulse longer than one symbol is whole only
    /// `span - 1` symbols later.
    pub fn process(&mut self, labels: &[u32], out: &mut Vec<C32>) {
        let (sps, h) = (self.spec.sps as usize, f64::from(self.spec.p) / f64::from(self.spec.q));
        let circle = 2 * i64::from(self.spec.q);
        for &l in labels {
            self.settled = (self.settled + self.levels.remove(0) * i64::from(self.spec.p)).rem_euclid(circle);
            self.levels.push(self.spec.level(l));
            for i in 0..sps {
                let moving: f64 = self.levels.iter().rev().enumerate()
                    .map(|(age, &v)| v as f64 * self.response[age * sps + i]).sum();
                let (s, c) = (TAU * (self.settled as f64 / circle as f64 + h * moving)).sin_cos();
                out.push(C32::new(c as f32, s as f32));
            }
        }
    }
}

/// The most states of a [`CpmSequence`].
pub const MAX_STATES: usize = 4096;

/// The most likely sequence, by the Viterbi algorithm over the phase and the symbols still turning.
/// It needs the carrier's phase and the symbol instants, and answers [`Self::latency`] symbols late.
#[derive(Clone, Debug)]
pub struct CpmSequence {
    m: usize,
    p: i64,
    /// Phases (2 q), and how many tails of `span - 1` symbols.
    phases: usize,
    tails: usize,
    sps: usize,
    /// For each run of `span` symbols, the conjugate wave of one symbol.
    waves: Vec<C32>,
    turns: Vec<C32>,
    /// For each tail and new symbol: the wave's index is tail * m + symbol.
    score: Vec<f32>,
    next: Vec<f32>,
    /// The state before and the symbol taken, a row a symbol, as a ring.
    back: Vec<u32>,
    rows: usize,
    row: usize,
    seen: usize,
    buf: Vec<C32>,
    corr: Vec<C32>,
}

/// How far back the sequence detector looks before it answers, in symbols.
const DEPTH: usize = 32;

impl CpmSequence {
    pub fn new(spec: Cpm) -> Result<Self, CpmError> {
        spec.check()?;
        let (m, span, sps) = (spec.m as usize, spec.span(), spec.sps as usize);
        let (phases, tails) = (2 * spec.q as usize, m.saturating_pow(span as u32 - 1));
        if phases.saturating_mul(tails) > MAX_STATES {
            return Err(CpmError::States);
        }
        let (response, h) = (spec.response(), f64::from(spec.p) / f64::from(spec.q));
        let mut waves = Vec::with_capacity(tails * m * sps);
        for run in 0..tails * m {
            for i in 0..sps {
                let (mut moving, mut rest) = (0.0, run);
                for age in 0..span {
                    let level = 2 * (rest % m) as i64 - (m as i64 - 1);
                    moving += level as f64 * response[age * sps + i];
                    rest /= m;
                }
                let (s, c) = (TAU * h * moving).sin_cos();
                waves.push(C32::new(c as f32, -s as f32));
            }
        }
        let turns = (0..phases).map(|k| {
            let (s, c) = (TAU * k as f64 / phases as f64).sin_cos();
            C32::new(c as f32, -s as f32)
        }).collect();
        let states = phases * tails;
        let mut score = vec![f32::NEG_INFINITY; states];
        // the modulator starts at phase 0 with nothing turning: any tail stands for that
        score[..tails].fill(0.0);
        if span > 1 {
            score.fill(0.0);
        }
        Ok(Self {
            m, p: i64::from(spec.p), phases, tails, sps, waves, turns, score,
            next: vec![0.0; states], back: vec![0; states * DEPTH], rows: DEPTH, row: 0, seen: 0,
            buf: Vec::new(), corr: vec![C32::default(); tails * m],
        })
    }

    /// Symbols between a label going in and coming out.
    pub fn latency(&self) -> usize {
        self.rows - 1
    }

    /// Append the labels decided. The last [`Self::latency`] need as many more symbols of signal.
    pub fn process(&mut self, samples: &[C32], out: &mut Vec<u32>) {
        let mut rest = samples;
        while self.buf.len() + rest.len() >= self.sps {
            let (now, later) = rest.split_at(self.sps - self.buf.len());
            self.buf.extend_from_slice(now);
            rest = later;
            self.step();
            self.buf.clear();
            if self.seen >= self.rows {
                out.push(self.trace());
            }
        }
        self.buf.extend_from_slice(rest);
    }

    /// One symbol: every state's best way in.
    fn step(&mut self) {
        for (c, w) in self.corr.iter_mut().zip(self.waves.chunks_exact(self.sps)) {
            *c = C32::default();
            for (&a, &b) in self.buf.iter().zip(w) {
                *c += a * b;
            }
        }
        self.next.fill(f32::NEG_INFINITY);
        let row = &mut self.back[self.row * self.score.len()..][..self.score.len()];
        let oldest = self.tails / self.m;
        for phase in 0..self.phases {
            for tail in 0..self.tails {
                let from = phase * self.tails + tail;
                for new in 0..self.m {
                    let run = tail * self.m + new;
                    // the symbol that stops turning: the oldest of the run
                    let done = if self.tails == 1 { new } else { tail / oldest };
                    let level = 2 * done as i64 - (self.m as i64 - 1);
                    let phase = (phase as i64 + level * self.p).rem_euclid(self.phases as i64) as usize;
                    let to = phase * self.tails + run % self.tails;
                    let t = self.turns[from / self.tails];
                    let c = self.corr[run];
                    let s = self.score[from] + c.re * t.re - c.im * t.im;
                    if s > self.next[to] {
                        self.next[to] = s;
                        row[to] = (from * self.m + new) as u32;
                    }
                }
            }
        }
        let best = self.next.iter().copied().fold(f32::NEG_INFINITY, f32::max);
        for (s, n) in self.score.iter_mut().zip(&self.next) {
            *s = n - best;
        }
        self.row = (self.row + 1) % self.rows;
        self.seen += 1;
    }

    /// The oldest symbol on the best way.
    fn trace(&self) -> u32 {
        let mut state = self.score.iter().position(|&s| s == 0.0).unwrap_or(0);
        let mut symbol = 0;
        for k in 1..=self.rows {
            let row = (self.row + self.rows - k) % self.rows;
            let b = self.back[row * self.score.len() + state] as usize;
            (state, symbol) = (b / self.m, b % self.m);
        }
        gray(symbol as u32)
    }
}

/// The strongest of `m` tones in each symbol. It needs no carrier phase, only the symbol instants,
/// and tones a whole number of symbol rates apart.
#[derive(Clone, Debug)]
pub struct ToneBank {
    sps: usize,
    tones: Vec<C32>,
    buf: Vec<C32>,
}

impl ToneBank {
    pub fn new(spec: Cpm) -> Result<Self, CpmError> {
        spec.check()?;
        if spec.p % spec.q != 0 || spec.pulse != FrequencyPulse::Rect {
            return Err(CpmError::NotOrthogonal);
        }
        let h = f64::from(spec.p / spec.q);
        let tones = (0..spec.m).flat_map(|k| {
            let f = h * (f64::from(k) - f64::from(spec.m - 1) / 2.0) / f64::from(spec.sps);
            (0..spec.sps).map(move |i| {
                let (s, c) = (TAU * f * f64::from(i)).sin_cos();
                C32::new(c as f32, -s as f32)
            })
        }).collect();
        Ok(Self { sps: spec.sps as usize, tones, buf: Vec::new() })
    }

    /// Append a label for each whole symbol.
    pub fn process(&mut self, samples: &[C32], out: &mut Vec<u32>) {
        let mut rest = samples;
        while self.buf.len() + rest.len() >= self.sps {
            let (now, later) = rest.split_at(self.sps - self.buf.len());
            self.buf.extend_from_slice(now);
            rest = later;
            let mut best = (f32::NEG_INFINITY, 0);
            for (k, tone) in self.tones.chunks_exact(self.sps).enumerate() {
                let mut sum = C32::default();
                for (&a, &b) in self.buf.iter().zip(tone) {
                    sum += a * b;
                }
                if sum.norm_sqr() > best.0 {
                    best = (sum.norm_sqr(), k as u32);
                }
            }
            out.push(gray(best.1));
            self.buf.clear();
        }
        self.buf.extend_from_slice(rest);
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::synth::add_noise;
    use super::super::metrics::Errors;
    use super::*;

    fn labels(n: usize, m: u32) -> Vec<u32> {
        let mut s = 7u64;
        (0..n).map(|_| {
            s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (s >> 40) as u32 % m
        }).collect()
    }

    fn sent(spec: Cpm, labels: &[u32]) -> Vec<C32> {
        let mut iq = Vec::new();
        CpmModulator::new(spec).unwrap().process(labels, &mut iq);
        iq
    }

    fn sequence(spec: Cpm, data: &[u32], es_n0: Option<f64>) -> Vec<u32> {
        let mut rx = CpmSequence::new(spec).unwrap();
        let mut all = data.to_vec();
        all.resize(data.len() + rx.latency(), 0);
        let mut iq = sent(spec, &all);
        if let Some(db) = es_n0 {
            add_noise(&mut iq, 10.0 * f64::from(spec.sps).log10() - db, 5);
        }
        let mut got = Vec::new();
        rx.process(&iq, &mut got);
        assert_eq!(got.len(), data.len());
        got
    }

    const GFSK: Cpm = Cpm { m: 2, p: 1, q: 2, pulse: FrequencyPulse::Gaussian { bt: 0.5, span: 3 }, sps: 8 };

    #[test]
    fn the_envelope_is_constant_and_the_phase_continuous() {
        for spec in [Cpm::msk(8), Cpm::gmsk(0.3, 8), GFSK, Cpm { m: 4, p: 1, q: 1, ..Cpm::msk(16) }] {
            let iq = sent(spec, &labels(2000, spec.m));
            let most = core::f64::consts::PI * f64::from(spec.m - 1) * f64::from(spec.p) / f64::from(spec.q) / f64::from(spec.sps);
            for w in iq.windows(2) {
                assert!((w[0].norm_sqr() - 1.0).abs() < 1e-5);
                assert!(f64::from((w[1] * w[0].conj()).arg()).abs() < most + 1e-4, "{spec:?}");
            }
        }
    }

    #[test]
    fn msk_turns_a_quarter_a_symbol_and_the_response_ends_at_a_half() {
        let iq = sent(Cpm::msk(8), &[1, 1, 0, 1]);
        let turn = |a: usize, b: usize| f64::from((iq[b] * iq[a].conj()).arg()) / TAU;
        // the second turn holds half a sample of the symbol that turns back
        assert!((turn(0, 8) - 0.25).abs() < 1e-6 && (turn(8, 16) - 0.25 * 7.0 / 8.0).abs() < 1e-6);
        for spec in [Cpm::msk(8), Cpm::gmsk(0.3, 8), GFSK] {
            let r = spec.response();
            assert_eq!(r.len(), spec.span() * 8);
            assert!(r.windows(2).all(|w| w[1] >= w[0]) && r[0] >= 0.0 && r[r.len() - 1] < 0.5);
            // it is symmetric about its middle
            assert!(r.iter().zip(r.iter().rev()).all(|(a, b)| (a + b - 0.5).abs() < 1e-6), "{spec:?}");
        }
        // tables of the normal distribution
        assert!((normal(1.0) - 0.841_344_7).abs() < 2e-7 && (normal(-2.0) - 0.022_750_1).abs() < 2e-7);
    }

    #[test]
    fn a_raised_cosine_stands_on_its_level_in_the_middle_of_every_symbol() {
        let spec = Cpm { m: 4, p: 1, q: 2, pulse: FrequencyPulse::RaisedCosine { roll: 0.2, span: 16 }, sps: 32 };
        let data = labels(400, 4);
        let iq = sent(spec, &data);
        assert!(iq.iter().all(|z| (z.norm_sqr() - 1.0).abs() < 1e-5));
        // a symbol is in its middle span / 2 symbols after it began to turn
        for (k, &l) in data[..380].iter().enumerate() {
            let at = (k + 8) * 32;
            let turns = f64::from((iq[at] * iq[at - 1].conj()).arg()) / TAU * 32.0;
            let level = f64::from(2 * ungray(l) as i32 - 3) * 0.25;
            assert!((turns - level).abs() < 0.02, "{k}: {turns} for {level}");
        }
        assert_eq!(CpmSequence::new(spec).err(), Some(CpmError::States), "4 ^ 15 tails");
        let most = Cpm { m: 64, sps: 64, p: 1, q: 2, pulse: FrequencyPulse::RaisedCosine { roll: 0.2, span: 16 } };
        assert_eq!(CpmSequence::new(most).err(), Some(CpmError::States), "more tails than a number holds");
        // and the sequence detector reads one it has the states for
        let short = Cpm { m: 2, pulse: FrequencyPulse::RaisedCosine { roll: 0.5, span: 6 }, sps: 8, ..spec };
        let bits = labels(1500, 2);
        assert_eq!(sequence(short, &bits, None), bits);
    }

    #[test]
    fn the_sequence_comes_back() {
        for spec in [
            Cpm::msk(4), Cpm::gmsk(0.3, 8), Cpm::gmsk(0.5, 4), GFSK,
            Cpm { p: 7, q: 10, ..Cpm::msk(8) },
            Cpm { m: 4, p: 1, q: 4, ..Cpm::msk(8) },
            Cpm { m: 4, p: 1, q: 3, pulse: FrequencyPulse::Gaussian { bt: 0.5, span: 2 }, sps: 8 },
            Cpm { m: 8, p: 1, q: 1, ..Cpm::msk(16) },
        ] {
            let data = labels(1500, spec.m);
            let got = sequence(spec, &data, None);
            assert_eq!(got, data, "{spec:?}");
        }
    }

    #[test]
    fn blocks_do_not_matter() {
        let spec = GFSK;
        let data = labels(800, 2);
        let whole = sent(spec, &data);
        let mut tx = CpmModulator::new(spec).unwrap();
        let mut cut = Vec::new();
        data.chunks(7).for_each(|c| tx.process(c, &mut cut));
        assert!(cut == whole);
        let bank = Cpm { m: 4, p: 1, q: 1, ..Cpm::msk(8) };
        let tones = sent(bank, &labels(800, 4));
        let read = |k: usize| {
            let (mut a, mut b) = (Vec::new(), Vec::new());
            let (mut v, mut t) = (CpmSequence::new(spec).unwrap(), ToneBank::new(bank).unwrap());
            whole.chunks(k).for_each(|c| v.process(c, &mut a));
            tones.chunks(k).for_each(|c| t.process(c, &mut b));
            (a, b)
        };
        assert_eq!(read(1), read(100_000));
        assert_eq!(read(13), read(100_000));
    }

    /// Orthogonal tones without phase: Proakis and Salehi, 5th ed., equation 4.5-44.
    #[test]
    fn the_bank_of_tones_errs_as_theory_says() {
        for (m, db, n) in [(2u32, 9.0, 100_000), (4, 9.0, 60_000), (8, 9.0, 60_000), (16, 9.0, 30_000), (32, 9.0, 15_000), (64, 9.0, 8_000)] {
            let spec = Cpm { m, p: 1, q: 1, pulse: FrequencyPulse::Rect, sps: 2 * m };
            let data = labels(n, m);
            let mut iq = sent(spec, &data);
            add_noise(&mut iq, 10.0 * f64::from(spec.sps).log10() - db, 21);
            let turned: Vec<C32> = iq.iter().map(|&z| z * C32::new(0.6, 0.8)).collect();
            let mut got = Vec::new();
            ToneBank::new(spec).unwrap().process(&turned, &mut got);
            let es = 10f64.powf(db / 10.0);
            let (mut theory, mut choose) = (0.0, 1.0);
            for k in 1..m {
                let k = f64::from(k);
                choose *= (f64::from(m) - k) / k;
                theory -= choose * (-1f64).powi(k as i32) / (k + 1.0) * (-es * k / (k + 1.0)).exp();
            }
            let e = Errors::between(&got, &data);
            let (lo, hi) = e.interval(4.0);
            assert!(e.wrong >= 40 && lo <= theory && theory <= hi, "{m}: {} against {theory}, {e:?}", e.rate());
        }
    }

    /// MSK by its most likely sequence: two bits err together at the distance of BPSK, so the rate is
    /// 2 Q(sqrt(2 Eb/N0)) to first order (Anderson, Aulin and Sundberg, Digital Phase Modulation).
    #[test]
    fn the_sequence_detector_is_as_good_as_its_distance() {
        let rate = |spec, db| {
            let data = labels(150_000, 2);
            Errors::between(&sequence(spec, &data, Some(db)), &data)
        };
        let msk = rate(Cpm::msk(4), 6.0);
        let q = 0.002_388; // Q(sqrt(2 * 10^0.6)), from tables of the normal distribution
        let (lo, hi) = msk.interval(4.0);
        assert!(lo < 2.0 * q * 1.05 && hi > 2.0 * q * 0.95, "{} against {}", msk.rate(), 2.0 * q);
        // GMSK of BT 0.3 gives up a fraction of a decibel to its narrower band, not more than one
        let gmsk = rate(Cpm::gmsk(0.3, 4), 7.0);
        assert!(gmsk.interval(4.0).0 < 2.0 * q, "{gmsk:?}");
    }

    #[test]
    fn refusals() {
        let msk = Cpm::msk(8);
        let gauss = |bt, span| Cpm { pulse: FrequencyPulse::Gaussian { bt, span }, ..msk };
        let cosine = |roll, span| Cpm { pulse: FrequencyPulse::RaisedCosine { roll, span }, ..msk };
        for (spec, why) in [
            (Cpm { m: 3, ..msk }, CpmError::Order), (Cpm { m: 128, ..msk }, CpmError::Order),
            (Cpm { p: 0, ..msk }, CpmError::Index), (Cpm { q: 65, ..msk }, CpmError::Index),
            (gauss(f64::NAN, 3), CpmError::Pulse), (gauss(0.3, 6), CpmError::Pulse),
            (cosine(1.1, 8), CpmError::Pulse), (cosine(0.2, 7), CpmError::Pulse), (cosine(0.2, 18), CpmError::Pulse),
            (Cpm { sps: 1, ..msk }, CpmError::Rate), (Cpm { m: 16, q: 1, ..msk }, CpmError::Rate),
        ] {
            assert_eq!(CpmModulator::new(spec).err(), Some(why));
            assert_eq!(CpmSequence::new(spec).err(), Some(why));
            assert_eq!(ToneBank::new(spec).err(), Some(why));
        }
        assert_eq!(ToneBank::new(msk).err(), Some(CpmError::NotOrthogonal));
        assert_eq!(ToneBank::new(Cpm { q: 1, ..gauss(0.5, 2) }).err(), Some(CpmError::NotOrthogonal));
        let many = Cpm { m: 16, p: 1, q: 4, pulse: FrequencyPulse::Gaussian { bt: 0.5, span: 4 }, sps: 16 };
        assert_eq!(CpmSequence::new(many).err(), Some(CpmError::States));
    }
}
