//! Squelch: silence while nobody transmits, decided from the noise above the voice.
//!
//! A detector without a carrier puts out noise far above the voice band; a carrier quiets it. How
//! far it is quieted, against what the same detector gives of noise alone behind the same filter,
//! says whether somebody is there. The reading needs no level: the radio's gain and the band's
//! noise leave it as it is: an FM detector has none in its output, and an AM envelope is read
//! against the power of its own frame.
//!
//! [`Squelch`] measures every [`FRAME_S`], keeps the sound back [`AHEAD`] frames, so a gate that
//! opens has not cut the first syllable, and fades over a frame, so it does not click. What decides
//! is a [`Gate`]: [`SquelchRules`] with two levels and a hang, or anything else, a closure
//! included, that looks at what was [`Heard`]. See it work:
//! `cargo run -p algoglyph-kernels --example squelch`.
//!
//! ```
//! use algoglyph_kernels::dsp::narrow::NfmReceiver;
//! use algoglyph_kernels::dsp::squelch::{Gate, Heard, SquelchRules};
//! use algoglyph_kernels::dsp::synth::add_noise;
//! use algoglyph_kernels::dsp::C32;
//!
//! let mut radio = NfmReceiver::new(2_000_000, 0.0, 6_000.0, 2_500.0, 3_500.0).unwrap();
//! radio.set_squelch(Some(SquelchRules::default()));
//! let mut iq = vec![C32::default(); 400_000];
//! add_noise(&mut iq, -40.0, 1);
//!
//! // nobody transmits: silence, not hiss
//! let mut audio = Vec::new();
//! radio.process(&iq, &mut audio);
//! assert!(audio.iter().all(|v| v.abs() < 1e-3));
//!
//! // a rule of your own in its place: ask the usual one, log what it saw, then overrule it
//! let mut usual = SquelchRules::default();
//! let mut seen = Vec::new();
//! radio.process_by(&iq, &mut audio, &mut |heard: &Heard| {
//!     seen.push(heard.noise_db);
//!     usual.open(heard) || heard.level_db > -80.0
//! });
//! assert!(seen.len() >= 19 && audio.iter().any(|v| v.abs() > 0.1));
//! ```
use super::decim::Decimator;
use super::fir::windowed_sinc;
use super::narrow::NARROW_RATE;
use super::synth::add_noise;
use super::window::kaiser_beta;
use super::C32;

/// How often the gate is asked, in seconds.
pub const FRAME_S: f64 = 0.01;
/// How many frames the sound waits for the gate.
pub const AHEAD: usize = 3;
pub(super) const FRAME: usize = (NARROW_RATE as f64 * FRAME_S) as usize;
/// Voice ends below this; the band the noise is read in starts here or higher.
const VOICE_HZ: f64 = 3_600.0;
const BAND_HZ: f64 = 3_000.0;
const TAPS: usize = 129;
/// The readings are averaged over this many frames.
const SMOOTH: f64 = 2.0;

/// What a gate is told of one frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Heard {
    /// The noise above the voice, in dB from what an empty channel gives: about 0 with nobody
    /// there, the lower the clearer the signal.
    pub noise_db: f32,
    /// The channel's power, dBFS.
    pub level_db: f32,
    /// Whether the squelch is open now, the hang included.
    pub open: bool,
    /// The CTCSS tone under the voice, where the receiver looks for one.
    pub tone_hz: Option<f32>,
}

/// What decides whether a frame is let through. A closure of the same argument is one.
pub trait Gate {
    fn open(&mut self, heard: &Heard) -> bool;
}

impl<F: FnMut(&Heard) -> bool> Gate for F {
    fn open(&mut self, heard: &Heard) -> bool {
        self(heard)
    }
}

/// The usual gate: opens where the noise is quieted by `open_db`, and closes once it is quieted by
/// less than `close_db`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SquelchRules {
    /// The quieting that opens, dB, above `close_db` and at most 40. The usual 6 dB is reached by an
    /// FM carrier 6 dB above the noise of 12 kHz, but by an AM carrier only 10 dB above it: see
    /// [`SquelchRules::AM`].
    pub open_db: f32,
    /// The quieting below which it closes, dB, above 0.
    pub close_db: f32,
    /// How long it stays open after the gate last said so, seconds, 0 to 10; held for every gate.
    pub hang_s: f32,
}

impl Default for SquelchRules {
    fn default() -> Self {
        Self { open_db: 6.0, close_db: 4.0, hang_s: 0.25 }
    }
}

impl SquelchRules {
    /// For AM, whose noise a carrier quiets more slowly: opens to one 6 to 7 dB above the noise of
    /// 12 kHz. Neither these nor the usual ones opened once in ten minutes of noise.
    pub const AM: Self = Self { open_db: 3.5, close_db: 2.5, hang_s: 0.25 };

    fn fit(&self) -> bool {
        self.close_db > 0.0
            && self.open_db > self.close_db
            && self.open_db <= 40.0
            && (0.0..=10.0).contains(&self.hang_s)
    }
}

/// The gate a squelch asks when no other is given: what is forced, else its rules.
#[derive(Clone, Copy, Debug, Default)]
pub(super) struct Own {
    pub rules: SquelchRules,
    pub forced: Option<bool>,
}

impl Gate for Own {
    fn open(&mut self, heard: &Heard) -> bool {
        self.forced.unwrap_or_else(|| self.rules.open(heard))
    }
}

impl Gate for SquelchRules {
    fn open(&mut self, heard: &Heard) -> bool {
        -heard.noise_db >= if heard.open { self.close_db } else { self.open_db }
    }
}

/// The squelch of one receiver, between its detector and its audio filter.
#[derive(Clone, Debug)]
pub struct Squelch {
    pub rules: SquelchRules,
    /// Open or shut whatever the rules say, for a host or a script that decides by itself; a gate
    /// given to `process_by` is asked all the same.
    pub forced: Option<bool>,
    band: Decimator<f32>,
    /// The reading is a level, to be held against the channel's power.
    relative: bool,
    /// The power an empty channel gives in the band.
    empty: f64,
    /// Smoothed power in the band; negative before the first frame.
    noise: f64,
    /// The frames of sound kept back, oldest first, then the one being filled.
    kept: Vec<f32>,
    high: Vec<f32>,
    power: f64,
    level: f64,
    left: u32,
    gain: f32,
    heard: Heard,
}

impl Squelch {
    /// For a detector behind a channel filter that passes `pass` Hz either side; `filter`
    /// and `detect` run on noise tell what an empty channel sounds like. `relative` where the
    /// detector's reading grows with the channel's level (an envelope). `None` for rules out of
    /// range.
    pub fn new(
        rules: SquelchRules,
        pass: f64,
        relative: bool,
        mut filter: Decimator<C32>,
        detect: impl FnOnce(&[C32]) -> Vec<f32>,
    ) -> Option<Self> {
        if !rules.fit() {
            return None;
        }
        let low = VOICE_HZ.max(0.7 * pass);
        let rate = f64::from(NARROW_RATE);
        let beta = kaiser_beta(60.0);
        let cut = |hz: f64| windowed_sinc(TAPS, hz / rate, beta);
        let taps: Vec<f32> = cut(low + BAND_HZ).iter().zip(cut(low)).map(|(a, b)| a - b).collect();
        let mut band = Decimator::new(&taps, 1);
        let mut iq = vec![C32::default(); NARROW_RATE as usize / 2];
        add_noise(&mut iq, 0.0, 1);
        let (mut channel, mut high) = (Vec::new(), Vec::new());
        filter.process(&iq, &mut channel);
        band.process(&detect(&channel), &mut high);
        let from = high.len() / 4;
        let of = (high.len() - from) as f64;
        let power = high[from..].iter().map(|v| f64::from(*v).powi(2)).sum::<f64>() / of;
        let level = channel[from..].iter().map(|v| f64::from(v.norm_sqr())).sum::<f64>() / of;
        let empty = if relative { power / level.max(1e-30) } else { power };
        band.reset();
        Some(Self {
            rules,
            forced: None,
            band,
            relative,
            empty: empty.max(1e-30),
            noise: -1.0,
            kept: vec![0.0; AHEAD * FRAME],
            high: Vec::new(),
            power: 0.0,
            level: 0.0,
            left: 0,
            gain: 0.0,
            heard: Heard { noise_db: 0.0, level_db: -120.0, open: false, tone_hz: None },
        })
    }

    /// The tone the gate is told of from now on.
    pub(super) fn set_tone(&mut self, tone_hz: Option<f32>) {
        self.heard.tone_hz = tone_hz;
    }

    /// What the last whole frame gave, and whether the squelch is open.
    pub fn heard(&self) -> Heard {
        self.heard
    }

    /// The sound of a channel, one value for each of its samples, let through or silenced into
    /// `out` as `gate` says of `reading`, the detector's own output. As many values come out as
    /// whole frames went in.
    pub fn process(
        &mut self,
        channel: &[C32],
        reading: &[f32],
        sound: &[f32],
        gate: &mut dyn Gate,
        out: &mut Vec<f32>,
    ) {
        self.high.clear();
        self.band.process(reading, &mut self.high);
        for ((c, s), h) in channel.iter().zip(sound).zip(&self.high) {
            self.kept.push(*s);
            self.power += f64::from(*h).powi(2);
            self.level += f64::from(c.norm_sqr());
            if self.kept.len() < (AHEAD + 1) * FRAME {
                continue;
            }
            let n = FRAME as f64;
            let level = core::mem::take(&mut self.level) / n;
            let power = core::mem::take(&mut self.power) / n;
            let now = if self.relative { power / level.max(1e-30) } else { power };
            self.noise = if self.noise < 0.0 { now } else { self.noise + (now - self.noise) / SMOOTH };
            self.heard.noise_db = (10.0 * (self.noise / self.empty).max(1e-12).log10()) as f32;
            self.heard.level_db = (10.0 * (level + 1e-12).log10()) as f32;
            if gate.open(&self.heard) {
                self.left = (f64::from(self.rules.hang_s) / FRAME_S).round() as u32 + 1;
            }
            self.heard.open = self.left > 0;
            self.left = self.left.saturating_sub(1);
            let to = if self.heard.open { 1.0 } else { 0.0 };
            let step = (to - self.gain) / FRAME as f32;
            out.extend(self.kept.drain(..FRAME).enumerate().map(|(i, v)| v * (self.gain + step * (i + 1) as f32)));
            self.gain = to;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::narrow::{AmReceiver, NfmReceiver};
    use super::super::synth;
    use super::*;

    const RATE: u32 = 400_000;

    /// Seconds of a band: noise of `noise_db` in the whole rate, and a carrier `cn` dB above the
    /// noise of a 12 kHz channel from `from` to `to`, sending a 1 kHz tone.
    fn band(am: bool, cn: f64, seconds: f64, (from, to): (f64, f64), noise_db: f64, seed: u64) -> Vec<C32> {
        let fs = f64::from(RATE);
        let n = (seconds * fs) as usize;
        let level = noise_db + 10.0 * (12_000.0 / fs).log10() + cn;
        let tone = synth::tones(&[1_000.0], 1.0, fs, n);
        let mut iq = if am { synth::am(&tone, fs, 0.0, 0.6, level) } else { synth::fm(&tone, fs, 0.0, 2_500.0, level) };
        for (i, v) in iq.iter_mut().enumerate() {
            let t = i as f64 / fs;
            if t < from || t >= to {
                *v = C32::default();
            }
        }
        add_noise(&mut iq, noise_db, seed);
        iq
    }

    enum Radio {
        Nfm(NfmReceiver),
        Am(AmReceiver),
    }
    impl Radio {
        fn new(am: bool, width: f64) -> Self {
            let rules = Some(SquelchRules::default());
            if am {
                let mut r = AmReceiver::new(RATE, 0.0, width).unwrap();
                assert!(r.set_squelch(Some(SquelchRules::AM)));
                Radio::Am(r)
            } else {
                let mut r = NfmReceiver::new(RATE, 0.0, width / 2.0, 2_500.0, 3_500.0).unwrap();
                assert!(r.set_squelch(rules));
                Radio::Nfm(r)
            }
        }
        fn hear(&mut self, iq: &[C32], gate: &mut dyn Gate) -> Vec<f32> {
            let mut out = Vec::new();
            for c in iq.chunks(65_536) {
                match self {
                    Radio::Nfm(r) => r.process_by(c, &mut out, gate),
                    Radio::Am(r) => r.process_by(c, &mut out, gate),
                }
            }
            out
        }
    }

    /// The openings the usual gate gives in `iq`: when each frame's squelch was open, by frame.
    fn openings(am: bool, width: f64, iq: &[C32]) -> Vec<bool> {
        openings_by(if am { SquelchRules::AM } else { SquelchRules::default() }, am, width, iq)
    }

    fn openings_by(mut rules: SquelchRules, am: bool, width: f64, iq: &[C32]) -> Vec<bool> {
        let mut open = Vec::new();
        Radio::new(am, width).hear(iq, &mut |h: &Heard| {
            open.push(h.open);
            rules.open(h)
        });
        open
    }

    #[test]
    fn an_empty_channel_stays_silent_whatever_its_level_and_width() {
        for (am, width) in [(false, 4_000.0), (false, 12_000.0), (false, 16_000.0), (true, 2_000.0), (true, 10_000.0), (true, 16_000.0)] {
            for noise_db in [-70.0, -20.0] {
                let mut readings = Vec::new();
                let iq = band(am, -200.0, 4.0, (0.0, 0.0), noise_db, 3);
                let mut rules = if am { SquelchRules::AM } else { SquelchRules::default() };
                let y = Radio::new(am, width).hear(&iq, &mut |h: &Heard| {
                    readings.push(h.noise_db);
                    rules.open(h)
                });
                // the first frames hold the filters filling
                let r = &readings[10..];
                let (low, mean) = (r.iter().copied().fold(9.0, f32::min), r.iter().sum::<f32>() / r.len() as f32);
                println!("am {am} width {width} noise {noise_db}: mean {mean:.2} lowest {low:.2} dB");
                assert!(mean.abs() < 1.0 && low > if am { -3.5 } else { -4.0 }, "am {am} {width} {noise_db}: {mean} {low}");
                assert!(y[4_800..].iter().all(|v| v.abs() < 1e-3), "am {am} {width}");
            }
        }
    }

    #[test]
    fn a_call_opens_it_at_once_and_its_end_closes_it() {
        for am in [false, true] {
            let width = if am { 10_000.0 } else { 12_000.0 };
            for cn in [12.0, 20.0, 40.0] {
                let open = openings(am, width, &band(am, cn, 3.0, (1.0, 2.0), -50.0, 5));
                let first = open[20..].iter().position(|&o| o).unwrap() + 20;
                let last = open.iter().rposition(|&o| o).unwrap();
                println!("am {am} C/N {cn}: opens after {} ms, closes after {} ms", (first as i64 - 100) * 10, (last as i64 - 200) * 10);
                assert!((100..=105).contains(&first), "am {am} {cn}: {first}");
                assert!(open[first..=last].iter().all(|&o| o), "am {am} {cn}: it chatters");
                assert!((200..=250).contains(&last), "am {am} {cn}: {last}");
            }
        }
    }

    #[test]
    fn the_first_moment_of_a_call_is_heard() {
        let iq = band(false, 30.0, 2.0, (1.0, 2.0), -50.0, 5);
        let y = Radio::new(false, 12_000.0).hear(&iq, &mut SquelchRules::default());
        let at = |t: f64| {
            let k = ((t + AHEAD as f64 * FRAME_S) * 48_000.0) as usize;
            (y[k..k + 480].iter().map(|v| v * v).sum::<f32>() / 480.0).sqrt()
        };
        assert!(at(0.9) < 1e-3, "{}", at(0.9));
        assert!((at(1.01) - 0.707).abs() < 0.1 && (at(1.5) - 0.707).abs() < 0.05, "{} {}", at(1.01), at(1.5));
    }

    /// The follower of an AM carrier takes 50 ms, and dividing by what is not there yet made a bang
    /// of a call's start: 100 times full scale at 40 dB.
    #[test]
    fn an_am_call_starts_without_a_bang() {
        let y = Radio::new(true, 10_000.0).hear(&band(true, 40.0, 2.0, (1.0, 2.0), -50.0, 5), &mut SquelchRules::default());
        let loudest = y.iter().fold(0.0f32, |a, v| a.max(v.abs()));
        assert!((0.3..1.0).contains(&loudest), "{loudest}");
    }

    #[test]
    fn a_stream_cut_anywhere_sounds_the_same() {
        let iq = band(true, 20.0, 1.0, (0.3, 0.7), -50.0, 8);
        let mut rules = SquelchRules::AM;
        let whole = Radio::new(true, 10_000.0).hear(&iq, &mut rules);
        let Radio::Am(mut r) = Radio::new(true, 10_000.0) else { unreachable!() };
        let mut cut = Vec::new();
        iq.chunks(777).for_each(|c| r.process(c, &mut cut));
        assert_eq!(cut, whole);
    }

    #[test]
    fn a_gate_of_your_own_decides_and_a_hang_holds_it() {
        let iq = band(false, 30.0, 0.5, (0.0, 0.5), -50.0, 2);
        let mut r = Radio::new(false, 12_000.0);
        assert!(r.hear(&iq, &mut |_: &Heard| false).iter().all(|&v| v == 0.0), "shut on a strong call");
        let mut asked = 0;
        r.hear(&iq, &mut |_: &Heard| {
            asked += 1;
            asked == 1
        });
        let Radio::Nfm(r) = r else { unreachable!() };
        assert!(!r.squelch().unwrap().heard().open, "0.5 s later the 0.25 s hang is over");
        assert!(asked > 45);
    }

    #[test]
    fn a_forced_squelch_does_not_ask_its_rules() {
        let iq = band(false, -200.0, 0.5, (0.0, 0.0), -50.0, 2);
        let Radio::Nfm(mut r) = Radio::new(false, 12_000.0) else { unreachable!() };
        r.squelch_mut().unwrap().forced = Some(true);
        let mut y = Vec::new();
        r.process(&iq, &mut y);
        assert!(y.iter().any(|v| v.abs() > 0.1), "the hiss is let through");
        // a new width keeps what was forced
        r.set_width(8_000.0).unwrap();
        assert_eq!(r.squelch().unwrap().forced, Some(true));
    }

    #[test]
    fn a_new_width_measures_its_own_empty_channel_and_off_is_as_it_was() {
        let iq = band(false, -200.0, 1.0, (0.0, 0.0), -50.0, 4);
        let Radio::Nfm(mut r) = Radio::new(false, 12_000.0) else { unreachable!() };
        r.set_width(5_000.0).unwrap();
        let mut y = Vec::new();
        r.process(&iq, &mut y);
        assert!(r.squelch().unwrap().heard().noise_db.abs() < 4.0);
        assert!(y[4_800..].iter().all(|v| v.abs() < 1e-3));
        // switched off, the receiver is the one without a squelch
        let plain = |off: bool| {
            let mut r = AmReceiver::new(RATE, 0.0, 10_000.0).unwrap();
            if off {
                assert!(r.set_squelch(Some(SquelchRules::default())) && r.set_squelch(None));
            }
            r.set_width(8_000.0).unwrap();
            let mut y = Vec::new();
            r.process(&iq, &mut y);
            y
        };
        assert_eq!(plain(true), plain(false));
    }

    #[test]
    fn rules_out_of_range_are_refused_and_leave_the_squelch() {
        let ok = SquelchRules::default();
        let Radio::Nfm(mut r) = Radio::new(false, 12_000.0) else { unreachable!() };
        for bad in [
            SquelchRules { close_db: 0.0, ..ok },
            SquelchRules { open_db: 4.0, ..ok },
            SquelchRules { open_db: 41.0, ..ok },
            SquelchRules { hang_s: -1.0, ..ok },
            SquelchRules { hang_s: f32::NAN, ..ok },
        ] {
            assert!(!r.set_squelch(Some(bad)), "{bad:?}");
        }
        assert_eq!(r.squelch().unwrap().rules, ok);
    }

    #[test]
    #[ignore = "a measurement, not a check"]
    fn false_openings_and_misses() {
        let usual = SquelchRules::default();
        for (am, rules) in [(false, usual), (true, usual), (true, SquelchRules::AM)] {
            let openings = |am, width, iq: &[C32]| openings_by(rules, am, width, iq);
            println!("{rules:?}");
            let width = if am { 10_000.0 } else { 12_000.0 };
            let false_ones: usize = (0..20)
                .map(|s| openings(am, width, &band(am, -200.0, 30.0, (0.0, 0.0), -50.0, 100 + s))[10..].windows(2).filter(|w| !w[0] && w[1]).count())
                .sum();
            println!("am {am}: {false_ones} false openings in 10 minutes of noise");
            for cn in [2.0, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0] {
                let heard = (0..50).filter(|&s| openings(am, width, &band(am, cn, 0.6, (0.2, 0.6), -50.0, 500 + s))[15..].iter().any(|&o| o)).count();
                println!("am {am} C/N {cn} dB: {heard} of 50 calls opened");
            }
        }
    }
}
