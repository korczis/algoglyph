//! How far a carrier lies from where the receiver was tuned, and the correction that follows it.
//!
//! The mean turn from one sample of the channel to the next is the carrier's offset: speech swings
//! it to both sides alike. [`Afc`] reads it every frame of the squelch, always; divided by the
//! tuned frequency in MHz it is the receiver's error in ppm, the sender's included. With
//! [`AfcRules`], or any other [`Tuner`], a closure included, it also moves the channel.
//!
//! Noise in the channel pulls the reading toward zero by its share of the power, about a tenth at
//! 10 dB; a following receiver comes to the carrier all the same, only more slowly.
//!
//! ```
//! use algoglyph_kernels::dsp::afc::{AfcRules, Tuned, Tuner};
//! use algoglyph_kernels::dsp::narrow::NfmReceiver;
//! use algoglyph_kernels::dsp::squelch::SquelchRules;
//! use algoglyph_kernels::dsp::synth::{fm, tones};
//!
//! // the sender is 1.2 kHz too high: 2.8 ppm at 433 MHz
//! let iq = fm(&tones(&[1_000.0], 0.6, 4e5, 400_000), 4e5, 1_200.0, 2_500.0, -30.0);
//! let mut radio = NfmReceiver::new(400_000, 0.0, 6_000.0, 2_500.0, 3_500.0).unwrap();
//! assert!(radio.set_squelch(Some(SquelchRules::default())) && radio.set_afc(Some(AfcRules::default())));
//! let mut audio = Vec::new();
//! radio.process(&iq, &mut audio);
//! assert!((radio.afc().offset_hz() - 1_200.0).abs() < 20.0);
//! assert!((radio.afc().correction_hz() - 1_200.0).abs() < 20.0);
//!
//! // a tuner of your own: the usual one, but it lets 300 Hz be
//! let (mut usual, was) = (AfcRules::default(), radio.afc().correction_hz());
//! radio.process_with(&iq, &mut audio, &mut SquelchRules::default(), &mut |t: &Tuned| {
//!     if t.off_hz.abs() < 300.0 { t.correction_hz } else { usual.correct(t) }
//! });
//! assert_eq!(radio.afc().correction_hz(), was);
//! ```
use super::narrow::NARROW_RATE;
use super::nco::Nco;
use super::squelch::{Heard, FRAME, FRAME_S};
use super::C32;

/// The offset given is averaged over this long, in seconds.
const READS_S: f64 = 0.2;
/// With less quieting than this, in dB, a frame is taken for the end of a call: half of its noise
/// reading is the frame before.
const THERE_DB: f32 = 3.5;
/// The most a channel is moved, in Hz: beyond it the first filters would cut it.
pub const FARTHEST_HZ: f64 = 4_000.0;

/// What a tuner is told of one frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Tuned {
    /// The carrier's offset in this frame from where the channel is now, Hz.
    pub off_hz: f64,
    /// The correction in force, Hz.
    pub correction_hz: f64,
    /// The frames since this call began, from 1; 0 while the squelch is shut.
    pub frames: u32,
    /// What the squelch heard; `None` without one.
    pub heard: Option<Heard>,
}

/// What decides where the channel is moved. A closure of the same argument is one.
pub trait Tuner {
    /// The correction from now on, in Hz from where the receiver was tuned.
    fn correct(&mut self, tuned: &Tuned) -> f64;
}

impl<F: FnMut(&Tuned) -> f64> Tuner for F {
    fn correct(&mut self, tuned: &Tuned) -> f64 {
        self(tuned)
    }
}

/// The usual tuner: follows while a squelch hears somebody, keeps its place between calls, and
/// without a squelch never moves, for noise would lead it away.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct AfcRules {
    /// The farthest it follows, Hz, at most [`FARTHEST_HZ`].
    pub reach_hz: f64,
    /// Its time constant, seconds, 0.02 to 10; a call's first frames are averaged alike.
    pub time_s: f64,
}

impl Default for AfcRules {
    fn default() -> Self {
        Self { reach_hz: 2_500.0, time_s: 0.2 }
    }
}

impl Tuner for AfcRules {
    fn correct(&mut self, t: &Tuned) -> f64 {
        // in the hang the squelch is open on noise
        if t.frames == 0 || t.heard.is_none_or(|h| h.noise_db > -THERE_DB) {
            return t.correction_hz;
        }
        let share = (FRAME_S / self.time_s).max(1.0 / f64::from(t.frames + 1));
        (t.correction_hz + share * t.off_hz).clamp(-self.reach_hz, self.reach_hz)
    }
}

/// A tuner that leaves the channel where it is.
pub(super) fn stay(t: &Tuned) -> f64 {
    t.correction_hz
}

/// Reads a channel's offset and moves it.
#[derive(Clone, Debug)]
pub struct Afc {
    pub(super) rules: Option<AfcRules>,
    nco: Nco,
    correction: f64,
    last: C32,
    turn: (f64, f64),
    /// Samples in the frame so far.
    filled: usize,
    frames: u32,
    offset: f64,
}

impl Afc {
    pub(super) fn new() -> Self {
        Self {
            rules: None,
            nco: Nco::new(0.0, 1.0),
            correction: 0.0,
            last: C32::default(),
            turn: (0.0, 0.0),
            filled: 0,
            frames: 0,
            offset: 0.0,
        }
    }

    pub(super) fn set_rules(&mut self, rules: Option<AfcRules>) -> bool {
        let fits = rules.is_none_or(|r| {
            r.reach_hz > 0.0 && r.reach_hz <= FARTHEST_HZ && (0.02..=10.0).contains(&r.time_s)
        });
        if fits {
            self.rules = rules;
        }
        fits
    }

    /// The carrier's offset from where the receiver was tuned, Hz, the correction included: of the
    /// call that is on, or of the last one. Without a squelch noise is read as well.
    pub fn offset_hz(&self) -> f64 {
        self.offset
    }

    /// How far the channel is moved now, Hz.
    pub fn correction_hz(&self) -> f64 {
        self.correction
    }

    /// Move the channel to `hz` from where the receiver was tuned, at most [`FARTHEST_HZ`]; rules,
    /// if there are any, go on from there. What is no number moves nothing.
    pub fn correct(&mut self, hz: f64) {
        if hz.is_nan() || hz == self.correction {
            return;
        }
        self.correction = hz.clamp(-FARTHEST_HZ, FARTHEST_HZ);
        self.nco.retune(self.correction, f64::from(NARROW_RATE));
    }

    /// How many samples may be taken before the tuner is asked.
    pub(super) fn left(&self) -> usize {
        FRAME - self.filled
    }

    pub(super) fn mix(&mut self, x: &mut [C32]) {
        if self.correction != 0.0 {
            self.nco.mix(x);
        }
    }

    /// Read `channel`, at most [`Self::left`] samples, and at the end of a frame ask `tuner`.
    pub(super) fn read(&mut self, channel: &[C32], heard: Option<Heard>, tuner: &mut dyn Tuner) {
        for &v in channel {
            let t = v * self.last.conj();
            self.turn.0 += f64::from(t.re);
            self.turn.1 += f64::from(t.im);
            self.last = v;
        }
        self.filled += channel.len();
        if self.filled < FRAME {
            return;
        }
        self.filled = 0;
        let (re, im) = core::mem::take(&mut self.turn);
        let off_hz = im.atan2(re) / core::f64::consts::TAU * f64::from(NARROW_RATE);
        let there = heard.is_none_or(|h| h.open);
        self.frames = if there { self.frames.saturating_add(1) } else { 0 };
        if there && heard.is_none_or(|h| h.noise_db <= -THERE_DB) {
            let share = (FRAME_S / READS_S).max(1.0 / f64::from(self.frames));
            self.offset += share * (self.correction + off_hz - self.offset);
        }
        let to = tuner.correct(&Tuned {
            off_hz,
            correction_hz: self.correction,
            frames: self.frames,
            heard,
        });
        self.correct(to);
    }
}

#[cfg(test)]
mod tests {
    use super::super::narrow::{AmReceiver, NfmReceiver};
    use super::super::squelch::SquelchRules;
    use super::super::synth;
    use super::*;

    const RATE: u32 = 400_000;

    /// A call `off` Hz from the tuned frequency, `cn` dB over the noise of 12 kHz, from 0.3 s on.
    fn call(am: bool, off: f64, cn: f64, seconds: f64, seed: u64) -> Vec<C32> {
        let fs = f64::from(RATE);
        let n = (seconds * fs) as usize;
        let level = -50.0 + 10.0 * (12_000.0 / fs).log10() + cn;
        let tone = synth::tones(&[400.0, 1_100.0], 0.4, fs, n);
        let mut iq = if am { synth::am(&tone, fs, off, 0.6, level) } else { synth::fm(&tone, fs, off, 2_500.0, level) };
        iq[..(0.3 * fs) as usize].fill(C32::default());
        synth::add_noise(&mut iq, -50.0, seed);
        iq
    }

    fn nfm(afc: bool) -> NfmReceiver {
        let mut r = NfmReceiver::new(RATE, 0.0, 6_000.0, 2_500.0, 3_500.0).unwrap();
        assert!(r.set_squelch(Some(SquelchRules::default())));
        assert!(r.set_afc(afc.then(AfcRules::default)));
        r
    }

    #[test]
    fn an_offset_is_read_and_followed_in_fm_and_am() {
        for off in [-2_000.0, -300.0, 0.0, 1_500.0] {
            let mut y = Vec::new();
            for (am, afc) in [(false, false), (false, true), (true, false), (true, true)] {
                let iq = call(am, off, 25.0, 1.5, 7);
                let a = if am {
                    let mut r = AmReceiver::new(RATE, 0.0, 10_000.0).unwrap();
                    assert!(r.set_squelch(Some(SquelchRules::AM)) && r.set_afc(afc.then(AfcRules::default)));
                    r.process(&iq, &mut y);
                    r.afc().clone()
                } else {
                    let mut r = nfm(afc);
                    r.process(&iq, &mut y);
                    r.afc().clone()
                };
                println!("am {am} afc {afc} off {off}: read {:.0}, moved {:.0}", a.offset_hz(), a.correction_hz());
                assert!((a.offset_hz() - off).abs() < 40.0 + 0.03 * off.abs(), "am {am} afc {afc} {off}: {}", a.offset_hz());
                let moved = if afc { off } else { 0.0 };
                assert!((a.correction_hz() - moved).abs() < 60.0, "am {am} afc {afc} {off}: {}", a.correction_hz());
            }
        }
    }

    #[test]
    fn it_does_not_wander_on_noise_and_keeps_its_place_between_calls() {
        let mut r = nfm(true);
        let mut noise = vec![C32::default(); 5 * RATE as usize];
        synth::add_noise(&mut noise, -50.0, 3);
        let mut y = Vec::new();
        r.process(&noise, &mut y);
        assert_eq!(r.afc().correction_hz(), 0.0);
        r.process(&call(false, 1_000.0, 20.0, 1.0, 4), &mut y);
        r.process(&noise, &mut y);
        assert!((r.afc().correction_hz() - 1_000.0).abs() < 60.0, "{}", r.afc().correction_hz());
        // no squelch, nobody to say when to follow
        let mut r = nfm(true);
        assert!(r.set_squelch(None));
        r.process(&call(false, 1_000.0, 20.0, 1.0, 4), &mut y);
        assert_eq!(r.afc().correction_hz(), 0.0);
    }

    #[test]
    fn it_stops_at_its_reach_and_a_host_may_move_it() {
        let mut r = nfm(true);
        assert!(r.set_afc(Some(AfcRules { reach_hz: 500.0, ..AfcRules::default() })));
        let mut y = Vec::new();
        r.process(&call(false, 1_500.0, 25.0, 1.0, 5), &mut y);
        assert_eq!(r.afc().correction_hz(), 500.0);
        let mut r = nfm(false);
        r.afc_mut().correct(1_500.0);
        r.afc_mut().correct(f64::NAN);
        r.process(&call(false, 1_500.0, 25.0, 1.0, 5), &mut y);
        assert_eq!(r.afc().correction_hz(), 1_500.0);
        assert!((r.afc().offset_hz() - 1_500.0).abs() < 60.0);
        r.afc_mut().correct(9e9);
        assert_eq!(r.afc().correction_hz(), FARTHEST_HZ);
        for (reach_hz, time_s) in [(0.0, 0.2), (5_000.0, 0.2), (1_000.0, 0.0), (f64::NAN, 0.2)] {
            assert!(!r.set_afc(Some(AfcRules { reach_hz, time_s })));
        }
    }

    #[test]
    fn a_stream_cut_anywhere_is_followed_the_same() {
        let iq = call(false, 1_300.0, 15.0, 0.8, 6);
        let (mut whole, mut cut) = (Vec::new(), Vec::new());
        nfm(true).process(&iq, &mut whole);
        let mut r = nfm(true);
        iq.chunks(777).for_each(|c| r.process(c, &mut cut));
        assert!(cut.len() == whole.len() && cut.iter().zip(&whole).all(|(a, b)| (a - b).abs() < 1e-3));
    }
}
