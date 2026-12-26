//! CTCSS: the low tone a sender puts under its voice to say which group it calls.
//!
//! [`Ctcss`] takes an FM detector's output, keeps what lies under 260 Hz and correlates the last
//! [`WINDOW_S`] with each tone it knows (Goertzel's sum, at a tone's own frequency rather than a
//! bin's), four times a second. A tone counts when it holds [`SHARE`] of what is there, twice in a
//! row; so it is named 0.5 to 1 s after it began. The tones are the 50 in common use, or yours.
//!
//! ```
//! use algoglyph_kernels::dsp::ctcss::{Ctcss, TONES};
//! use algoglyph_kernels::dsp::synth::tones;
//!
//! let sound: Vec<f32> = tones(&[88.5], 0.15, 80_000.0, 120_000).iter().map(|&v| v as f32).collect();
//! let mut usual = Ctcss::new(&TONES).unwrap();
//! usual.process(&sound);
//! assert_eq!(usual.tone_hz(), Some(88.5));
//!
//! // your own tones in their place
//! let mut mine = Ctcss::new(&[70.0, 123.4]).unwrap();
//! mine.process(&sound);
//! assert_eq!(mine.tone_hz(), None);
//! ```
//!
//! In a receiver ([`super::narrow::NfmReceiver::set_ctcss`]) a [`super::squelch::Gate`] is told the
//! tone, so a tone squelch is `|h: &Heard| usual.open(h) && h.tone_hz == Some(88.5)`.
use super::decim::Decimator;
use super::fir::lowpass;
use super::narrow::NARROW_RATE;

/// The tones in common use, in Hz.
#[rustfmt::skip]
pub const TONES: [f32; 50] = [
    67.0, 69.3, 71.9, 74.4, 77.0, 79.7, 82.5, 85.4, 88.5, 91.5, 94.8, 97.4, 100.0, 103.5, 107.2,
    110.9, 114.8, 118.8, 123.0, 127.3, 131.8, 136.5, 141.3, 146.2, 151.4, 156.7, 159.8, 162.2,
    165.5, 167.9, 171.3, 173.8, 177.3, 179.9, 183.5, 186.2, 189.9, 192.8, 196.6, 199.5, 203.5,
    206.5, 210.7, 218.1, 225.7, 229.1, 233.6, 241.8, 250.3, 254.1,
];
/// How much sound a tone is sought in, in seconds.
pub const WINDOW_S: f64 = 0.5;
/// The least share of the power under 260 Hz that is a tone.
pub const SHARE: f64 = 0.5;

const LOW_RATE: usize = 1_000;
const WINDOW: usize = (WINDOW_S * LOW_RATE as f64) as usize;
const STEP: usize = WINDOW / 2;
/// The highest tone the filter lets through.
const HIGHEST: f64 = 260.0;

/// Finds one of a set of low tones in a detector's output at [`NARROW_RATE`].
#[derive(Clone, Debug)]
pub struct Ctcss {
    tones: Vec<f32>,
    low: Decimator<f32>,
    /// Keeps the voice, from 300 Hz, out of what a tone is held against.
    voiceless: Decimator<f32>,
    slow: Vec<f32>,
    kept: Vec<f32>,
    /// The tone of the last window, and the one two windows agreed on.
    last: Option<f32>,
    tone: Option<f32>,
}

impl Ctcss {
    /// For `tones`, each from 50 to 260 Hz. `None` when there is none or one lies outside.
    pub fn new(tones: &[f32]) -> Option<Self> {
        let fit = !tones.is_empty() && tones.iter().all(|&t| (50.0..=HIGHEST as f32).contains(&t));
        let rate = f64::from(NARROW_RATE);
        fit.then(|| Self {
            tones: tones.to_vec(),
            low: Decimator::new(
                &lowpass(HIGHEST / rate, (LOW_RATE as f64 - HIGHEST) / rate, 60.0),
                NARROW_RATE as usize / LOW_RATE,
            ),
            voiceless: Decimator::new(
                &lowpass(HIGHEST / LOW_RATE as f64, 300.0 / LOW_RATE as f64, 60.0),
                1,
            ),
            slow: Vec::new(),
            kept: Vec::with_capacity(WINDOW),
            last: None,
            tone: None,
        })
    }

    /// The tone that is there now.
    pub fn tone_hz(&self) -> Option<f32> {
        self.tone
    }

    /// Take `sound`, of any length.
    pub fn process(&mut self, sound: &[f32]) {
        self.process_moved(sound, 0.0);
    }

    /// [`Self::process`] of a channel an AFC has moved by `moved`, in the sound's own unit: put
    /// back, or its settling would be a low sound stronger than the tone.
    pub(super) fn process_moved(&mut self, sound: &[f32], moved: f32) {
        let mut from = 0;
        while from < sound.len() {
            // never past a window's end, so the stream may be cut anywhere
            let n = (sound.len() - from).min(NARROW_RATE as usize / LOW_RATE);
            self.slow.clear();
            self.low.process(&sound[from..from + n], &mut self.slow);
            self.slow.iter_mut().for_each(|v| *v += moved);
            self.voiceless.process(&self.slow, &mut self.kept);
            from += n;
            if self.kept.len() >= WINDOW {
                let now = self.strongest();
                self.tone = if now == self.last { now } else { None };
                self.last = now;
                self.kept.drain(..STEP);
            }
        }
    }

    fn strongest(&self) -> Option<f32> {
        let x = &self.kept[..WINDOW];
        // the mean is the carrier's offset, no tone
        let mean = x.iter().map(|&v| f64::from(v)).sum::<f64>() / WINDOW as f64;
        let total = x.iter().map(|&v| (f64::from(v) - mean).powi(2)).sum::<f64>();
        let held = |hz: f32| {
            let c = 2.0 * (core::f64::consts::TAU * f64::from(hz) / LOW_RATE as f64).cos();
            let (mut a, mut b) = (0.0, 0.0);
            for &v in x {
                (a, b) = (f64::from(v) - mean + c * a - b, a);
            }
            2.0 * (a * a + b * b - c * a * b) / WINDOW as f64
        };
        let (power, tone) = self
            .tones
            .iter()
            .map(|&t| (held(t), t))
            .max_by(|a, b| a.0.total_cmp(&b.0))?;
        (total > 1e-9 && power > SHARE * total).then_some(tone)
    }
}

#[cfg(test)]
mod tests {
    use super::super::narrow::NfmReceiver;
    use super::super::squelch::{Gate, Heard, SquelchRules};
    use super::super::{synth, C32};
    use super::*;

    const RATE: u32 = 400_000;

    /// A call with `tone` under two voice tones, 500 Hz off, `cn` dB over the noise of 12 kHz.
    fn call(tone: Option<f64>, cn: f64, seconds: f64, seed: u64) -> Vec<C32> {
        call_off(500.0, tone, cn, seconds, seed)
    }

    fn call_off(off: f64, tone: Option<f64>, cn: f64, seconds: f64, seed: u64) -> Vec<C32> {
        let fs = f64::from(RATE);
        let n = (seconds * fs) as usize;
        let mut sound = synth::tones(&[440.0, 1_300.0], 0.35, fs, n);
        if let Some(t) = tone {
            sound.iter_mut().zip(synth::tones(&[t], 0.15, fs, n)).for_each(|(a, b)| *a += b);
        }
        let mut iq = synth::fm(&sound, fs, off, 2_500.0, -50.0 + 10.0 * (12_000.0 / fs).log10() + cn);
        synth::add_noise(&mut iq, -50.0, seed);
        iq
    }

    fn radio() -> NfmReceiver {
        let mut r = NfmReceiver::new(RATE, 0.0, 6_000.0, 2_500.0, 3_500.0).unwrap();
        r.set_ctcss(Ctcss::new(&TONES));
        r
    }

    #[test]
    fn every_tone_is_told_from_its_neighbours() {
        for t in TONES {
            let x: Vec<f32> = synth::tones(&[f64::from(t)], 0.15, 80_000.0, 80_000).iter().map(|&v| v as f32).collect();
            let mut c = Ctcss::new(&TONES).unwrap();
            c.process(&x);
            assert_eq!(c.tone_hz(), Some(t));
        }
    }

    #[test]
    fn a_tone_under_a_voice_is_named_through_the_receiver_and_none_where_there_is_none() {
        let mut y = Vec::new();
        for cn in [10.0, 20.0] {
            for t in [67.0f32, 88.5, 159.8, 254.1] {
                let mut r = radio();
                r.process(&call(Some(f64::from(t)), cn, 1.2, 9), &mut y);
                assert_eq!(r.tone_hz(), Some(t), "at {cn} dB");
            }
            let mut r = radio();
            r.process(&call(None, cn, 1.2, 9), &mut y);
            assert_eq!(r.tone_hz(), None, "at {cn} dB");
        }
        // noise alone, for half a minute
        let mut r = radio();
        let mut noise = vec![C32::default(); RATE as usize];
        for seed in 0..30 {
            noise.fill(C32::default());
            synth::add_noise(&mut noise, -50.0, seed);
            r.process(&noise, &mut y);
            assert_eq!(r.tone_hz(), None);
        }
    }

    #[test]
    fn a_gate_may_ask_for_a_tone() {
        for (sent, heard) in [(88.5, true), (91.5, false)] {
            let mut r = radio();
            assert!(r.set_squelch(Some(SquelchRules::default())));
            let (mut usual, mut y) = (SquelchRules::default(), Vec::new());
            r.process_by(&call(Some(sent), 20.0, 1.5, 2), &mut y, &mut |h: &Heard| {
                usual.open(h) && h.tone_hz == Some(88.5)
            });
            assert_eq!(y.iter().any(|v| v.abs() > 0.1), heard, "{sent}");
        }
    }

    #[test]
    fn an_afc_that_settles_does_not_hide_the_tone() {
        use super::super::afc::AfcRules;
        let mut r = radio();
        assert!(r.set_squelch(Some(SquelchRules::default())) && r.set_afc(Some(AfcRules::default())));
        let (mut usual, mut y) = (SquelchRules::default(), Vec::new());
        let (mut named, mut lost) = (0, 0);
        // the squelch waits for the tone, so the AFC starts in the middle of it
        r.process_by(&call_off(-1_400.0, Some(88.5), 20.0, 2.5, 2), &mut y, &mut |h: &Heard| {
            let there = h.tone_hz == Some(88.5);
            named += usize::from(there);
            lost += usize::from(!there && named > 0);
            usual.open(h) && there
        });
        assert!(named > 100 && lost == 0, "{named} frames with it, {lost} without");
        assert!((r.afc().correction_hz() + 1_400.0).abs() < 30.0);
    }

    #[test]
    fn a_tone_that_ends_is_let_go_and_a_cut_changes_nothing() {
        let x: Vec<f32> = synth::tones(&[100.0], 0.15, 80_000.0, 120_000).iter().map(|&v| v as f32).collect();
        let (mut a, mut b) = (Ctcss::new(&TONES).unwrap(), Ctcss::new(&TONES).unwrap());
        a.process(&x);
        x.chunks(333).for_each(|c| b.process(c));
        assert_eq!((a.tone_hz(), &a.kept), (Some(100.0), &b.kept));
        a.process(&vec![0.0; 80_000]);
        assert_eq!(a.tone_hz(), None);
    }

    #[test]
    #[ignore = "a measurement, not a check"]
    fn how_weak_a_call_is_named() {
        for cn in [4.0, 6.0, 8.0, 10.0, 15.0] {
            let (mut right, mut wrong, mut y) = (0, 0, Vec::new());
            for (seed, t) in TONES.iter().enumerate() {
                let mut r = radio();
                r.process(&call(Some(f64::from(*t)), cn, 1.0, seed as u64), &mut y);
                right += usize::from(r.tone_hz() == Some(*t));
                wrong += usize::from(r.tone_hz().is_some_and(|x| x != *t));
            }
            println!("C/N {cn}: {right} of 50 tones named, {wrong} wrong");
        }
    }

    #[test]
    fn tones_it_cannot_hear_are_refused() {
        for bad in [&[][..], &[40.0], &[100.0, 300.0], &[f32::NAN]] {
            assert!(Ctcss::new(bad).is_none(), "{bad:?}");
        }
    }
}
