//! The symbol clock of a two-level signal: a soft value for every sample in, one for every symbol
//! out, at the moment the symbol is whole. It knows nothing of tones, so AFSK and FSK share it.
//!
//! A soft bit is positive for mark and negative for space, 1 for a clean symbol. The value handed in
//! is taken to be smoothed over one symbol already. Between two symbols that differ it then crosses
//! zero halfway, so what it reads there says how early or late the clock is. That is asked once a
//! symbol and measured against the step between the two: noise that touches zero in between is not
//! heard, and a weak symbol moves the clock no more than it is worth.
//!
//! The clock is held when the symbols keep to one size. The square of their mean size over the mean of
//! their squares is 1 for clean symbols, 2/pi for noise, and about a half when they are read in between.

/// The share of an error taken into the phase before the clock is held, and after.
const SEEK: f64 = 0.20;
const HOLD: f64 = 0.04;
/// The share taken into the rate, and how far the rate may lie from the one told.
const DRIFT: f64 = 0.0008;
const REACH: f64 = 0.01;
/// Of each new symbol in the two means, and how even the symbols must be to hold and to keep the clock.
const MEAN: f64 = 1.0 / 48.0;
const HELD: f64 = 0.84;
const LOST: f64 = 0.74;
/// Symbols read before the clock may be held.
const FIRST: u32 = 24;
/// Symbols without a change after which the clock is given up, whatever was held.
const SILENT: u32 = 64;

#[derive(Clone, Debug)]
pub struct SymbolClock {
    /// Symbols a sample: as told, and as followed.
    told: f64,
    step: f64,
    /// Where in its symbol the last sample lay, 0 to 1; a symbol is read when it passes 1.
    phase: f64,
    last: f32,
    /// What was read halfway into this symbol, and the symbol before it.
    middle: f32,
    before: f32,
    /// The means of the symbols' size and of its square, and how many went into them.
    size: f64,
    square: f64,
    read: u32,
    /// Symbols since the last change.
    same: u32,
    locked: bool,
}

impl SymbolClock {
    /// `sps` samples a symbol, 4 or more, not necessarily whole. `None` for anything else.
    pub fn new(sps: f64) -> Option<Self> {
        if !(4.0..=1e6).contains(&sps) {
            return None;
        }
        let told = 1.0 / sps;
        Some(Self { told, step: told, phase: 0.0, last: 0.0, middle: 0.0, before: 0.0, size: 0.0, square: 0.0, read: 0, same: 0, locked: false })
    }

    /// Whether symbols are being read, and not noise or a single tone.
    pub fn locked(&self) -> bool {
        self.locked
    }

    /// Samples a symbol, as followed.
    pub fn sps(&self) -> f64 {
        1.0 / self.step
    }

    /// Append the soft bit of every symbol that `soft` completes.
    pub fn process(&mut self, soft: &[f32], out: &mut Vec<f32>) {
        for &v in soft {
            let v = if v.is_finite() { v } else { 0.0 };
            let was = self.phase;
            self.phase += self.step;
            // the value on the line between the two samples, where the phase passed `mark`
            let at = |mark: f64| self.last + (v - self.last) * ((mark - was) / self.step).clamp(0.0, 1.0) as f32;
            if was < 0.5 && self.phase >= 0.5 {
                self.middle = at(0.5);
            }
            if self.phase >= 1.0 {
                let whole = at(1.0);
                self.phase -= 1.0;
                out.push(whole);
                self.turn(whole);
            }
            self.last = v;
        }
    }

    fn weigh(&mut self, size: f64) {
        self.read = self.read.saturating_add(1);
        let share = MEAN.max(1.0 / f64::from(self.read));
        self.size += (size - self.size) * share;
        self.square += (size * size - self.square) * share;
        let even = self.size * self.size / self.square.max(1e-30);
        self.locked = self.read >= FIRST && even > if self.locked { LOST } else { HELD };
    }

    /// One symbol read: how far off the clock is, where it differs from the one before.
    fn turn(&mut self, now: f32) {
        let (before, jump) = (self.before, f64::from(now) - f64::from(self.before));
        self.before = now;
        self.weigh(f64::from(now).abs());
        if before * now >= 0.0 {
            self.same += 1;
            if self.same >= SILENT {
                (self.locked, self.read, self.step) = (false, 0, self.told);
            }
            return;
        }
        self.same = 0;
        // on the straight line from one to the other, over one symbol, zero lay this far before the reading: it was late
        let off = (f64::from(self.middle) - f64::from(now + before) / 2.0) / jump;
        let off = off.clamp(-0.5, 0.5);
        let worth = (jump.abs() / 2.0).min(1.0);
        self.phase += off * worth * if self.locked { HOLD } else { SEEK };
        // late each time: the symbols are shorter than thought
        let span = self.told * REACH;
        self.step = (self.step + off * worth * self.told * DRIFT).clamp(self.told - span, self.told + span);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Bits as the clock gets them: each a level, smoothed over one symbol, `sps` samples a symbol.
    fn line(bits: &[bool], sps: f64, start: f64) -> Vec<f32> {
        let n = ((bits.len() as f64 - 1.0) * sps - start) as usize;
        let level = |s: f64| if bits[(s.max(0.0) as usize).min(bits.len() - 1)] { 1.0 } else { -1.0 };
        (0..n)
            .map(|i| {
                let end = (i as f64 + start) / sps + 1.0;
                let share = end.fract();
                (level(end) * share + level(end - 1.0) * (1.0 - share)) as f32
            })
            .collect()
    }

    fn noise(seed: &mut u32) -> f32 {
        let mut sum = 0.0;
        for _ in 0..12 {
            *seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            sum += (*seed >> 8) as f32 / 16_777_216.0;
        }
        sum - 6.0
    }

    fn data(n: usize) -> Vec<bool> {
        let mut s = 0x02f6_e2b1u32;
        (0..n)
            .map(|_| {
                s ^= s << 13;
                s ^= s >> 17;
                s ^= s << 5;
                s & 1 == 1
            })
            .collect()
    }

    /// The fewest errors over the shifts a start may have, the first `skip` symbols left out.
    fn errors(sent: &[bool], got: &[f32], skip: usize) -> usize {
        (0..4)
            .map(|d| got.iter().enumerate().skip(skip).filter(|(i, v)| sent.get(i + d).is_some_and(|b| *b != (**v > 0.0))).count())
            .min()
            .unwrap()
    }

    #[test]
    fn symbols_come_back_from_any_start_and_a_rate_a_half_per_cent_off() {
        let sent = data(4000);
        for sps in [40.0, 36.75, 6.4] {
            for start in [0.0, 0.3, 0.5, 0.8] {
                for off in [0.995, 1.0, 1.005] {
                    let mut clock = SymbolClock::new(sps).unwrap();
                    let mut got = Vec::new();
                    clock.process(&line(&sent, sps * off, start * sps), &mut got);
                    assert!(clock.locked(), "{sps} {start} {off}");
                    assert!((clock.sps() / (sps * off) - 1.0).abs() < 0.003, "{sps} {start} {off}: {}", clock.sps());
                    assert_eq!(errors(&sent, &got, 40), 0, "{sps} {start} {off}");
                    let clean = got[400..].iter().map(|v| v.abs()).sum::<f32>() / (got.len() - 400) as f32;
                    assert!((0.9..=1.0).contains(&clean), "{sps} {start} {off}: a clean symbol reads {clean}");
                }
            }
        }
    }

    #[test]
    fn noise_and_silence_hold_nothing_and_what_was_held_is_given_up() {
        let (mut clock, mut seed) = (SymbolClock::new(40.0).unwrap(), 7);
        // noise smoothed over a symbol, as a receiver's correlators give it
        let raw: Vec<f32> = (0..400_000).map(|_| noise(&mut seed)).collect();
        let soft: Vec<f32> = raw.windows(40).map(|w| w.iter().sum::<f32>() / 40.0).collect();
        let mut held = 0;
        for part in soft.chunks(400) {
            clock.process(part, &mut Vec::new());
            held += usize::from(clock.locked());
        }
        assert!(held < soft.len() / 400 / 20, "noise was held in {held} of {} looks", soft.len() / 400);
        clock.process(&line(&data(400), 40.0, 0.0), &mut Vec::new());
        assert!(clock.locked());
        clock.process(&[0.0; 40 * 70], &mut Vec::new());
        assert!(!clock.locked(), "silence");
    }

    #[test]
    fn pieces_of_any_length_give_the_same() {
        let soft = line(&data(500), 36.75, 11.0);
        let (mut whole, mut parts) = (Vec::new(), Vec::new());
        SymbolClock::new(36.75).unwrap().process(&soft, &mut whole);
        let mut clock = SymbolClock::new(36.75).unwrap();
        for part in soft.chunks(17) {
            clock.process(part, &mut parts);
        }
        assert_eq!(whole, parts);
    }

    #[test]
    fn a_rate_it_cannot_follow_is_refused_and_a_broken_sample_is_silence() {
        assert!([3.9, 0.0, -1.0, f64::NAN, f64::INFINITY].iter().all(|s| SymbolClock::new(*s).is_none()));
        let mut clock = SymbolClock::new(8.0).unwrap();
        let mut out = Vec::new();
        clock.process(&[f32::NAN, f32::INFINITY, 1.0, -1.0, 1.0, -1.0, 0.5, 0.5, 0.5, 0.5], &mut out);
        assert!(out.iter().all(|v| v.is_finite()));
    }
}
