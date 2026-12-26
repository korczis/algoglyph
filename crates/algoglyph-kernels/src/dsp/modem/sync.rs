//! Finding what [`super::linear::LinearDemodulator`] must be told: the level, the symbol instants
//! and the carrier. What a constellation's symmetry leaves open, a known word settles.

use core::f64::consts::TAU;

use super::super::{decim::Decimator, C32};
use super::linear::{Linear, LinearError};
use super::map::Constellation;

/// How fast the loops follow, as shares of the symbol rate. Wider ones lock sooner and let more
/// noise through.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Loops {
    pub timing: f64,
    pub carrier: f64,
}

impl Default for Loops {
    fn default() -> Self {
        Self { timing: 0.005, carrier: 0.01 }
    }
}

/// The two gains of a second-order loop of noise bandwidth `width` (a share of its update rate),
/// damped by 1/sqrt 2, for a detector of slope 1. Gardner, Phaselock Techniques, 3rd ed.
fn gains(width: f64) -> (f64, f64) {
    let z = core::f64::consts::FRAC_1_SQRT_2;
    let t = width / (z + 1.0 / (4.0 * z));
    let d = 1.0 + 2.0 * z * t + t * t;
    (4.0 * z * t / d, 4.0 * t * t / d)
}

/// A receiver of a linear modulation from IQ at about `sps` samples a symbol: matched filter, level,
/// Gardner's timing detector (1986) and a phase loop driven by the decisions.
#[derive(Clone, Debug)]
pub struct LinearReceiver {
    table: Constellation,
    filter: Decimator<C32>,
    /// Filtered samples not yet passed.
    buf: Vec<C32>,
    /// The next instant to look at: a sample of `buf` and the share of the way to the one after it.
    /// Apart, so that what is rounded does not depend on how the stream was cut.
    at: usize,
    share: f64,
    /// Samples to the next instant: half a symbol as the loop has it.
    half: f64,
    nominal: f64,
    /// Whether the next instant is a symbol, and the last symbol and the middle after it.
    on_symbol: bool,
    last: C32,
    middle: C32,
    timing: (f64, f64),
    power: f64,
    carrier: (f64, f64),
    phase: f64,
    /// Turns a symbol.
    step: f64,
    turn: f64,
    error: f64,
    /// Under this mean square error the points are called held.
    held: f64,
}

/// The mean square distance to the nearest point of a table whose carrier turns freely, without noise.
fn unheld(table: &Constellation) -> f64 {
    const TURNS: usize = 64;
    let points = table.points();
    // enough of a large table, spread over it
    let some = points.iter().step_by(points.len().div_ceil(256));
    let (mut sum, mut n) = (0.0, 0.0);
    for &p in some {
        for k in 0..TURNS {
            let (s, c) = (TAU * (k as f64 + 0.5) / TURNS as f64).sin_cos();
            let z = p * C32::new(c as f32, s as f32);
            sum += f64::from((z - table.point(table.nearest(z))).norm_sqr());
            n += 1.0;
        }
    }
    sum / n
}

/// How far the symbol rate may lie from the nominal, as a share.
const MOST_DRIFT: f64 = 0.01;

impl LinearReceiver {
    /// Needs a round constellation of mean 0 (not on-off keying), 4 samples a symbol or more, and no
    /// offset: those are read by other means.
    pub fn new(spec: &Linear, loops: Loops) -> Result<Self, SyncError> {
        // the modulator's own check, for one place that says what a modulation is
        super::linear::LinearDemodulator::new(spec).map_err(SyncError::Linear)?;
        let mean = spec.constellation.points().iter().fold(C32::default(), |a, &p| a + p);
        if spec.offset || spec.sps < 4 || mean.norm_sqr() > 1e-3 {
            return Err(SyncError::NotFollowed);
        }
        let fits = |w: f64| w > 0.0 && w <= 0.1;
        if !fits(loops.timing) || !fits(loops.carrier) {
            return Err(SyncError::Loops);
        }
        let sps = f64::from(spec.sps);
        let taps: Vec<f32> = spec.pulse.taps(spec.sps).iter().map(|v| (v / sps) as f32).collect();
        Ok(Self {
            table: spec.constellation.clone(),
            filter: Decimator::new(&taps, 1),
            buf: Vec::new(),
            at: 1,
            share: 0.0,
            half: sps / 2.0,
            nominal: sps / 2.0,
            on_symbol: true,
            last: C32::default(),
            middle: C32::default(),
            timing: gains(loops.timing),
            power: 0.0,
            carrier: gains(loops.carrier),
            phase: 0.0,
            step: 0.0,
            turn: spec.turn / TAU,
            error: 1.0,
            // half of what a freely turning table shows, and for a dense one a third of what a point
            // anywhere between its neighbours has
            held: (0.5 * unheld(&spec.constellation)).min(0.35 / (spec.constellation.points().len() as f64 - 1.0).max(2.0)),
        })
    }

    /// The carrier's offset as the loop has it, in turns a symbol: times the symbol rate, Hz.
    pub fn offset(&self) -> f64 {
        self.step
    }

    /// The symbol's length as the loop has it, in samples.
    pub fn symbol_length(&self) -> f64 {
        2.0 * self.half
    }

    /// The error vector's magnitude over the last hundred symbols or so.
    pub fn evm(&self) -> f64 {
        self.error.sqrt()
    }

    /// Whether the points lie by the table much closer than chance would put them. It rather says no:
    /// in noise that makes a symbol in a hundred wrong, a receiver that holds may be told it does not.
    /// Nor is it a proof: a wrong turn by the table's own symmetry looks the same. A known word in the
    /// message settles both.
    pub fn locked(&self) -> bool {
        self.error < self.held
    }

    /// Append a point for each symbol, at the level and turn of the table.
    pub fn process(&mut self, samples: &[C32], out: &mut Vec<C32>) {
        self.filter.process(samples, &mut self.buf);
        while self.at + 2 < self.buf.len() {
            let v = cubic(&self.buf[self.at - 1..self.at + 3], self.share as f32);
            if self.on_symbol {
                self.symbol(v, out);
            } else {
                self.middle = v;
            }
            self.on_symbol = !self.on_symbol;
            self.advance(self.half);
        }
        let gone = (self.at - 1).min(self.buf.len());
        self.buf.drain(..gone);
        self.at -= gone;
    }

    /// Move the next instant by some samples; a step back never outweighs the half symbol after it.
    fn advance(&mut self, by: f64) {
        let to = self.share + by;
        self.at = self.at.saturating_add_signed(to.floor() as isize);
        self.share = to - to.floor();
    }

    fn symbol(&mut self, v: C32, out: &mut Vec<C32>) {
        let now = f64::from(v.norm_sqr());
        // sooner at first, so a loud or a faint start is taken at once
        let weight = if self.power == 0.0 { 1.0 } else { 0.01 };
        self.power += weight * (now - self.power);
        if !self.power.is_finite() || self.power <= 0.0 {
            self.power = 0.0;
            return;
        }
        // timing: positive when the instants come late
        let e = f64::from((v - self.last).re * self.middle.re + (v - self.last).im * self.middle.im) / self.power;
        self.last = v;
        let e = e.clamp(-1.0, 1.0);
        let most = self.nominal * MOST_DRIFT;
        self.half = (self.half - self.timing.1 * e * self.nominal / 4.0).clamp(self.nominal - most, self.nominal + most);
        self.advance(-self.timing.0 * e * self.nominal / 2.0);
        // carrier
        let k = self.power.sqrt().recip();
        let (s, c) = (TAU * self.phase).sin_cos();
        let z = C32::new((k * c) as f32, (-k * s) as f32) * v;
        let near = self.table.point(self.table.nearest(z));
        let d = z * near.conj();
        let e = f64::from(d.im / near.norm_sqr().max(0.05)).clamp(-1.0, 1.0) / TAU;
        self.step = (self.step + self.carrier.1 * e).clamp(-0.25, 0.25);
        self.phase = (self.phase + self.step + self.turn + self.carrier.0 * e).rem_euclid(1.0);
        self.error += 0.01 * (f64::from((z - near).norm_sqr()) - self.error);
        out.push(z);
    }
}

/// Why a receiver is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SyncError {
    Linear(LinearError),
    /// An offset, on-off keying, or fewer than 4 samples a symbol.
    NotFollowed,
    /// A width that is not above 0 and at most 0.1.
    Loops,
}

/// The third-degree curve through four samples, `t` of the way from the second to the third.
pub(super) fn cubic(x: &[C32], t: f32) -> C32 {
    let w = [
        -t * (t - 1.0) * (t - 2.0) / 6.0,
        (t + 1.0) * (t - 1.0) * (t - 2.0) / 2.0,
        -(t + 1.0) * t * (t - 2.0) / 2.0,
        (t + 1.0) * t * (t - 1.0) / 6.0,
    ];
    x.iter().zip(w).fold(C32::default(), |a, (&v, w)| a + C32::new(v.re * w, v.im * w))
}

/// Where the known `word` of points stands in `points`, and the turn that brings them to it: multiply
/// what was received by it. `None` when no place matches by at least `least` (0 to 1; noise alone
/// seldom reaches 0.8 for a word of 32).
pub fn find_word(points: &[C32], word: &[C32], least: f32) -> Option<(usize, C32)> {
    let own: f32 = word.iter().map(|w| w.norm_sqr()).sum();
    if word.is_empty() || own <= 0.0 {
        return None;
    }
    let mut best = (least, None);
    for (i, part) in points.windows(word.len()).enumerate() {
        let sum = part.iter().zip(word).fold(C32::default(), |a, (&p, &w)| a + w * p.conj());
        let power: f32 = part.iter().map(|p| p.norm_sqr()).sum();
        let match_by = (sum.norm_sqr() / (own * power)).sqrt();
        if match_by > best.0 {
            let k = sum.norm_sqr().sqrt().recip();
            best = (match_by, Some((i, C32::new(sum.re * k, sum.im * k))));
        }
    }
    best.1
}

#[cfg(test)]
mod tests {
    use super::super::linear::LinearModulator;
    use super::super::map::Levels;
    use super::super::metrics::Errors;
    use super::super::pulse::Pulse;
    use super::super::super::synth::add_noise;
    use super::*;

    const RRC: Pulse = Pulse::RootRaisedCosine { roll: 0.35, span: 12 };

    fn labels(n: usize, m: u32) -> Vec<u32> {
        let mut s = 99u64;
        (0..n).map(|_| {
            s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            (s >> 40) as u32 % m
        }).collect()
    }

    /// A signal as a radio gets it: `offset` turns a symbol off, turned, `late` samples late (by a
    /// cubic), its clock off by `ppm`, at `level` and with noise.
    fn received(spec: &Linear, sent: &[u32], offset: f64, late: f64, ppm: f64, level: f32, es_n0: f64) -> Vec<C32> {
        // sent at four times the rate and read between those samples
        let fine = Linear { sps: spec.sps * 4, ..spec.clone() };
        let mut x = Vec::new();
        LinearModulator::new(fine).unwrap().process(sent, &mut x);
        let step = 4.0 * (1.0 + ppm * 1e-6);
        let mut y: Vec<C32> = (0..).map(|i| 1.0 + 4.0 * late + step * f64::from(i)).take_while(|t| t + 3.0 < x.len() as f64)
            .map(|t| cubic(&x[t as usize - 1..t as usize + 3], t.fract() as f32)).collect();
        add_noise(&mut y, 10.0 * f64::from(spec.sps).log10() - es_n0, 17);
        for (i, v) in y.iter_mut().enumerate() {
            let (s, c) = (TAU * (0.37 + offset * i as f64 / f64::from(spec.sps))).sin_cos();
            *v = *v * C32::new(level * c as f32, level * s as f32);
        }
        y
    }

    /// The error rate after a word of 64 symbols, sent after 3000 to settle on.
    fn errors(spec: &Linear, x: &[C32], sent: &[u32]) -> Option<(Errors, LinearReceiver)> {
        let mut rx = LinearReceiver::new(spec, Loops::default()).unwrap();
        let mut points = Vec::new();
        rx.process(x, &mut points);
        let word: Vec<C32> = sent[3000..3064].iter().map(|&l| spec.constellation.point(l)).collect();
        let (at, turn) = find_word(&points[2900..], &word, 0.8)?;
        let got: Vec<u32> = points[2900 + at..].iter().map(|&p| spec.constellation.nearest(p * turn)).collect();
        assert!(got.len() > sent.len() / 2);
        Some((Errors::between(&got, &sent[3000..]), rx))
    }

    #[test]
    fn it_finds_carrier_clock_and_level() {
        let tables = [
            (Constellation::psk(2, 0.0), 12.0, 0.01), (Constellation::qam(4), 14.0, 0.01), (Constellation::psk(8, 0.0), 20.0, 0.004),
            (Constellation::qam(16), 22.0, 0.003), (Constellation::qam(64), 30.0, 0.001), (Constellation::ask(4, Levels::Bipolar), 24.0, 0.002),
        ];
        for (table, es_n0, offset) in tables {
            let spec = Linear::new(table.unwrap(), RRC, 8);
            let sent = labels(12_000, 1 << spec.constellation.bits());
            for (late, ppm, level) in [(0.0, 0.0, 1.0), (3.3, 80.0, 0.02), (5.9, -80.0, 30.0)] {
                let x = received(&spec, &sent, offset, late, ppm, level, es_n0);
                let what = format!("{} points, {late} late, {ppm} ppm", 1 << spec.constellation.bits());
                let (e, rx) = errors(&spec, &x, &sent).unwrap_or_else(|| panic!("no word: {what}"));
                assert!(e.rate() < 2e-3, "{what}: {e:?}");
                assert!(rx.locked(), "{what}: {}", rx.evm());
                assert!((rx.offset() - offset).abs() < 1e-3, "{what}: {}", rx.offset());
                assert!((rx.symbol_length() / 8.0 / (1.0 - ppm * 1e-6) - 1.0).abs() < 1e-3, "{what}: {}", rx.symbol_length());
            }
        }
    }

    #[test]
    fn a_turn_a_symbol_is_followed_and_blocks_do_not_matter() {
        let spec = Linear { turn: 3.0 * core::f64::consts::PI / 8.0, ..Linear::new(Constellation::psk(8, 0.0).unwrap(), RRC, 8) };
        let sent = labels(8000, 8);
        let x = received(&spec, &sent, 0.002, 2.2, 20.0, 1.0, 25.0);
        // the turn is known, but not which symbol was first: one of the steps of 1/16 of a turn
        let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
        let mut whole = Vec::new();
        rx.process(&x, &mut whole);
        assert!(rx.locked() && rx.evm() < 0.12, "{}", rx.evm());
        for k in [1, 5, 977] {
            let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
            let mut cut = Vec::new();
            x.chunks(k).for_each(|c| rx.process(c, &mut cut));
            assert!(cut == whole, "blocks of {k}");
        }
    }

    #[test]
    fn it_does_not_claim_a_lock_on_noise_silence_or_nonsense() {
        for table in [Constellation::psk(2, 0.0), Constellation::qam(4), Constellation::psk(8, 0.0), Constellation::qam(16), Constellation::qam(64)] {
            let spec = Linear::new(table.unwrap(), RRC, 8);
            let mut noise = vec![C32::default(); 80_000];
            add_noise(&mut noise, 0.0, 8);
            let (mut held, mut rx, mut out) = (0, LinearReceiver::new(&spec, Loops::default()).unwrap(), Vec::new());
            for c in noise.chunks(800) {
                rx.process(c, &mut out);
                held += u32::from(rx.locked());
            }
            assert_eq!(held, 0, "{} points", 1 << spec.constellation.bits());
            let word: Vec<C32> = labels(64, 1 << spec.constellation.bits()).iter().map(|&l| spec.constellation.point(l)).collect();
            assert_eq!(find_word(&out, &word, 0.8), None);
        }
        let spec = Linear::new(Constellation::qam(4).unwrap(), RRC, 8);
        let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
        let mut out = Vec::new();
        rx.process(&[C32::default(); 4000], &mut out);
        assert!(out.is_empty() && !rx.locked());
        rx.process(&[C32::new(f32::NAN, 1.0); 400], &mut out);
        assert!(!rx.locked());
    }

    #[test]
    fn a_table_that_turns_freely_is_not_called_locked() {
        for table in [Constellation::psk(8, 0.0), Constellation::psk(16, 0.0), Constellation::psk(64, 0.0), Constellation::qam(16)] {
            let table = table.unwrap();
            let m = table.points().len() as u32;
            let spec = Linear::new(table, RRC, 8);
            // so far off that the loop cannot catch it, and no noise to give it away
            let x = received(&spec, &labels(8000, m), 0.11, 1.0, 0.0, 1.0, 80.0);
            let (mut held, mut rx) = (0, LinearReceiver::new(&spec, Loops::default()).unwrap());
            for c in x.chunks(800).skip(10) {
                rx.process(c, &mut Vec::new());
                held += u32::from(rx.locked());
            }
            assert_eq!(held, 0, "{m} points");
        }
    }

    #[test]
    fn an_offset_beyond_the_loop_is_not_called_locked() {
        let spec = Linear::new(Constellation::qam(16).unwrap(), RRC, 8);
        let sent = labels(12_000, 16);
        let x = received(&spec, &sent, 0.09, 1.0, 0.0, 1.0, 30.0);
        let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
        rx.process(&x, &mut Vec::new());
        assert!(!rx.locked(), "{} {}", rx.evm(), rx.offset());
    }

    #[test]
    fn pieces_and_refusals() {
        let line: Vec<C32> = (0..4).map(|i| C32::new(i as f32, (i * i * i) as f32)).collect();
        let v = cubic(&line, 0.5);
        assert!((v.re - 1.5).abs() < 1e-6 && (v.im - 3.375).abs() < 1e-5);
        assert_eq!(find_word(&line, &[], 0.5), None);
        assert_eq!(find_word(&line, &[C32::default()], 0.5), None);
        let ok = Linear::new(Constellation::qam(4).unwrap(), RRC, 8);
        let why = |s: Linear| LinearReceiver::new(&s, Loops::default()).err();
        assert_eq!(why(Linear { offset: true, ..ok.clone() }), Some(SyncError::NotFollowed));
        assert_eq!(why(Linear { sps: 2, ..ok.clone() }), Some(SyncError::NotFollowed));
        assert_eq!(why(Linear { constellation: Constellation::ask(2, Levels::Unipolar).unwrap(), ..ok.clone() }), Some(SyncError::NotFollowed));
        assert_eq!(why(Linear { sps: 1, ..ok.clone() }), Some(SyncError::Linear(LinearError::Pulse)));
        for l in [Loops { timing: 0.0, carrier: 0.01 }, Loops { timing: 0.01, carrier: f64::NAN }] {
            assert_eq!(LinearReceiver::new(&ok, l).err(), Some(SyncError::Loops));
        }
    }
}
