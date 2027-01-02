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
    /// Where the loop may come to rest beside the places, and what speaks for it.
    rests: Vec<Rest>,
    /// Symbols since the table was turned back from one.
    since: u32,
    clock: Clock,
}

/// An angle at which the decisions hold a table that is turned by it. On rings of different numbers of
/// points some fit again, each point on its neighbour's place, while the others, half way, pull the one
/// way as hard as those pull the other: 32-APSK rests at 22.6 degrees, its outer sixteen on places.
#[derive(Clone, Debug)]
struct Rest {
    /// The angle in turns, and the factor that turns a point back by it.
    turn: f64,
    back: C32,
    /// By how much the points have lain nearer to the table turned back than as they are, added up and
    /// never under 0: in units of the limit of the error.
    sum: f64,
}

impl Rest {
    /// Steps of half a degree; the nearest two angles of rest measured lie 5 degrees apart.
    const STEPS: usize = 720;
    /// A sum from which the table is turned back. By a place of rest the sum grows by about a half a
    /// symbol, at the right places it falls. A choice: half of it turned back in noise of 20 dB, where
    /// nothing was wrong, and twice as much left a carrier far off slipping for longer.
    const ENOUGH: f64 = 30.0;
    /// Mean errors, in limits, under which the points are looked at. A table that slides shows two and
    /// more; one that stands by a place of rest that matters shows less than one and a half. Without this
    /// a sliding table was turned back again and again, which drove a wide loop off the carrier.
    const STANDS: f64 = 1.5;
    /// Symbols after a turn back before a lock is called: until the mean error has forgotten all but a
    /// twentieth of what it showed at the place of rest, three times the inverse of its weight. The width
    /// of the carrier loop has no part in it. The points last handed out still stand beside their places.
    const SHOWN: u32 = (3.0 / ERROR_WEIGHT) as u32;

    /// Those of a table whose points are called held under the mean square error `held`.
    ///
    /// One with more than `STANDS` limits of error is left out: it is not called locked, and noise drives
    /// the loop off it (the squares and crosses of QAM have such ones only). One with hardly any is a
    /// symmetry, or as good as one: no error tells it from the right places.
    fn of(table: &Constellation, held: f64) -> Vec<Self> {
        // a table that fits itself after a part of a turn needs no look past it
        let part = [4, 2, 1].into_iter().find(|&k| at_turn(table, 1.0 / f64::from(k)).1 < 1e-9).unwrap_or(1);
        let steps = Self::STEPS / part as usize;
        let seen: Vec<(f64, f64)> = (0..=steps).map(|i| at_turn(table, i as f64 / Self::STEPS as f64)).collect();
        // behind it the loop is driven on, past it back
        let holds = (0..steps).filter(|&i| seen[i].0 < 0.0 && seen[i + 1].0 >= 0.0);
        holds.filter(|&i| (0.05 * held..Self::STANDS * held).contains(&seen[i].1.min(seen[i + 1].1))).map(|i| {
            let turn = (i as f64 + 0.5) / Self::STEPS as f64;
            let (s, c) = (TAU * turn).sin_cos();
            Self { turn, back: C32::new(c as f32, -s as f32), sum: 0.0 }
        }).collect()
    }
}

/// Whether the instants looked at are the sender's: what stands at the symbols against what stands at
/// the middles between them. Only at the sender's rate do the two differ for long. At another rate
/// both kinds of instant wander over the sender's symbols alike.
#[derive(Clone, Copy, Debug)]
struct Clock {
    /// Mean square distance to the nearest point at the symbols, and at the middles.
    error: [f64; 2],
    /// Mean power at the symbols, and at the middles, by the level of its moment: so a loud past does
    /// not outvote a fainter present.
    power: [f64; 2],
    /// The least `contrast` that shows the sender's rate.
    least: f64,
}

impl Clock {
    /// The weight of a symbol in the means: twice as slow as the error's, since two means are compared.
    const WEIGHT: f64 = 0.005;
    /// The error at the symbols has to be under this share of the error at the middles. At a wrong rate
    /// the two have the same mean, so the ratio is about 1; at the right one it is small, and grows with
    /// the noise. The share is a choice between the two, not a derived bound. What lies on each side of
    /// it is measured by `every_rate_and_roll` in the tests, which prints it. Of the readings whose error
    /// is small enough, at a wrong rate where the powers part too, the least ratio was 0.65 and one in a
    /// hundred lay under 0.71 to 0.82, by the roll-off. At the right rate the median was 0.15 or less and
    /// one in a hundred lay over 0.37 to 0.54. The few right ones over the share are not called locked.
    const SHARE: f64 = 0.6;
    /// The share of the pulse's own contrast that is asked for, a choice as well. Noise and a short mean
    /// take from it, and where it decides (see `holds`) a wrong rate leaves none.
    const PART: f64 = 0.1;
    /// The most one instant counts, in levels: far over what any table and pulse gives, and little
    /// enough that a crash of static does not fill the means for thousands of symbols.
    const MOST: f64 = 10.0;

    fn new(taps: &[f64], sps: f64) -> Self {
        Self { error: [0.0; 2], power: [0.0; 2], least: Self::PART * own_contrast(taps, sps) }
    }

    /// All four means start at 0 with one weight, so what is missing at the start cancels in a ratio.
    fn see(&mut self, error: [f64; 2], power: [f64; 2]) {
        for k in 0..2 {
            self.error[k] += Self::WEIGHT * (error[k].min(Self::MOST) - self.error[k]);
            self.power[k] += Self::WEIGHT * (power[k].min(Self::MOST) - self.power[k]);
        }
    }

    /// The symbols are to be shown anew; what the pulse gives stays.
    fn begin_again(&mut self) {
        *self = Self { error: [0.0; 2], power: [0.0; 2], least: self.least };
    }

    /// How much stronger the symbols are than the middles, as a share of the mean of both.
    fn contrast(&self) -> f64 {
        2.0 * (self.power[0] - self.power[1]) / (self.power[0] + self.power[1])
    }

    /// Two questions, since each has a blind spot. A sender at a half, a third of the rate and so on
    /// puts every second, every third instant on a symbol, for good: the errors differ there. The powers
    /// do not: what a symbol adds to them swings once a symbol, and that swing cancels over the instants.
    /// With a small roll-off the powers hardly differ even at the right rate, but there the errors do.
    fn holds(&self) -> bool {
        self.error[0] < Self::SHARE * self.error[1] && self.contrast() > self.least
    }
}

/// The contrast of a signal of independent symbols after the matched filter, without noise: the pulse's
/// correlation with itself, squared and added up over the symbols' instants and over the middles.
fn own_contrast(taps: &[f64], sps: f64) -> f64 {
    let n = taps.len() as isize;
    let whole = |d: isize| -> f64 { (0..n).filter(|i| (0..n).contains(&(i + d))).map(|i| taps[i as usize] * taps[(i + d) as usize]).sum() };
    // an odd number of samples a symbol puts the middle between two of them
    let at = |t: f64| if t.fract() == 0.0 { whole(t as isize) } else { (whole(t.floor() as isize) + whole(t.ceil() as isize)) / 2.0 };
    let sum = |from: f64| -> f64 {
        (0..).map(|k| (f64::from(k) + from) * sps).take_while(|t| *t < n as f64).map(|t| if t == 0.0 { at(t).powi(2) } else { 2.0 * at(t).powi(2) }).sum()
    };
    let (symbols, middles) = (sum(0.0), sum(0.5));
    2.0 * (symbols - middles) / (symbols + middles)
}

/// Enough points of a large table, spread over it.
fn some(table: &Constellation) -> impl Iterator<Item = &C32> {
    let points = table.points();
    points.iter().step_by(points.len().div_ceil(256))
}

/// The sine of the angle from the place `near` to the point `z`, less for a place close to 0: what
/// drives the carrier loop.
fn astray_by(z: C32, near: C32) -> f64 {
    f64::from((z * near.conj()).im / near.norm_sqr().max(0.05)).clamp(-1.0, 1.0)
}

/// What the loop sees of a table that stands `turn` turns beside its places, without noise: the mean
/// drive, and the mean square distance to the nearest place.
fn at_turn(table: &Constellation, turn: f64) -> (f64, f64) {
    let (s, c) = (TAU * turn).sin_cos();
    let (mut drive, mut error, mut n) = (0.0, 0.0, 0.0);
    for &p in some(table) {
        let z = p * C32::new(c as f32, s as f32);
        let near = table.point(table.nearest(z));
        drive += astray_by(z, near);
        error += f64::from((z - near).norm_sqr());
        n += 1.0;
    }
    (drive / n, error / n)
}

/// The mean square distance to the nearest point of a table whose carrier turns freely, without noise.
fn unheld(table: &Constellation) -> f64 {
    const TURNS: usize = 64;
    let (mut sum, mut n) = (0.0, 0.0);
    for &p in some(table) {
        for k in 0..TURNS {
            let (s, c) = (TAU * (k as f64 + 0.5) / TURNS as f64).sin_cos();
            let z = p * C32::new(c as f32, s as f32);
            sum += f64::from((z - table.point(table.nearest(z))).norm_sqr());
            n += 1.0;
        }
    }
    sum / n
}

/// The least mean power that is still a signal: a level of the least f32 with all its digits. What is
/// under it is silence. The mean itself never comes to 0 by halves, and what brings a fainter level to
/// the table's is more than an f32 holds.
const LEAST_POWER: f64 = f32::MIN_POSITIVE as f64 * f32::MIN_POSITIVE as f64;

/// The square of a sample's size. In an f32 it is 0 from a size of about 1e-23 on: the level would sink
/// under samples that are still there.
fn power(v: C32) -> f64 {
    f64::from(v.re).powi(2) + f64::from(v.im).powi(2)
}

/// The weight of a symbol in the mean square error.
const ERROR_WEIGHT: f64 = 0.01;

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
        let pulse = spec.pulse.taps(spec.sps);
        let taps: Vec<f32> = pulse.iter().map(|v| (v / sps) as f32).collect();
        // half of what a freely turning table shows, and for a dense one a third of what a point
        // anywhere between its neighbours has
        let held = (0.5 * unheld(&spec.constellation)).min(0.35 / (spec.constellation.points().len() as f64 - 1.0).max(2.0));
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
            held,
            rests: Rest::of(&spec.constellation, held),
            since: u32::MAX,
            clock: Clock::new(&pulse, sps),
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

    /// Whether the points lie by the table much closer than chance would put them, and closer than
    /// what stands between them: the second is what shows that the symbol rate is the sender's. The
    /// points of a table of two lie near it at any rate, on the line through both.
    ///
    /// A carrier without symbols is not locked: its points lie by the table at every instant alike, so
    /// nothing in it shows a symbol. The same goes for one symbol sent over and over.
    ///
    /// Two limits. A flat symbol (`Pulse::Rect`) sent at a half, a third or a quarter of the rate cannot
    /// be told from that many equal ones, so it is called locked, and at other wrong rates a flat pulse
    /// may be for a time. With a root raised cosine under a roll-off of 0.1 the clock itself is hard to
    /// follow, and a right lock is seen later. There the ripple of the cut pulse can also pass for
    /// symbols, when a table that turns by a quarter is sent one symbol over and over without noise.
    ///
    /// It is a judgement of the last few hundred symbols, by chance wrong now and then: at another rate
    /// than the sender's a lock can show for a few symbols, more easily with a wide carrier loop. With the
    /// sender's roll-off the longest measured was 31 symbols (`every_carrier_loop_and_a_roll_not_told` in
    /// the tests). Told a narrower one than the sender's it asks for less contrast than the signal has,
    /// and at half the rate such locks came again and again, up to 243 symbols long. A right one comes
    /// about 500 symbols after the first. After something louder it waits for the level as well, which forgets a hundredth
    /// a symbol: after 60 dB louder it came 1500 to 2000 symbols on. It stays for up to some 600 after
    /// the last symbol, or after the rate has changed. With a small roll-off or in noise it can be lost
    /// and come back while the points are good.
    ///
    /// On rings (APSK) the carrier loop can come to rest beside the places with an error under the limit.
    /// The receiver tries the table turned back from each such angle, turns it back when the points lie
    /// nearer there, and says no while that is open and for 300 symbols after. What is left: 128-APSK turned
    /// by 45 degrees and 256-APSK turned by 11.25 lie on places to within half a per cent, and 64-APSK of
    /// rate 128/180 turned by 22.5 exactly, so those pass for symmetries.
    ///
    /// It rather says no: in noise that makes a symbol in a hundred wrong, a receiver that holds may be
    /// told it does not. Nor is it a proof: a wrong turn by the table's own symmetry looks the same. A
    /// known word in the message settles both.
    pub fn locked(&self) -> bool {
        self.error < self.held && self.clock.holds() && self.since > Rest::SHOWN && self.rests.iter().all(|r| r.sum < Rest::ENOUGH / 2.0)
    }

    /// Append a point for each symbol, at the level and turn of the table.
    pub fn process(&mut self, samples: &[C32], out: &mut Vec<C32>) {
        self.filter.process(samples, &mut self.buf);
        while self.instant(out) {}
        let gone = (self.at - 1).min(self.buf.len());
        self.buf.drain(..gone);
        self.at -= gone;
    }

    /// Look at the next instant, a symbol or the middle after one, if its samples are there.
    fn instant(&mut self, out: &mut Vec<C32>) -> bool {
        if self.at + 2 >= self.buf.len() {
            return false;
        }
        let v = cubic(&self.buf[self.at - 1..self.at + 3], self.share as f32);
        if !v.norm_sqr().is_finite() {
            self.begin_again();
        } else if self.on_symbol {
            self.symbol(v, out);
        } else {
            self.middle = v;
        }
        self.on_symbol = !self.on_symbol;
        self.advance(self.half);
        true
    }

    /// What stands here is no number, or its square is none, or there is only silence. The level and the error are those of the
    /// start again, so nothing is called locked, and neither of the instants the timing compares is
    /// kept: with one of them the step to the next instant would be no number either, and the receiver
    /// would stand still for good. The loops keep the rate and the carrier they had.
    fn begin_again(&mut self) {
        (self.last, self.middle) = (C32::default(), C32::default());
        self.power = 0.0;
        self.error = 1.0;
        self.clock.begin_again();
        self.rests.iter_mut().for_each(|r| r.sum = 0.0);
    }

    /// Move the next instant by some samples; a step back never outweighs the half symbol after it.
    fn advance(&mut self, by: f64) {
        let to = self.share + by;
        self.at = self.at.saturating_add_signed(to.floor() as isize);
        self.share = to - to.floor();
    }

    fn symbol(&mut self, v: C32, out: &mut Vec<C32>) {
        let now = power(v);
        // sooner at first, so a loud or a faint start is taken at once
        let weight = if self.power == 0.0 { 1.0 } else { 0.01 };
        self.power += weight * (now - self.power);
        if self.power < LEAST_POWER {
            self.begin_again();
            return;
        }
        // timing: positive when the instants come late. In f64, where no product of two samples that
        // came this far overflows
        let (d, m) = (v - self.last, self.middle);
        let e = (f64::from(d.re) * f64::from(m.re) + f64::from(d.im) * f64::from(m.im)) / self.power;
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
        // the middle before it, turned as the carrier stood then, half a symbol earlier: how far from
        // the table chance puts a point. With the symbol's own turn a table that turns each symbol would
        // stand off its middles by half that turn, whatever was sent
        let (s, c) = (TAU * (self.phase - (self.step + self.turn) / 2.0)).sin_cos();
        let m = C32::new((k * c) as f32, (-k * s) as f32) * self.middle;
        let astray = f64::from((m - self.table.point(self.table.nearest(m))).norm_sqr());
        let e = astray_by(z, near) / TAU;
        self.step = (self.step + self.carrier.1 * e).clamp(-0.25, 0.25);
        self.phase = (self.phase + self.step + self.turn + self.carrier.0 * e).rem_euclid(1.0);
        let error = f64::from((z - near).norm_sqr());
        self.error += ERROR_WEIGHT * (error - self.error);
        self.leave_a_rest(z, error);
        self.clock.see([error, astray], [now / self.power, power(self.middle) / self.power]);
        out.push(z);
    }

    /// Turn the table back if the points say that it stands at a place of rest beside its own. The
    /// carrier's offset is right there too, and stays. While the mean error says that the table slides,
    /// nothing is added up, and what was is forgotten.
    fn leave_a_rest(&mut self, z: C32, error: f64) {
        self.since = self.since.saturating_add(1);
        if self.error > Rest::STANDS * self.held {
            self.rests.iter_mut().for_each(|r| r.sum = 0.0);
            return;
        }
        for r in &mut self.rests {
            let z = z * r.back;
            let there = f64::from((z - self.table.point(self.table.nearest(z))).norm_sqr());
            r.sum = (r.sum + (error - there) / self.held).max(0.0);
        }
        let turn = self.rests.iter().find(|r| r.sum > Rest::ENOUGH).map(|r| r.turn);
        if let Some(turn) = turn {
            self.phase = (self.phase + turn).rem_euclid(1.0);
            self.since = 0;
            self.rests.iter_mut().for_each(|r| r.sum = 0.0);
        }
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

    /// What is no number is lost like a gap: nothing is called locked, and what follows is received.
    #[test]
    fn samples_that_are_no_numbers_are_got_over() {
        /// As `process`, but it gives up on a receiver that no longer moves on.
        fn heard(rx: &mut LinearReceiver, x: &[C32], out: &mut Vec<C32>) {
            rx.filter.process(x, &mut rx.buf);
            // two instants a symbol, and each at least half a sample after the one before
            let most = 2 * rx.buf.len() + 2;
            assert!((0..most).any(|_| !rx.instant(out)), "it stands still");
            let empty: [C32; 0] = [];
            rx.process(&empty, out);
        }
        for sps in [4, 5, 8] {
            let spec = Linear::new(Constellation::qam(4).unwrap(), RRC, sps);
            let x = received(&spec, &labels(6000, 4), 0.001, 1.0, 0.0, 1.0, 30.0);
            let (before, after) = x.split_at(x.len() / 2);
            let mut held = LinearReceiver::new(&spec, Loops::default()).unwrap();
            held.process(before, &mut Vec::new());
            assert!(held.locked());
            // 1e25 is a number, and its square is not
            for bad in [f32::NAN, f32::INFINITY, f32::NEG_INFINITY, f32::MAX, 1e25] {
                for (at, long) in (0..2 * sps as usize).map(|at| (at, 1)).chain([(0, 7), (3, 501), (1, 4000)]) {
                    let what = format!("{bad} for {long} samples, {at} later, {sps} samples a symbol");
                    let (mut rx, mut out) = (held.clone(), Vec::new());
                    heard(&mut rx, &after[..at], &mut out);
                    heard(&mut rx, &vec![C32::new(bad, 0.5); long], &mut out);
                    // the filter's half length later the first of them stands in the points
                    let (soon, rest) = after[at..].split_at(8 * sps as usize);
                    heard(&mut rx, soon, &mut out);
                    assert!(!rx.locked(), "{what}");
                    heard(&mut rx, rest, &mut out);
                    assert!(rx.locked() && rx.evm() < 0.1, "{what}: {}", rx.evm());
                    assert!(out.iter().all(|p| p.re.is_finite() && p.im.is_finite()), "{what}");
                }
            }
        }
    }

    #[test]
    fn a_wrong_symbol_rate_is_not_called_locked() {
        for (table, m) in [(Constellation::psk(2, 0.0), 2), (Constellation::qam(4), 4)] {
            let table = table.unwrap();
            let x = received(&Linear::new(table.clone(), RRC, 8), &labels(8000, m), 0.0, 1.0, 0.0, 1.0, 40.0);
            for sps in [4, 5, 6, 7] {
                let mut rx = LinearReceiver::new(&Linear::new(table.clone(), RRC, sps), Loops::default()).unwrap();
                let mut held = 0;
                for (i, c) in x.chunks(800).enumerate() {
                    rx.process(c, &mut Vec::new());
                    held += u32::from(i > 10 && rx.locked());
                }
                assert_eq!(held, 0, "{m} places, {sps} samples a symbol for 8");
            }
        }
    }

    /// The rows with a live receiver, as `dsp::modem::stream` builds them.
    fn live(roll: f64) -> impl Iterator<Item = (&'static str, Linear)> {
        use super::super::live::LIVE;
        use super::super::variants::{find, Map, Recipe};
        LIVE.iter().filter_map(move |l| {
            let (map, turn) = match find(l.id)?.recipe {
                Recipe::Linear { map, turn, offset: false } => (map, turn),
                Recipe::Steps { m, turn } => (Map::Psk(m, 0.0), turn),
                _ => return None,
            };
            Some((l.id, Linear { turn, ..Linear::new(map.points().unwrap(), Pulse::RootRaisedCosine { roll, span: 8 }, 8) }))
        })
    }

    /// One signal: its sender at `times` the receiver's symbol rate, the carrier's `offset` in turns a
    /// symbol of the receiver, the noise, and what tells one from another. A sender without `data` says
    /// one symbol over and over.
    #[derive(Clone, Copy, Debug)]
    struct Air {
        times: f64,
        offset: f64,
        es_n0: f64,
        seed: u64,
        data: bool,
    }

    /// The loops of the live receivers.
    const LIVE_LOOPS: Loops = Loops { timing: 0.002, carrier: 0.01 };

    /// The labels of its first `n` symbols, of a table of `m`.
    fn said_by(air: Air, m: u32, n: usize) -> Vec<u32> {
        let mut s = air.seed;
        (0..n).map(|_| {
            s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
            if air.data { (s >> 40) as u32 % m } else { m - 1 }
        }).collect()
    }

    /// So many symbols of the receiver of it, at a level of 1.
    fn sent(spec: &Linear, air: Air, symbols: usize) -> Vec<C32> {
        let m = spec.constellation.points().len() as u32;
        let labels = said_by(air, m, (symbols as f64 * air.times) as usize);
        let mut x = received(spec, &labels, air.offset, 0.7 * (air.seed % 11) as f64, (air.times - 1.0) * 1e6, 1.0, 300.0);
        add_noise(&mut x, 10.0 * f64::from(spec.sps).log10() - air.es_n0, air.seed);
        x
    }

    /// What a receiver says of what it hears.
    #[derive(Clone, Debug, Default)]
    struct Says {
        /// Of the readings from symbol 1200 on, one in a hundred symbols: those whose error is small
        /// enough, and those of them that are locked.
        close: u32,
        locked: u32,
        /// Of the readings from symbol 3100 on, when every loop has settled: those whose error is small
        /// enough and that are not locked, but for the wait after a table was turned back from a place of rest.
        dropped: u32,
        /// The first symbol after which the error is small enough, and the first that is locked.
        since: [Option<usize>; 2],
        /// Symbols locked in all, not one in a hundred, and the last of them.
        all: u32,
        last: Option<usize>,
        /// The most of them one after another.
        most: u32,
        /// Of the readings whose error is small enough: the error at the symbols by the one at the
        /// middles, and whether the powers part.
        clock: Vec<(f64, bool)>,
    }

    fn listen(rx: &mut LinearReceiver, x: &[C32]) -> Says {
        let (mut says, mut run) = (Says::default(), 0);
        for (n, c) in x.chunks((2.0 * rx.nominal) as usize).enumerate() {
            rx.process(c, &mut Vec::new());
            let now = [rx.error < rx.held, rx.locked()];
            for (since, now) in says.since.iter_mut().zip(now) {
                *since = since.or(now.then_some(n));
            }
            run = if now[1] { run + 1 } else { 0 };
            says.most = says.most.max(run);
            if now[1] {
                says.all += 1;
                says.last = Some(n);
            }
            if n > 1100 && n % 100 == 0 && now[0] {
                says.close += 1;
                says.locked += u32::from(now[1]);
                says.dropped += u32::from(n > 3000 && !now[1] && rx.since > Rest::SHOWN);
                says.clock.push((rx.clock.error[0] / rx.clock.error[1], rx.clock.contrast() > rx.clock.least));
            }
        }
        says
    }

    fn hear(spec: &Linear, air: Air, symbols: usize) -> Says {
        listen(&mut LinearReceiver::new(spec, LIVE_LOOPS).unwrap(), &sent(spec, air, symbols))
    }

    /// What is said of each of many, on five threads.
    fn of_each<J: Sync, T: Clone + Default + Send>(jobs: &[J], says: impl Fn(&J) -> T + Sync) -> Vec<T> {
        let next = std::sync::atomic::AtomicUsize::new(0);
        let said = std::sync::Mutex::new(vec![T::default(); jobs.len()]);
        std::thread::scope(|s| {
            for _ in 0..5 {
                s.spawn(|| while let Some((i, j)) = Some(next.fetch_add(1, std::sync::atomic::Ordering::Relaxed)).and_then(|i| Some((i, jobs.get(i)?))) {
                    let one = says(j);
                    said.lock().unwrap()[i] = one;
                });
            }
        });
        said.into_inner().unwrap()
    }

    /// The first seed of a measurement; other seeds: SWEEP_SEED=<n>.
    fn first_seed() -> u64 {
        std::env::var("SWEEP_SEED").ok().and_then(|s| s.parse().ok()).unwrap_or(500_009)
    }

    /// The settings the other measurement leaves alone: the carrier loop from its narrowest to its widest,
    /// and a sender whose roll-off is not the one told. Then how long a lock takes after something louder.
    #[test]
    #[ignore = "a measurement of minutes: cargo test -p algoglyph-kernels --lib every_carrier_loop_and_a_roll_not_told -- --ignored --nocapture"]
    fn every_carrier_loop_and_a_roll_not_told() {
        let mut jobs = Vec::new();
        for roll in [0.1, 0.35, 0.5] {
            for theirs in [0.1, 0.35, 0.5] {
                for carrier in [0.002, 0.01, 0.05] {
                    for (id, spec) in live(roll) {
                        let sender = Linear { pulse: Pulse::RootRaisedCosine { roll: theirs, span: 8 }, ..spec.clone() };
                        // the tables of two are the ones a wrong rate passes most easily
                        let seeds = if spec.constellation.points().len() == 2 { 12 } else { 2 };
                        for times in [0.5, 0.989, 1.011, 1.013, 1.0] {
                            for es_n0 in [50.0, 14.0] {
                                for _ in 0..seeds {
                                    let air = Air { times, offset: 0.0005, es_n0, seed: first_seed() + jobs.len() as u64, data: true };
                                    jobs.push(((roll, theirs, carrier), id, spec.clone(), sender.clone(), air));
                                }
                            }
                        }
                    }
                }
            }
        }
        let said = of_each(&jobs, |j| listen(&mut LinearReceiver::new(&j.2, Loops { carrier: j.0.2, ..LIVE_LOOPS }).unwrap(), &sent(&j.3, j.4, 6_000)));
        println!("roll-off told, the sender's, carrier loop | wrong rate: runs, those with a lock, symbols locked, the most in a row, the last | right rate: close, locked");
        for of in jobs.chunk_by(|a, b| a.0 == b.0).map(|c| c[0].0) {
            let (mut wrong, mut right) = ((0, 0, 0, 0, 0), (0, 0));
            for (s, j) in said.iter().zip(&jobs).filter(|(_, j)| j.0 == of) {
                if j.4.times == 1.0 {
                    right = (right.0 + s.close, right.1 + s.locked);
                } else {
                    wrong = (wrong.0 + 1, wrong.1 + u32::from(s.all > 0), wrong.2 + s.all, wrong.3.max(s.most), wrong.4.max(s.last.unwrap_or(0)));
                }
            }
            println!("{of:?} | {wrong:?} | {right:?}");
        }
        for (s, j) in said.iter().zip(&jobs).filter(|(s, j)| j.4.times != 1.0 && s.all > 0) {
            println!("wrong: {} {:?} at {} of the rate, {} dB: {} symbols, {} in a row, the last {:?}", j.1, j.0, j.4.times, j.4.es_n0, s.all, s.most, s.last);
        }
        let mut after = Vec::new();
        for db in [0.0, 20.0, 40.0, 60.0] {
            for (_, spec) in live(0.35) {
                after.extend((0..8).map(|k| (db, spec.clone(), first_seed() + 100_000 + k)));
            }
        }
        let said = of_each(&after, |(db, spec, seed)| {
            let air = Air { times: 1.0, offset: 0.0, es_n0: 40.0, seed: *seed, data: true };
            let mut rx = LinearReceiver::new(spec, LIVE_LOOPS).unwrap();
            // something else, louder
            let mut noise = vec![C32::default(); 16_000];
            add_noise(&mut noise, *db, seed + 1);
            rx.process(&noise, &mut Vec::new());
            listen(&mut rx, &sent(spec, air, 6_000))
        });
        for (jobs, said) in after.chunks(15 * 8).zip(said.chunks(15 * 8)) {
            let mut v: Vec<usize> = said.iter().filter_map(|s| s.since[1]).collect();
            v.sort_unstable();
            println!("after {} dB more: first lock at symbol {} (median), {} to {}, {} of {} runs", jobs[0].0, v[v.len() / 2], v[0], v[v.len() - 1], v.len(), said.len());
        }
    }

    /// The rule judged on what did not choose it, every row, roll-offs down to 0, noise down to where
    /// nothing holds, carriers without data, and signals that begin after noise.
    #[test]
    #[ignore = "a measurement of minutes: cargo test -p algoglyph-kernels --lib every_rate_and_roll -- --ignored --nocapture"]
    fn every_rate_and_roll() {
        #[derive(Clone, Copy, PartialEq)]
        enum Kind {
            Wrong,
            WrongAfterNoise,
            Right,
            Carrier,
        }
        let first = first_seed();
        let rolls = [0.0, 0.05, 0.1, 0.12, 0.17, 0.25, 0.3, 0.35, 0.42, 0.5];
        let rates = [0.25, 1.0 / 3.0, 0.5, 0.55, 2.0 / 3.0, 0.75, 0.8, 0.95, 0.98, 0.987, 1.013, 1.02, 1.05, 1.2, 4.0 / 3.0, 1.5, 2.0, 3.0];
        let mut jobs = Vec::new();
        for (r, roll) in rolls.into_iter().enumerate() {
            for (id, spec) in live(roll) {
                let mut job = |kind, times, offset, es_n0| {
                    let air = Air { times, offset, es_n0, seed: first + jobs.len() as u64, data: kind != Kind::Carrier };
                    jobs.push((r, id, spec.clone(), kind, air));
                };
                for (k, times) in rates.into_iter().enumerate() {
                    for es_n0 in [50.0, 14.0] {
                        for kind in [Kind::Wrong, Kind::WrongAfterNoise] {
                            job(kind, times, [0.0, 0.001, -0.004][k % 3], es_n0);
                        }
                    }
                }
                for es_n0 in [50.0, 30.0, 25.0, 20.0, 16.0, 13.0, 10.0, 8.0, 6.0, 4.0] {
                    for offset in [0.0, 0.0015, -0.003] {
                        job(Kind::Right, 1.0, offset, es_n0);
                    }
                    job(Kind::Carrier, 1.0, 0.0007, es_n0);
                }
            }
        }
        let said = of_each(&jobs, |j| {
            let mut rx = LinearReceiver::new(&j.2, LIVE_LOOPS).unwrap();
            if j.3 == Kind::WrongAfterNoise {
                let mut noise = vec![C32::default(); 16_000];
                add_noise(&mut noise, -20.0, j.4.seed + 1);
                rx.process(&noise, &mut Vec::new());
            }
            listen(&mut rx, &sent(&j.2, j.4, 6_000))
        });
        println!("roll-off | wrong rate: readings close, locked; symbols locked of all, in runs, the last | the same after noise | carrier: close, locked; symbols | right rate: close, locked, dropped | symbols to a lock, by the error alone and now: median, 90 %, longest | error ratio of close readings, least, 1 %, median, 99 %, greatest: at a wrong rate where the powers part too, at the right one");
        for (r, roll) in rolls.into_iter().enumerate() {
            let of = |kind: Kind| said.iter().zip(&jobs).filter(move |(_, j)| j.0 == r && j.3 == kind).map(|(s, _)| s);
            let sum = |kind: Kind| {
                let (close, locked, all, runs, last) = of(kind).fold((0, 0, 0, 0, 0), |a, s| (a.0 + s.close, a.1 + s.locked, a.2 + s.all, a.3 + u32::from(s.all > 0), a.4.max(s.last.unwrap_or(0))));
                format!("{close}, {locked}; {all} in {runs}, {last}")
            };
            let since = |k: usize| {
                let mut v: Vec<usize> = of(Kind::Right).filter(|s| s.close > 40).map(|s| s.since[k].unwrap_or(usize::MAX)).collect();
                v.sort_unstable();
                [v[v.len() / 2], v[v.len() * 9 / 10], v[v.len() - 1]]
            };
            let right = of(Kind::Right).fold((0, 0, 0), |a, s| (a.0 + s.close, a.1 + s.locked, a.2 + s.dropped));
            let spread = |mut v: Vec<f64>| {
                v.sort_unstable_by(f64::total_cmp);
                [0, 1, 50, 99, 100].map(|k| v.get(v.len().saturating_sub(1) * k / 100).map_or(f64::NAN, |x| (x * 100.0).round() / 100.0))
            };
            let wrong = spread(of(Kind::Wrong).chain(of(Kind::WrongAfterNoise)).flat_map(|s| &s.clock).filter(|c| c.1).map(|c| c.0).collect());
            let held = spread(of(Kind::Right).flat_map(|s| &s.clock).map(|c| c.0).collect());
            println!("{roll} | {} | {} | {} | {right:?} | {:?} {:?} | {wrong:?} {held:?}", sum(Kind::Wrong), sum(Kind::WrongAfterNoise), sum(Kind::Carrier), since(0), since(1));
        }
        for (s, j) in said.iter().zip(&jobs).filter(|(s, j)| if j.3 == Kind::Right { s.dropped > 0 } else { s.all > 0 }) {
            let kind = ["wrong", "wrong after noise", "right", "carrier"][j.3 as usize];
            println!("{kind}: {} {} at {:.3} of the rate, {} dB, {} off: close {}, locked {}, dropped {}; {} symbols, the last {:?}", j.1, rolls[j.0], j.4.times, j.4.es_n0, j.4.offset, s.close, s.locked, s.dropped, s.all, s.last);
        }
    }

    #[test]
    fn a_wrong_rate_of_every_row_is_refused_and_the_right_one_held() {
        let mut late = Vec::new();
        // the narrowest roll-off a listener can choose, the usual one and the widest
        for (r, roll) in [0.1, 0.35, 0.5].into_iter().enumerate() {
            let mut readings = 0;
            for (k, (id, spec)) in live(roll).enumerate() {
                let air = |times: f64| Air { times, offset: 0.001, es_n0: 40.0, seed: 40 + (r * 16 + k) as u64, data: true };
                for times in [0.5, 0.75, 1.02, 2.0] {
                    // not for one symbol, from the first on
                    assert_eq!(hear(&spec, air(times), 3_000).all, 0, "{id}, roll-off {roll}, a sender at {times} of the rate");
                }
                let right = hear(&spec, air(1.0), 5_000);
                // once settled, no lock is lost that the error alone would have called
                assert_eq!(right.dropped, 0, "{id}, roll-off {roll}");
                // and where the table is turned back after that, it stood beside its places until then
                let now = stood(&spec, LIVE_LOOPS, air(1.0), 0.0, true);
                for &k in now.turns.iter().filter(|&&k| k > 60) {
                    assert!(now.read[k - 1].1 && !now.read[k + 1].1, "{id}, roll-off {roll}: turned back from the right places");
                    late.push((id, roll));
                }
                readings += right.locked;
            }
            // of 38 readings for each of 15 rows. A dense row settles late, or at the narrowest never,
            // since the cut of the pulse alone keeps its error too large
            assert!(readings > 300, "roll-off {roll}: {readings}");
        }
        // one row of the 45
        assert!(late.len() <= 1, "{late:?}");
    }

    /// While the loops still settle, neither: a rate a little off, over many beginnings.
    #[test]
    fn a_rate_a_little_off_is_not_called_locked_at_the_start() {
        let (_, bpsk) = live(0.1).next().unwrap();
        for seed in 0..60 {
            for times in [0.985, 1.013] {
                let says = hear(&bpsk, Air { times, offset: 0.0, es_n0: 40.0, seed: 800_000 + 7 * seed, data: true }, 1_500);
                assert_eq!(says.all, 0, "{times} of the rate, seed {seed}: {says:?}");
            }
        }
    }

    /// Each of the clock's two questions refuses what the other passes.
    #[test]
    fn neither_question_is_enough_alone() {
        let (_, bpsk) = live(0.35).next().unwrap();
        let sum = |times: f64| (60..64).map(|seed| hear(&bpsk, Air { times, offset: 0.0, es_n0: 40.0, seed, data: true }, 6_000))
            .flat_map(|s| s.clock).fold((0, [0; 2]), |(n, [e, p]), (ratio, parted)| (n + 1, [e + u32::from(ratio < Clock::SHARE), p + u32::from(parted)]));
        // a rate a little off: as the instants drift over the symbols the powers part now and then
        let (close, [errors, powers]) = sum(1.02);
        assert!(close > 50 && errors == 0 && powers > 5, "{close}: {errors}, {powers}");
        // half the rate: every second instant stands on a symbol
        let (close, [errors, powers]) = sum(0.5);
        assert!(close > 50 && errors > 5 && powers == 0, "{close}: {errors}, {powers}");
    }

    #[test]
    fn a_carrier_without_symbols_is_not_called_locked() {
        for roll in [0.1, 0.12, 0.35] {
            for (id, spec) in live(roll) {
                for es_n0 in [300.0, 25.0, 15.0, 10.0] {
                    let says = hear(&spec, Air { times: 1.0, offset: 0.0007, es_n0, seed: 5, data: false }, 4_000);
                    assert_eq!(says.all, 0, "{id}, roll-off {roll}, {es_n0} dB");
                    // the points of two and four lie by the table: it is the clock that is not there
                    assert!(spec.constellation.points().len() > 4 || es_n0 < 20.0 || says.close > 25, "{id}: {}", says.close);
                }
            }
        }
        // the other idle signal, a turn to the other point each symbol, does show its symbols
        let spec = Linear::new(Constellation::psk(2, 0.0).unwrap(), RRC, 8);
        let turns: Vec<u32> = (0..4000).map(|i| i % 2).collect();
        let mut rx = LinearReceiver::new(&spec, Loops::default()).unwrap();
        rx.process(&received(&spec, &turns, 0.001, 1.0, 0.0, 1.0, 20.0), &mut Vec::new());
        assert!(rx.locked(), "{:?}", rx.clock);
    }

    /// One loud sample, on a symbol or between two, fills no mean for thousands of symbols.
    #[test]
    fn a_crash_of_static_is_soon_forgotten() {
        let (_, qpsk) = live(0.35).find(|(id, _)| *id == "qpsk").unwrap();
        let x = sent(&qpsk, Air { times: 1.0, offset: 0.0, es_n0: 30.0, seed: 90, data: true }, 6_000);
        for at in 24_000..24_008 {
            let mut x = x.clone();
            x[at] = C32::new(300.0, 0.0);
            let mut rx = LinearReceiver::new(&qpsk, LIVE_LOOPS).unwrap();
            assert!(listen(&mut rx, &x[..24_000]).locked > 0 && rx.locked());
            let after = listen(&mut rx, &x[24_000..]);
            assert!(rx.locked() && after.all > 1_500, "{at}: {after:?}");
        }
    }

    /// Nor does a lock outlast samples that are no numbers: what was shown before them shows nothing of
    /// the sender after them.
    #[test]
    fn after_no_numbers_the_clock_is_shown_anew() {
        let (_, bpsk) = live(0.35).next().unwrap();
        for seed in 100..104 {
            let air = |times| Air { times, offset: 0.0, es_n0: 40.0, seed, data: true };
            let mut rx = LinearReceiver::new(&bpsk, LIVE_LOOPS).unwrap();
            assert!(listen(&mut rx, &sent(&bpsk, air(1.0), 3_000)).locked > 0 && rx.locked());
            rx.process(&[C32::new(f32::NAN, 0.0); 8], &mut Vec::new());
            assert_eq!(listen(&mut rx, &sent(&bpsk, air(0.5), 3_000)).all, 0, "{seed}");
        }
    }

    /// Silence and levels at the end of what an f32 holds: the level sinks for as long as they last, and
    /// neither the points nor the loops may go with it.
    #[test]
    fn a_long_silence_is_got_over() {
        let (_, qpsk) = live(0.35).find(|(id, _)| *id == "qpsk").unwrap();
        let x = sent(&qpsk, Air { times: 1.0, offset: 0.001, es_n0: 30.0, seed: 110, data: true }, 5_000);
        let mut held = LinearReceiver::new(&qpsk, LIVE_LOOPS).unwrap();
        held.process(&x, &mut Vec::new());
        assert!(held.locked());
        let at = |level: f64, v: C32| C32::new((level * f64::from(v.re)) as f32, (level * f64::from(v.im)) as f32);
        let over = |what: String, between: &mut dyn Iterator<Item = C32>| {
            let (mut rx, mut out) = (held.clone(), Vec::new());
            rx.process(&between.collect::<Vec<_>>(), &mut out);
            assert!(rx.step.is_finite() && rx.phase.is_finite() && rx.evm().is_finite(), "{what}: {rx:?}");
            rx.process(&x, &mut out);
            // no point stands further out than the level's weight of a symbol lets it
            let most = out.iter().map(|p| p.norm_sqr()).fold(0.0, |a, b| if b <= a { a } else { b });
            assert!(most < 101.0, "{what}: {most}");
            assert!(rx.locked() && rx.evm() < 0.1, "{what}: {} {:?}", rx.evm(), rx.clock);
        };
        for symbols in [15_000, 17_500, 18_000, 80_000] {
            over(format!("{symbols} symbols of zeros"), &mut std::iter::repeat_n(C32::default(), 8 * symbols));
        }
        // the square of a sample is none in an f32 from about 1e-23 on, and a sample itself from 1e-45 on
        for level in [1e-19, 1e-22, 1e-23, 1e-30, 1e-37, 1e-39, 1e-42, 1e-44, 1e-45] {
            over(format!("at {level:e}"), &mut x.iter().cycle().take(5 * x.len()).map(|&v| at(level, v)));
        }
        // fading to nothing and back, over 10,000 symbols each way
        let fade = 80_000.0;
        over("a fade".into(), &mut (0..160_000).map(|i| at(10f64.powf(-50.0 * (1.0 - (f64::from(i) / fade - 1.0).abs())), x[i as usize % x.len()])));
    }

    /// What was heard before, however loud, holds no lock for long: not on another rate, nor on a
    /// carrier left standing. And it does not keep a new one from being held.
    #[test]
    fn a_past_lock_ends_whatever_the_level_of_what_follows() {
        for (id, spec) in live(0.35).filter(|(id, _)| ["bpsk", "bpsk-pi2", "qpsk"].contains(id)) {
            for seed in 70..74 {
                let air = |times, data| Air { times, offset: 0.0, es_n0: 30.0, seed, data };
                let mut before = LinearReceiver::new(&spec, LIVE_LOOPS).unwrap();
                assert!(listen(&mut before, &sent(&spec, air(1.0, true), 4_000)).locked > 0 && before.locked(), "{id}, {seed}");
                for db in [-60.0, -40.0, -20.0, 0.0, 20.0, 60.0] {
                    let then = |air| {
                        let level = 10f32.powf(db / 20.0);
                        let x: Vec<C32> = sent(&spec, air, 5_000).iter().map(|&v| v * C32::new(level, 0.0)).collect();
                        listen(&mut before.clone(), &x)
                    };
                    let half = then(air(0.5, true));
                    let still = then(air(1.0, false));
                    for says in [half, still] {
                        assert!(says.last < Some(600), "{id}, {db} dB, seed {seed}: locked at symbol {:?}", says.last);
                    }
                    let again = then(air(1.0, true));
                    assert!(again.dropped == 0 && again.locked > 20 && again.last > Some(4_900), "{id}, {db} dB, seed {seed}: {again:?}");
                }
            }
        }
    }

    /// A raised cosine's power swings by a quarter of its roll-off to each side of 1 less that quarter.
    #[test]
    fn a_pulse_says_how_much_its_symbols_stand_out() {
        for sps in [5u32, 8] {
            for roll in [0.1, 0.35, 0.5, 1.0] {
                let pulse = Pulse::RootRaisedCosine { roll, span: 64 };
                let (got, want) = (own_contrast(&pulse.taps(sps), f64::from(sps)), 0.5 * roll / (1.0 - roll / 4.0));
                assert!((got - want).abs() < 0.03, "{sps} samples, roll-off {roll}: {got} for {want}");
            }
        }
        // a flat symbol: 1 at its instant, and half the time nothing between two
        assert!((own_contrast(&Pulse::Rect.taps(8), 8.0) - 2.0 / 3.0).abs() < 1e-9);
        // and the bound taken from it serves the pulses that are not a raised cosine
        for pulse in [Pulse::Rect, Pulse::HalfSine] {
            let spec = Linear::new(Constellation::psk(2, 0.0).unwrap(), pulse, 8);
            let air = |times: f64| Air { times, offset: 0.001, es_n0: 30.0, seed: 3, data: true };
            assert_eq!([0.6, 0.9, 1.02, 1.5].map(|times| hear(&spec, air(times), 3_000).locked), [0; 4], "{pulse:?}");
            assert_eq!(hear(&spec, air(1.0), 3_000).locked, 18, "{pulse:?}");
            // the limit `locked` names: a flat symbol twice as long is two flat symbols alike
            assert_eq!(hear(&spec, air(0.5), 3_000).locked, if pulse == Pulse::Rect { 18 } else { 0 }, "{pulse:?}");
        }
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

    /// How a run of a table stood: readings of fifty symbols each.
    #[derive(Clone, Debug, Default)]
    struct Stood {
        /// Readings called locked, those of them that stood beside the places, and the first reading
        /// from which on all stood right.
        locked: u32,
        beside: u32,
        right_from: usize,
        /// The last reading stood beside the places; it was called locked.
        ends_beside: bool,
        ends_locked: bool,
        /// Readings with a turn back since the one before, and the carrier's offset at the end less the
        /// sender's, in Hz at 4800 Bd.
        turned: u32,
        /// The places in `read` of those with one.
        turns: Vec<usize>,
        astray_hz: f64,
        /// The first reading called locked that stood right.
        first: Option<usize>,
        /// Each reading: how far from a place it stood, in degrees, whether that is beside, and the word.
        read: Vec<(f64, bool, bool)>,
        points: Vec<C32>,
    }

    /// A signal begun at `begun` turns, heard by a receiver that looks for places of rest or, as it was
    /// before it did, by one that does not. Where the points stand is read from what was sent.
    fn stood(spec: &Linear, loops: Loops, air: Air, begun: f64, looks: bool) -> Stood {
        const READ: usize = 50;
        let n = 6_000;
        let (s, c) = (TAU * begun).sin_cos();
        let x: Vec<C32> = sent(spec, air, n).iter().map(|&v| v * C32::new(c as f32, s as f32)).collect();
        let table = &spec.constellation;
        let said: Vec<C32> = said_by(air, table.points().len() as u32, n).iter().map(|&l| table.point(l)).collect();
        let mut rx = LinearReceiver::new(spec, loops).unwrap();
        // what fits the table as well as its places do is a symmetry of it; a loop that follows an offset
        // lags a little, so beside is what stands nearer to a place of rest than to its own
        let part = [32, 16, 8, 4, 2, 1].into_iter().find(|&k| at_turn(table, 1.0 / f64::from(k)).1 < 0.05 * rx.held).unwrap();
        let (whole, rest) = (360.0 / f64::from(part), rx.rests.first().map_or(16.0, |r| 360.0 * r.turn));
        if !looks {
            rx.rests.clear();
        }
        let (mut points, mut locked) = (Vec::new(), Vec::new());
        let mut turned = 0;
        for c in x.chunks(READ * spec.sps as usize) {
            rx.process(c, &mut points);
            let now = rx.since < READ as u32;
            turned += u32::from(now);
            locked.push((points.len(), rx.locked(), now));
        }
        // the points turned onto what was sent `lag` symbols before: their sum is long only at the right lag
        let sum = |to: usize, lag: usize| (to - READ..to).fold(C32::default(), |a, i| a + points[i] * said[i - lag].conj());
        let end = points.len().min(said.len());
        let lag = (0..40).max_by(|&a, &b| {
            let whole = |lag| (end / 2..end - READ).step_by(READ).map(|i| sum(i + READ, lag).norm_sqr()).sum::<f32>();
            whole(a).total_cmp(&whole(b))
        }).unwrap();
        let mut r = Stood { turned, astray_hz: (rx.offset() - air.offset) * 4_800.0, ..Stood::default() };
        for (k, (to, held, turned)) in locked.into_iter().enumerate().filter(|(_, (to, ..))| (READ + 40..=end).contains(to)) {
            let turn = f64::from(sum(to, lag).arg()).to_degrees() / whole;
            let by = (turn - turn.round()) * whole;
            let beside = by.abs() > rest.min(whole / 2.0) / 2.0;
            r.locked += u32::from(held);
            r.beside += u32::from(held && beside);
            r.first = r.first.or((held && !beside).then_some(k));
            if turned {
                r.turns.push(r.read.len());
            }
            r.read.push((by, beside, held));
            if beside {
                r.right_from = k + 1;
            }
            (r.ends_beside, r.ends_locked) = (beside, held);
        }
        r.points = points;
        r
    }

    /// The runs of issue #229: 24 beginnings over a quarter of a turn without an offset, and for each
    /// offset, in Hz at 4800 Bd to either side, four.
    fn beginnings(seed: u64, es_n0: f64) -> Vec<(Air, f64)> {
        let air = |hz: f64, k: u64| Air { times: 1.0, offset: hz / 4_800.0, es_n0, seed: seed + k, data: true };
        let still = (0..24).map(|k| (air(0.0, k), k as f64 / 96.0));
        let off = [5.0, 10.0, 15.0, 25.0].into_iter().flat_map(|hz| [hz, -hz]).enumerate();
        still.chain(off.flat_map(|(i, hz)| (0..4).map(move |k| (air(hz, 100 + 4 * i as u64 + k), k as f64 / 16.0)))).collect()
    }

    fn rings(points: u32, code: &str) -> Linear {
        Linear::new(super::super::dvb::apsk(points, code).unwrap(), Pulse::RootRaisedCosine { roll: 0.35, span: 8 }, 8)
    }

    #[test]
    fn only_rings_have_a_place_of_rest_under_the_limit() {
        let of = |t: &Constellation| -> Vec<f64> {
            LinearReceiver::new(&Linear::new(t.clone(), RRC, 8), Loops::default()).unwrap().rests.iter().map(|r| 360.0 * r.turn).collect()
        };
        for m in [2, 4, 8, 16, 32, 64] {
            assert!(of(&Constellation::psk(m, 0.3).unwrap()).is_empty(), "{m}-PSK");
            assert!(of(&Constellation::ask(m, Levels::Bipolar).unwrap()).is_empty(), "{m} levels");
        }
        for m in [4, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096] {
            assert!(of(&Constellation::qam(m).unwrap()).is_empty(), "{m}-QAM");
        }
        for (m, code) in super::super::dvb::every() {
            let got = of(&super::super::dvb::apsk(m, code).unwrap());
            let want: &[f64] = match m {
                16 | 32 => &[22.6, 67.4],
                _ => continue,
            };
            assert!(got.len() == 2 && got.iter().zip(want).all(|(a, b)| (a - b).abs() < 1.0), "{m} {code}: {got:?}");
        }
        // a turn that puts each point on another's place, or almost, is none
        for (m, code, turn) in [(64, "128/180", 22.5), (128, "135/180", 45.0), (256, "116/180", 22.5)] {
            let table = super::super::dvb::apsk(m, code).unwrap();
            assert!(at_turn(&table, turn / 360.0).1 < 2e-5, "{m}");
        }
        // two rings alike but for an eighth of a turn and one point: no part of a turn fits
        let odd = Constellation::from_points(&[(1.0, 0.0), (-1.0, 0.0), (0.0, 2.0), (0.0, -2.0), (3.0, 0.1), (-3.0, 0.0), (0.0, 4.0), (0.0, -4.1)]).unwrap();
        assert!(of(&odd).iter().all(|t| (0.0..360.0).contains(t)));
    }

    /// Issue #229. Without the look for places of rest more than a third of these runs ends beside.
    #[test]
    fn rings_are_not_called_locked_beside_their_places() {
        let jobs: Vec<_> = [300.0, 30.0, 25.0].into_iter().flat_map(|db| beginnings(70_001 + db as u64, db)).collect();
        for (spec, worst) in [(rings(32, "3/4"), 40), (rings(32, "9/10"), 30), (rings(16, "2/3"), 1)] {
            let loops = Loops { carrier: 0.01, ..LIVE_LOOPS };
            let said = of_each(&jobs, |j| [true, false].map(|looks| stood(&spec, loops, j.0, j.1, looks)).to_vec());
            for (pair, j) in said.iter().zip(&jobs) {
                let now = &pair[0];
                assert!(now.beside == 0, "{j:?}: {} of {} readings", now.beside, now.locked);
                // from 10 Hz on this loop does not catch every offset in the time, and did not before
                if j.0.offset.abs() * 4_800.0 < 7.0 {
                    assert!(!now.ends_beside, "{j:?}");
                }
            }
            let ends = [0, 1].map(|k| said.iter().filter(|p| p[k].ends_beside).count());
            assert!(2 * ends[0] < ends[1], "{ends:?}");
            let before = said.iter().filter(|p| p[1].beside > 0).count();
            assert!(before >= worst, "{before} of {}", jobs.len());
        }
    }

    /// Where the loop came to the places by itself it comes to the same ones now, though sooner or later:
    /// while it settles the table may be turned once more.
    #[test]
    fn rings_that_stood_right_settle_on_the_same_points() {
        let spec = rings(32, "3/4");
        let mut same = 0;
        for (k, es_n0) in [300.0, 30.0, 25.0].into_iter().enumerate() {
            for begun in 0..8 {
                let air = Air { times: 1.0, offset: 0.0, es_n0, seed: 90_210 + k as u64, data: true };
                let [now, before] = [true, false].map(|looks| stood(&spec, LIVE_LOOPS, air, f64::from(begun) / 32.0, looks));
                // not a bit changes unless the table is turned
                assert!(now.turned > 0 || now.points == before.points, "{es_n0} dB, begun at {begun}");
                if before.right_from > 40 {
                    continue;
                }
                let (a, b) = (&now.points[4_000..], &before.points[4_000..]);
                // by a quarter of a turn or more of them it may differ: the table looks the same
                let near = |q: C32| a.iter().zip(b).all(|(&x, &y)| (x - y * q).norm_sqr() < 1e-6);
                let quarters = [C32::new(1.0, 0.0), C32::new(0.0, 1.0), C32::new(-1.0, 0.0), C32::new(0.0, -1.0)];
                assert!(quarters.into_iter().any(near), "{es_n0} dB, begun at {begun}");
                same += 1;
            }
        }
        assert!(same >= 5, "{same}");
    }

    /// Every table with rings and some without, as they were received before and are now.
    #[test]
    #[ignore = "a measurement of minutes: cargo test --release -p algoglyph-kernels --lib every_place_of_rest -- --ignored --nocapture"]
    fn every_place_of_rest() {
        let wave = |t: Result<Constellation, _>| Linear::new(t.unwrap(), Pulse::RootRaisedCosine { roll: 0.35, span: 8 }, 8);
        let mut tables: Vec<(String, Linear)> = [16, 32, 64].map(|m| (format!("{m}-QAM"), wave(Constellation::qam(m)))).to_vec();
        for (m, code) in [(16, "2/3"), (16, "9/10"), (32, "3/4"), (32, "5/6"), (32, "9/10"), (64, "128/180"), (64, "7/9"), (64, "132/180"), (128, "135/180"), (256, "116/180")] {
            tables.push((format!("{m}-APSK {code}"), rings(m, code)));
        }
        println!("table | loop, per mille | noise, dB | runs | of them right at the end before, and of these never turned now | ended beside, before and now | with a reading locked beside | the same by over 8 degrees | never locked now of those locked and right before, and the reverse | locked at the end | of the runs right before: symbols to the first right lock, median and worst, before and now; how much later now, median and worst; runs more than 500 later, and sooner | ended beside at 0, 5, 10, 15, 25 Hz, before, now");
        for (name, spec) in &tables {
            let rests: Vec<String> = LinearReceiver::new(spec, LIVE_LOOPS).unwrap().rests.iter().map(|r| format!("{:.1}", 360.0 * r.turn)).collect();
            println!("{name}: rests at {rests:?}");
            for carrier in [0.01, 0.025, 0.05] {
                for db in [300.0, 30.0, 25.0, 20.0] {
                    // where a count is small, more of them
                    let rounds = if (name.starts_with("16-APSK") && carrier == 0.01) || name.starts_with("32-APSK 3/4") { 8 } else { 1 };
                    let jobs: Vec<_> = (0..rounds).flat_map(|k| beginnings(first_seed() + 1_000 * db as u64 + 1_000_000 * k, db)).collect();
                    let said = of_each(&jobs, |j| {
                        let pair = [false, true].map(|looks| stood(spec, Loops { carrier, ..LIVE_LOOPS }, j.0, j.1, looks));
                        pair.map(|p| Stood { points: Vec::new(), ..p }).to_vec()
                    });
                    let both = |what: fn(&Stood) -> bool| [0, 1].map(|k| said.iter().filter(|s| what(&s[k])).count());
                    let ends = |mut v: Vec<i64>| {
                        v.sort_unstable();
                        (v.get(v.len() / 2).copied().unwrap_or(-1), v.last().copied().unwrap_or(-1))
                    };
                    let right = || said.iter().filter(|s| !s[0].ends_beside).filter_map(|s| Some((s[0].first? as i64 * 50, s[1].first.map_or(6_000, |n| n as i64 * 50))));
                    let first = [ends(right().map(|f| f.0).collect()), ends(right().map(|f| f.1).collect()), ends(right().map(|f| f.1 - f.0).collect())];
                    let over = [0, 1].map(|k| said.iter().filter(|s| s[k].read.iter().any(|r| r.2 && r.0.abs() > 8.0)).count());
                    let held = |s: &Stood| !s.ends_beside && s.first.is_some();
                    let lost: Vec<_> = said.iter().zip(&jobs).filter(|(s, _)| held(&s[0]) && s[1].first.is_none()).collect();
                    let won = said.iter().filter(|s| s[0].first.is_none() && held(&s[1])).count();
                    for (s, j) in &lost {
                        println!("  lost: {:.0} Hz, begun at {:.3}: locked at {:?} before; now {} readings with a turn back, the carrier {:.1} Hz astray, {:.1} degrees at the end", j.0.offset * 4_800.0, j.1, s[0].first.map(|n| 50 * n), s[1].turned, s[1].astray_hz, s[1].read.last().unwrap().0);
                    }
                    let far = [right().filter(|f| f.1 > f.0 + 500).count(), right().filter(|f| f.0 > f.1 + 500).count()];
                    let at = [0, 1].map(|k| [0.0, 5.0, 10.0, 15.0, 25.0].map(|hz: f64| said.iter().zip(&jobs).filter(|(s, j)| s[k].ends_beside && (j.0.offset.abs() * 4_800.0 - hz).abs() < 0.1).count()));
                    for (s, j) in said.iter().zip(&jobs).filter(|(s, _)| rounds > 1 && s[0].beside + s[1].beside > 0) {
                        let some: Vec<_> = s[0].read.iter().zip(&s[1].read).enumerate().filter(|(_, (a, b))| (a.1 && a.2) || (b.1 && b.2)).map(|(k, (a, b))| (50 * k, a, b)).collect();
                        println!("  {:.0} Hz, begun at {}: symbol, before, now (degrees, beside, locked): {some:?}", j.0.offset * 4_800.0, j.1);
                    }
                    let never = [said.iter().filter(|s| !s[0].ends_beside).count(), said.iter().filter(|s| !s[0].ends_beside && s[1].turned == 0).count()];
                    println!("{name} | {} | {db} | {} | {never:?} | {:?} | {:?} | {over:?} | [{}, {won}] | {:?} | {first:?} {far:?} | {at:?}", carrier * 1e3, jobs.len(), both(|s| s.ends_beside), both(|s| s.beside > 0), lost.len(), both(|s| s.ends_locked));
                }
            }
        }
    }
}
