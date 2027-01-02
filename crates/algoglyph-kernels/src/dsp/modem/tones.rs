//! Which of two tones sounds: the sound of a receiver in, a soft value for every sample out, for
//! [`super::clock::SymbolClock`] to read. Each tone is correlated over one symbol, whatever its phase,
//! so it needs neither the phase nor the frequency to the hertz. Two tones less than a whole turn
//! apart in a symbol leak into each other's correlation; how much is known, and is taken out.
//!
//! A receiver's de-emphasis and a sender's pre-emphasis leave one tone louder than the other, by 6 dB
//! and more on the air. So each tone is weighed by its own level, held from its loudest moments.

use core::f64::consts::TAU;

/// How long a tone's level is remembered, in symbols.
const MEMORY: f64 = 60.0;
/// The quieter tone is raised by no more than this: past it, it is not there.
const MOST: f64 = 8.0;

#[derive(Clone, Debug)]
struct Tone {
    turn: (f64, f64),
    at: (f64, f64),
    /// The products of the last symbol, and their sum.
    kept: Vec<(f64, f64)>,
    sum: (f64, f64),
    level: f64,
}

impl Tone {
    fn new(hz: f64, rate: f64, n: usize) -> Self {
        let step = TAU * hz / rate;
        Self { turn: (step.cos(), -step.sin()), at: (1.0, 0.0), kept: vec![(0.0, 0.0); n], sum: (0.0, 0.0), level: 0.0 }
    }

    /// Takes one sample; answers the turn it was correlated with.
    fn next(&mut self, v: f64, i: usize) -> (f64, f64) {
        let now = self.at;
        let new = (v * now.0, v * now.1);
        let old = core::mem::replace(&mut self.kept[i], new);
        self.sum = (self.sum.0 + new.0 - old.0, self.sum.1 + new.1 - old.1);
        self.at = (self.at.0 * self.turn.0 - self.at.1 * self.turn.1, self.at.0 * self.turn.1 + self.at.1 * self.turn.0);
        if i == 0 {
            // rounding would let the phasor grow and the sum drift over hours: both begin anew once a symbol
            let r = self.at.0.hypot(self.at.1);
            self.at = (self.at.0 / r, self.at.1 / r);
            self.sum = self.kept.iter().fold((0.0, 0.0), |a, b| (a.0 + b.0, a.1 + b.1));
        }
        now
    }

    /// How loud the tone is of itself, `leak` being what the other one put into it, against its level.
    fn size(&mut self, leak: (f64, f64), fade: f64) -> f64 {
        let size = f64::hypot(self.sum.0 - leak.0, self.sum.1 - leak.1);
        self.level = size.max(self.level * fade);
        size
    }
}

#[derive(Clone, Debug)]
pub struct TonePair {
    mark: Tone,
    space: Tone,
    i: usize,
    fade: f64,
    /// What a tone of 1 at the space gives in the mark's correlation, but for the turn both stand at.
    leak: (f64, f64),
}

impl TonePair {
    /// The tones in Hz at `rate` samples and `baud` symbols a second. `None` when a symbol has fewer
    /// than 8 samples, or a tone does not lie between 0 and half the rate, or the two are too close.
    pub fn new(mark: f64, space: f64, baud: f64, rate: f64) -> Option<Self> {
        let n = (rate / baud).round();
        let heard = mark > 0.0 && space > 0.0 && mark.max(space) < rate / 2.0;
        if !((8.0..=1e5).contains(&n) && heard) {
            return None;
        }
        let n = n as usize;
        let step = TAU * (mark - space) / rate;
        let sum = (0..n).fold((0.0, 0.0), |a, k| (a.0 + (step * k as f64).cos(), a.1 + (step * k as f64).sin()));
        let leak = (sum.0 / n as f64, sum.1 / n as f64);
        if leak.0.hypot(leak.1) > 0.8 {
            return None;
        }
        Some(Self { mark: Tone::new(mark, rate, n), space: Tone::new(space, rate, n), i: 0, fade: (-1.0 / (MEMORY * n as f64)).exp(), leak })
    }

    /// Append a soft value for each sample: positive for mark, about 1 where a clean symbol
    /// is whole, and down to a half for the quieter of two tones 10 dB apart.
    pub fn process(&mut self, sound: &[f32], out: &mut Vec<f32>) {
        for &v in sound {
            let v = if v.is_finite() { f64::from(v) } else { 0.0 };
            let (a, b) = (self.mark.next(v, self.i), self.space.next(v, self.i));
            // the turn of the mark against the space at this sample, times the leak
            let turn = (a.0 * b.0 + a.1 * b.1, a.1 * b.0 - a.0 * b.1);
            let g = (turn.0 * self.leak.0 - turn.1 * self.leak.1, turn.0 * self.leak.1 + turn.1 * self.leak.0);
            let (x, y) = (self.mark.sum, self.space.sum);
            let m = self.mark.size((g.0 * y.0 - g.1 * y.1, g.0 * y.1 + g.1 * y.0), self.fade);
            let s = self.space.size((g.0 * x.0 + g.1 * x.1, g.0 * x.1 - g.1 * x.0), self.fade);
            self.i = (self.i + 1) % self.mark.kept.len();
            let loud = self.mark.level.max(self.space.level);
            if loud <= 1e-9 {
                out.push(0.0);
                continue;
            }
            let part = |size: f64, level: f64| size / level.max(loud / MOST);
            out.push((part(m, self.mark.level) - part(s, self.space.level)) as f32);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::clock::SymbolClock;
    use super::*;

    const RATE: f64 = 48_000.0;

    fn random(seed: &mut u32) -> f64 {
        *seed ^= *seed << 13;
        *seed ^= *seed >> 17;
        *seed ^= *seed << 5;
        f64::from(*seed) / 4_294_967_296.0
    }
    fn normal(seed: &mut u32) -> f64 {
        (-2.0 * random(seed).max(1e-300).ln()).sqrt() * (TAU * random(seed)).cos()
    }

    /// Tones of continuous phase, each with its loudness, and noise of `sigma`. Written apart from
    /// the modulator of this library, so the two cannot share a mistake.
    fn sound(bits: &[bool], tones: [f64; 2], baud: f64, loud: [f64; 2], sigma: f64, seed: &mut u32) -> Vec<f32> {
        let (mut phase, mut out) = (1.0f64, Vec::new());
        for i in 0..(bits.len() as f64 * RATE / baud) as usize {
            let k = usize::from(!bits[((i as f64 * baud / RATE) as usize).min(bits.len() - 1)]);
            phase = (phase + TAU * tones[k] / RATE) % TAU;
            out.push((loud[k] * phase.sin() + sigma * normal(seed)) as f32);
        }
        out
    }

    fn read(sound: &[f32], tones: [f64; 2], baud: f64) -> (Vec<f32>, bool) {
        let (mut soft, mut bits) = (Vec::new(), Vec::new());
        TonePair::new(tones[0], tones[1], baud, RATE).unwrap().process(sound, &mut soft);
        let mut clock = SymbolClock::new(RATE / baud).unwrap();
        clock.process(&soft, &mut bits);
        (bits, clock.locked())
    }

    /// The first hundred symbols are left out; a symbol may come out up to three later than it went in.
    fn share_wrong(sent: &[bool], got: &[f32]) -> f64 {
        let n = got.len() - 100;
        let wrong = |late: usize| (100..got.len()).filter(|i| sent[i - late] != (got[*i] > 0.0)).count();
        (0..4).map(wrong).min().unwrap() as f64 / n as f64
    }

    #[test]
    fn packet_tones_are_read_even_where_one_is_far_quieter() {
        let mut seed = 5;
        for (tones, baud) in [([1200.0, 2200.0], 1200.0), ([1600.0, 1800.0], 300.0)] {
            let sent: Vec<bool> = (0..3000).map(|_| random(&mut seed) > 0.5).collect();
            for loud in [[0.5, 0.5], [0.5, 0.17], [0.17, 0.5], [0.001, 0.001]] {
                let (got, held) = read(&sound(&sent, tones, baud, loud, 0.0, &mut seed), tones, baud);
                assert!(held, "{tones:?} {loud:?}");
                assert_eq!(share_wrong(&sent, &got), 0.0, "{tones:?} {loud:?}");
                let clean = got[200..].iter().map(|v| v.abs()).sum::<f32>() / (got.len() - 200) as f32;
                assert!((0.65..=1.1).contains(&clean), "{tones:?} {loud:?}: a clean symbol reads {clean}");
            }
        }
    }

    /// Symbols of two levels keep to about one size at any rate, so their size alone called nearly every one of
    /// these held.
    #[test]
    fn a_wrong_symbol_rate_is_not_called_held() {
        let (mut seed, tones) = (9, [1200.0, 2200.0]);
        for (sent, told) in [(1200.0, 1150.0), (1200.0, 1000.0), (1200.0, 800.0), (1200.0, 600.0), (1200.0, 400.0), (1150.0, 1200.0), (1000.0, 1200.0), (800.0, 1200.0), (600.0, 1200.0), (300.0, 1200.0)] {
            let bits: Vec<bool> = (0..2000).map(|_| random(&mut seed) > 0.5).collect();
            let (mut soft, mut clock) = (Vec::new(), SymbolClock::new(RATE / told).unwrap());
            TonePair::new(tones[0], tones[1], told, RATE).unwrap().process(&sound(&bits, tones, sent, [0.5, 0.5], 0.0, &mut seed), &mut soft);
            for (i, symbol) in soft.chunks((RATE / told) as usize).enumerate() {
                clock.process(symbol, &mut Vec::new());
                assert!(i < 200 || !clock.locked(), "{sent} Bd told as {told} is held after {i} symbols");
            }
        }
    }

    /// Two orthogonal tones without their phase: half of exp(-Eb/2N0) is the least a receiver can err.
    #[test]
    fn errors_stay_near_theory() {
        let (mut seed, tones, baud) = (11, [1200.0, 2400.0], 1200.0);
        let sent: Vec<bool> = (0..60_000).map(|_| random(&mut seed) > 0.5).collect();
        for db in [6.0f64, 8.0, 10.0] {
            let ebn0 = 10f64.powf(db / 10.0);
            // a sine of 1 has the power 1/2; noise of variance s^2 over half the rate has N0 = 2 s^2 / rate
            let sigma = (0.5 / baud / ebn0 * RATE / 2.0).sqrt();
            let (got, _) = read(&sound(&sent, tones, baud, [1.0, 1.0], sigma, &mut seed), tones, baud);
            let wrong = share_wrong(&sent, &got);
            // how many dB the same errors would need less in theory
            let loss = db - 10.0 * (2.0 * (0.5 / wrong.max(1e-9)).ln()).log10();
            println!("Eb/N0 {db} dB: {wrong:.5} wrong, theory {:.5}, {loss:.2} dB from it", 0.5 * (-ebn0 / 2.0).exp());
            assert!((-0.3..=1.5).contains(&loss), "{db} dB: {wrong}, {loss} dB from theory");
        }
    }

    #[test]
    fn silence_a_broken_sample_and_tones_it_cannot_tell_apart() {
        let mut out = Vec::new();
        let mut pair = TonePair::new(1200.0, 2200.0, 1200.0, RATE).unwrap();
        pair.process(&[0.0, f32::NAN, f32::INFINITY], &mut out);
        assert_eq!(out, [0.0; 3]);
        for (m, s, b) in [(1200.0, 1210.0, 1200.0), (0.0, 2200.0, 1200.0), (1200.0, 24_000.0, 1200.0), (1200.0, 2200.0, 9600.0), (1200.0, 2200.0, f64::NAN)] {
            assert!(TonePair::new(m, s, b, RATE).is_none(), "{m} {s} {b}");
        }
    }
}
