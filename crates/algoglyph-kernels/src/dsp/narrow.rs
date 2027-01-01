//! Narrowband receivers: narrowband FM (PMR, amateur, marine) and AM (airband), from wideband IQ
//! to 48 kHz audio. Both bring the channel down with the same [`Channelizer`] as the broadcast
//! receiver, decimate to [`NARROW_RATE`], filter the channel, detect, and resample to
//! [`AUDIO_RATE`].

use super::afc::{stay, Afc, AfcRules, Tuned, Tuner};
use super::ctcss::Ctcss;
use super::decim::Decimator;
use super::fir::lowpass;
use super::fm::{Channelizer, Discriminator, PlanError, AUDIO_RATE, COMPOSITE_RATE};
use super::resample::Resampler;
use super::squelch::{Gate, Own, Squelch, SquelchRules};
use super::C32;

/// The rate a narrow channel is filtered and detected at.
pub const NARROW_RATE: u32 = 80_000;
/// What the channelizer and the decimation to [`NARROW_RATE`] protect either side of the carrier.
const FRONT_PASS: f64 = 8_000.0;
const FRONT_STOP: f64 = 40_000.0;

pub(super) fn front(rate: u32, offset: f64) -> Result<(Channelizer, Decimator<C32>), PlanError> {
    let ch = Channelizer::new(rate, offset, FRONT_PASS, FRONT_STOP)?;
    let comp = COMPOSITE_RATE as f64;
    let down = (COMPOSITE_RATE / NARROW_RATE) as usize;
    Ok((
        ch,
        Decimator::new(&lowpass(FRONT_PASS / comp, FRONT_STOP / comp, 80.0), down),
    ))
}

fn audio_resampler(pass: f64, stop: f64) -> Resampler<f32> {
    // 80 kS/s to 48 kHz: up 3, down 5.
    Resampler::new(
        NARROW_RATE as f64,
        3,
        5,
        pass,
        stop.min(AUDIO_RATE as f64 / 2.0),
        70.0,
    )
}

fn energy(x: &[C32]) -> f64 {
    x.iter().map(|v| v.norm_sqr() as f64).sum()
}

fn mean_db(energy: f64, samples: usize) -> f32 {
    (10.0 * (energy / samples as f64 + 1e-12).log10()) as f32
}

/// The mean power of a block, in dB; none of an empty one.
pub(super) fn power_db(x: &[C32]) -> Option<f32> {
    (!x.is_empty()).then(|| mean_db(energy(x), x.len()))
}

fn nfm_takes(channel_pass: f64) -> bool {
    (1_000.0..=FRONT_PASS).contains(&channel_pass)
}

fn nfm_channel(channel_pass: f64) -> Decimator<C32> {
    let nr = NARROW_RATE as f64;
    Decimator::new(
        &lowpass(channel_pass / nr, (channel_pass + 2_000.0) / nr, 70.0),
        1,
    )
}

fn am_takes(bandwidth: f64) -> bool {
    (2_000.0..=2.0 * FRONT_PASS).contains(&bandwidth)
}

/// AM's channel filter and its audio resampler for a channel `bandwidth` Hz wide.
fn am_channel(bandwidth: f64) -> (Decimator<C32>, Resampler<f32>) {
    let (nr, half) = (NARROW_RATE as f64, bandwidth / 2.0);
    (
        Decimator::new(&lowpass(half / nr, (half + 3_000.0) / nr, 70.0), 1),
        audio_resampler(half.min(4_500.0), half.min(4_500.0) + 1_500.0),
    )
}

/// Narrowband FM: a channel `channel_pass` Hz either side, stopping 2 kHz further (5 kHz for the
/// 12.5 kHz raster, so the next channel, from 7 kHz away, is in the stopband),
/// `deviation` Hz at full scale (2.5 or 5 kHz), audio to `audio_cut` Hz.
#[derive(Clone, Debug)]
pub struct NfmReceiver {
    front: Channelizer,
    narrow: Decimator<C32>,
    channel: Decimator<C32>,
    disc: Discriminator,
    pass: f64,
    deviation: f64,
    resampler: Resampler<f32>,
    comp: Vec<C32>,
    nb: Vec<C32>,
    chan: Vec<C32>,
    base: Vec<f32>,
    squelch: Option<Squelch>,
    afc: Afc,
    ctcss: Option<Ctcss>,
    gated: Vec<f32>,
    /// The channel's power after the channel filter, dBFS.
    pub level_db: f32,
}

impl NfmReceiver {
    pub fn new(
        rate: u32,
        offset: f64,
        channel_pass: f64,
        deviation: f64,
        audio_cut: f64,
    ) -> Result<Self, PlanError> {
        let deviates = deviation > 0.0 && deviation.is_finite();
        if !nfm_takes(channel_pass) || !deviates || !(300.0..=15_000.0).contains(&audio_cut) {
            return Err(PlanError::Offset);
        }
        let (front, narrow) = front(rate, offset)?;
        let nr = NARROW_RATE as f64;
        Ok(Self {
            front,
            narrow,
            channel: nfm_channel(channel_pass),
            disc: Discriminator::new(nr, deviation),
            pass: channel_pass,
            deviation,
            resampler: audio_resampler(audio_cut, audio_cut * 1.4),
            comp: Vec::new(),
            nb: Vec::new(),
            chan: Vec::new(),
            base: Vec::new(),
            squelch: None,
            afc: Afc::new(),
            ctcss: None,
            gated: Vec::new(),
            level_db: -120.0,
        })
    }

    /// A channel `width` Hz wide from now on (`width` / 2 either side), keeping the detector
    /// and the audio path. Refused, and nothing changes, where [`NfmReceiver::new`] would refuse.
    pub fn set_width(&mut self, width: f64) -> Result<(), PlanError> {
        if !nfm_takes(width / 2.0) {
            return Err(PlanError::Offset);
        }
        self.channel = nfm_channel(width / 2.0);
        self.pass = width / 2.0;
        if let Some((rules, forced)) = self.squelch.as_ref().map(|s| (s.rules, s.forced)) {
            self.set_squelch(Some(rules));
            self.squelch.iter_mut().for_each(|s| s.forced = forced);
        }
        Ok(())
    }

    /// Put a squelch in, take it out (`None`) or give it other rules; it then starts shut. False,
    /// and nothing changes, for rules out of range.
    pub fn set_squelch(&mut self, rules: Option<SquelchRules>) -> bool {
        let Some(rules) = rules else {
            self.squelch = None;
            return true;
        };
        let mut disc = Discriminator::new(NARROW_RATE as f64, self.deviation);
        let made = Squelch::new(rules, self.pass, false, nfm_channel(self.pass), |noise| {
            let mut base = Vec::new();
            disc.process(noise, &mut base);
            base
        });
        let fits = made.is_some();
        self.squelch = made.or(self.squelch.take());
        fits
    }

    /// Look for a CTCSS tone under the voice, or (`None`) no longer.
    pub fn set_ctcss(&mut self, tones: Option<Ctcss>) {
        self.ctcss = tones;
    }

    /// The CTCSS tone that is there now, where one is looked for.
    pub fn tone_hz(&self) -> Option<f32> {
        self.ctcss.as_ref().and_then(Ctcss::tone_hz)
    }

    /// Follow a carrier that lies beside the channel's middle, or (`None`) stay where the channel is.
    /// False, and nothing changes, for rules out of range. The usual rules need a squelch.
    pub fn set_afc(&mut self, rules: Option<AfcRules>) -> bool {
        self.afc.set_rules(rules)
    }

    /// The carrier's offset, read with or without rules, and the correction.
    pub fn afc(&self) -> &Afc {
        &self.afc
    }

    /// The same, to move the channel by hand ([`Afc::correct`]).
    pub fn afc_mut(&mut self) -> &mut Afc {
        &mut self.afc
    }

    /// The squelch, when there is one: its rules and what it last heard.
    pub fn squelch(&self) -> Option<&Squelch> {
        self.squelch.as_ref()
    }

    /// The same to change, [`Squelch::forced`] above all.
    pub fn squelch_mut(&mut self) -> Option<&mut Squelch> {
        self.squelch.as_mut()
    }

    /// Demodulate `iq` and append the audio to `out`; with a squelch, silence where it is shut.
    pub fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        let own = self.squelch.as_ref().map(|s| Own { rules: s.rules, forced: s.forced });
        self.process_by(iq, out, &mut own.unwrap_or_default());
    }

    /// [`Self::process`] with `gate` in the place of the squelch's own rules; without a squelch
    /// nobody asks it.
    pub fn process_by(&mut self, iq: &[C32], out: &mut Vec<f32>, gate: &mut dyn Gate) {
        match self.afc.rules {
            Some(mut rules) => self.process_with(iq, out, gate, &mut rules),
            None => self.process_with(iq, out, gate, &mut |t: &Tuned| stay(t)),
        }
    }

    /// [`Self::process_by`] with `tuner` in the place of the AFC's rules, asked every frame.
    pub fn process_with(
        &mut self,
        iq: &[C32],
        out: &mut Vec<f32>,
        gate: &mut dyn Gate,
        tuner: &mut dyn Tuner,
    ) {
        self.comp.clear();
        self.front.process(iq, &mut self.comp);
        self.nb.clear();
        self.narrow.process(&self.comp, &mut self.nb);
        let (mut power, mut from) = (0.0, 0);
        // frame by frame, so what is decided at a frame's end holds from the next sample
        while from < self.nb.len() {
            let n = self.afc.left().min(self.nb.len() - from);
            let piece = &mut self.nb[from..from + n];
            self.afc.mix(piece);
            self.chan.clear();
            self.channel.process(piece, &mut self.chan);
            power += energy(&self.chan);
            self.base.clear();
            self.disc.process(&self.chan, &mut self.base);
            if let Some(c) = &mut self.ctcss {
                c.process_moved(&self.base, (self.afc.correction_hz() / self.deviation) as f32);
            }
            let tone = self.tone_hz();
            self.squelch.iter_mut().for_each(|s| s.set_tone(tone));
            let sound = match &mut self.squelch {
                Some(s) => {
                    self.gated.clear();
                    s.process(&self.chan, &self.base, &self.base, gate, &mut self.gated);
                    &self.gated
                }
                None => &self.base,
            };
            self.resampler.process(sound, out);
            self.afc.read(&self.chan, self.squelch.as_ref().map(Squelch::heard), tuner);
            from += n;
        }
        if from > 0 {
            self.level_db = mean_db(power, from);
        }
    }
}

/// AM with an envelope detector, normalised by the carrier: the audio is the modulation index
/// times one half, whatever the signal's level (the carrier is the AGC). `bandwidth` Hz is the
/// whole channel (10 kHz for broadcast, 8.33 or 25 kHz airband).
#[derive(Clone, Debug)]
pub struct AmReceiver {
    front: Channelizer,
    narrow: Decimator<C32>,
    channel: Decimator<C32>,
    resampler: Resampler<f32>,
    bandwidth: f64,
    /// The carrier level, tracked with a 50 ms time constant.
    carrier: f32,
    k: f32,
    comp: Vec<C32>,
    nb: Vec<C32>,
    chan: Vec<C32>,
    env: Vec<f32>,
    base: Vec<f32>,
    squelch: Option<Squelch>,
    afc: Afc,
    gated: Vec<f32>,
    /// The channel's power after the channel filter, dBFS.
    pub level_db: f32,
}

impl AmReceiver {
    pub fn new(rate: u32, offset: f64, bandwidth: f64) -> Result<Self, PlanError> {
        if !am_takes(bandwidth) {
            return Err(PlanError::Offset);
        }
        let (front, narrow) = front(rate, offset)?;
        let nr = NARROW_RATE as f64;
        let (channel, resampler) = am_channel(bandwidth);
        Ok(Self {
            front,
            narrow,
            channel,
            resampler,
            bandwidth,
            carrier: 0.0,
            k: (1.0 - (-1.0 / (nr * 0.05)).exp()) as f32,
            comp: Vec::new(),
            nb: Vec::new(),
            chan: Vec::new(),
            env: Vec::new(),
            base: Vec::new(),
            squelch: None,
            afc: Afc::new(),
            gated: Vec::new(),
            level_db: -120.0,
        })
    }

    /// A channel `width` Hz wide from now on, keeping the carrier's level (the AGC); the audio
    /// resampler changes only if the audio bandwidth does (it follows the channel to 4.5 kHz).
    /// Refused, and nothing changes, where [`AmReceiver::new`] would refuse.
    pub fn set_width(&mut self, width: f64) -> Result<(), PlanError> {
        if !am_takes(width) {
            return Err(PlanError::Offset);
        }
        let (channel, resampler) = am_channel(width);
        self.channel = channel;
        if (width / 2.0).min(4_500.0) != (self.bandwidth / 2.0).min(4_500.0) {
            self.resampler = resampler;
        }
        self.bandwidth = width;
        if let Some((rules, forced)) = self.squelch.as_ref().map(|s| (s.rules, s.forced)) {
            self.set_squelch(Some(rules));
            self.squelch.iter_mut().for_each(|s| s.forced = forced);
        }
        Ok(())
    }

    /// Put a squelch in, take it out (`None`) or give it other rules; it then starts shut. False,
    /// and nothing changes, for rules out of range.
    pub fn set_squelch(&mut self, rules: Option<SquelchRules>) -> bool {
        let Some(rules) = rules else {
            self.squelch = None;
            return true;
        };
        let (channel, _) = am_channel(self.bandwidth);
        let made = Squelch::new(rules, self.bandwidth / 2.0, true, channel, |noise| {
            noise.iter().map(|v| v.norm_sqr().sqrt()).collect()
        });
        let fits = made.is_some();
        self.squelch = made.or(self.squelch.take());
        fits
    }

    /// Follow a carrier that lies beside the channel's middle, or (`None`) stay where the channel is.
    /// False, and nothing changes, for rules out of range. The usual rules need a squelch.
    pub fn set_afc(&mut self, rules: Option<AfcRules>) -> bool {
        self.afc.set_rules(rules)
    }

    /// The carrier's offset, read with or without rules, and the correction.
    pub fn afc(&self) -> &Afc {
        &self.afc
    }

    /// The same, to move the channel by hand ([`Afc::correct`]).
    pub fn afc_mut(&mut self) -> &mut Afc {
        &mut self.afc
    }

    /// The squelch, when there is one: its rules and what it last heard.
    pub fn squelch(&self) -> Option<&Squelch> {
        self.squelch.as_ref()
    }

    /// The same to change, [`Squelch::forced`] above all.
    pub fn squelch_mut(&mut self) -> Option<&mut Squelch> {
        self.squelch.as_mut()
    }

    /// Demodulate `iq` and append the audio to `out`; with a squelch, silence where it is shut.
    pub fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        let own = self.squelch.as_ref().map(|s| Own { rules: s.rules, forced: s.forced });
        self.process_by(iq, out, &mut own.unwrap_or_default());
    }

    /// [`Self::process`] with `gate` in the place of the squelch's own rules; without a squelch
    /// nobody asks it.
    pub fn process_by(&mut self, iq: &[C32], out: &mut Vec<f32>, gate: &mut dyn Gate) {
        match self.afc.rules {
            Some(mut rules) => self.process_with(iq, out, gate, &mut rules),
            None => self.process_with(iq, out, gate, &mut |t: &Tuned| stay(t)),
        }
    }

    /// [`Self::process_by`] with `tuner` in the place of the AFC's rules, asked every frame.
    pub fn process_with(
        &mut self,
        iq: &[C32],
        out: &mut Vec<f32>,
        gate: &mut dyn Gate,
        tuner: &mut dyn Tuner,
    ) {
        self.comp.clear();
        self.front.process(iq, &mut self.comp);
        self.nb.clear();
        self.narrow.process(&self.comp, &mut self.nb);
        let (mut power, mut from) = (0.0, 0);
        // frame by frame, so what is decided at a frame's end holds from the next sample
        while from < self.nb.len() {
            let n = self.afc.left().min(self.nb.len() - from);
            let piece = &mut self.nb[from..from + n];
            self.afc.mix(piece);
            self.chan.clear();
            self.channel.process(piece, &mut self.chan);
            power += energy(&self.chan);
            self.base.clear();
            self.env.clear();
            self.env.extend(self.chan.iter().map(|v| v.norm_sqr().sqrt()));
            for &env in &self.env {
                // full modulation reaches twice the carrier: four times is another one, there at once
                if self.carrier == 0.0 || env > 4.0 * self.carrier {
                    self.carrier = env;
                }
                self.carrier += self.k * (env - self.carrier);
                self.base
                    .push(0.5 * (env - self.carrier) / self.carrier.max(1e-9));
            }
            let sound = match &mut self.squelch {
                Some(s) => {
                    self.gated.clear();
                    s.process(&self.chan, &self.env, &self.base, gate, &mut self.gated);
                    &self.gated
                }
                None => &self.base,
            };
            self.resampler.process(sound, out);
            self.afc.read(&self.chan, self.squelch.as_ref().map(Squelch::heard), tuner);
            from += n;
        }
        if from > 0 {
            self.level_db = mean_db(power, from);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::{measure, synth};
    use super::*;

    fn rms(x: &[f32]) -> f32 {
        (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
    }

    /// A 1 kHz NFM station at 200 kHz, optionally another (1.7 kHz) `nb_off` away and 20 dB
    /// stronger, through a receiver with `pass`; the audio after the filters settle.
    fn nfm_scene(nb_off: Option<f64>, pass: f64) -> (Vec<f32>, f32) {
        let fs = 2_000_000.0;
        let n = (0.5 * fs) as usize;
        let tone = synth::tones(&[1_000.0], 1.0, fs, n);
        let mut iq = synth::fm(&tone, fs, 200_000.0, 2_500.0, -40.0);
        if let Some(off) = nb_off {
            let other = synth::tones(&[1_700.0], 1.0, fs, n);
            for (v, w) in iq
                .iter_mut()
                .zip(synth::fm(&other, fs, 200_000.0 + off, 2_500.0, -20.0))
            {
                *v += w;
            }
        }
        synth::add_noise(&mut iq, -70.0, 5);
        let mut rx = NfmReceiver::new(2_000_000, 200_000.0, pass, 2_500.0, 3_500.0).unwrap();
        let mut out = Vec::new();
        for c in iq.chunks(65_536) {
            rx.process(c, &mut out);
        }
        (out[4_800..].to_vec(), rx.level_db)
    }

    #[test]
    fn nfm_hears_its_tone() {
        let (y, level) = nfm_scene(None, 6_000.0);
        assert!((measure::dominant_frequency(&y, 48_000.0) - 1_000.0).abs() < 3.0);
        let s = measure::sinad(&y, 48_000.0, &[1_000.0], 1_000.0, (300.0, 3_000.0), 30.0);
        assert!(s.sinad_db > 35.0, "{s:?}");
        assert!(
            (rms(&y) - core::f32::consts::FRAC_1_SQRT_2).abs() < 0.05,
            "{}",
            rms(&y)
        );
        assert!((level + 40.0).abs() < 1.5, "{level}");
    }

    #[test]
    fn nfm_keeps_the_next_channel_out() {
        // 12.5 kHz away and 20 dB stronger: its 1.7 kHz tone must not be heard. The tight filter
        // costs distortion on the wanted channel (its Bessel sidebands at 5-6 kHz), not the tone.
        let (y, _) = nfm_scene(Some(12_500.0), 5_000.0);
        let s = measure::sinad(
            &y,
            48_000.0,
            &[1_000.0, 1_700.0],
            1_000.0,
            (300.0, 3_000.0),
            30.0,
        );
        assert!(s.response_db[1].1 < -40.0, "{s:?}");
        assert!(s.sinad_db > 25.0, "{s:?}");
    }

    #[test]
    fn am_hears_its_tone_at_half_the_modulation_index() {
        let fs = 2_000_000.0;
        let n = (0.5 * fs) as usize;
        let audio = synth::tones(&[700.0], 1.0, fs, n);
        let mut iq = synth::am(&audio, fs, -400_000.0, 0.6, -45.0);
        synth::add_noise(&mut iq, -70.0, 9);
        let mut rx = AmReceiver::new(2_000_000, -400_000.0, 10_000.0).unwrap();
        let mut out = Vec::new();
        for c in iq.chunks(50_000) {
            rx.process(c, &mut out);
        }
        let y = &out[9_600..];
        assert!((measure::dominant_frequency(y, 48_000.0) - 700.0).abs() < 3.0);
        let s = measure::sinad(y, 48_000.0, &[700.0], 700.0, (100.0, 4_500.0), 30.0);
        assert!(s.sinad_db > 35.0, "{s:?}");
        // A sine of amplitude 0.6 * 0.5 has an RMS of 0.3 / sqrt(2).
        assert!(
            (rms(y) - 0.3 * core::f32::consts::FRAC_1_SQRT_2).abs() < 0.01,
            "{}",
            rms(y)
        );
        assert!((rx.level_db + 45.0).abs() < 1.5, "{}", rx.level_db);
    }

    #[test]
    fn refuses_what_it_cannot_receive() {
        assert!(NfmReceiver::new(2_000_000, 0.0, 500.0, 2_500.0, 3_000.0).is_err());
        assert!(NfmReceiver::new(2_000_000, 0.0, 6_000.0, 0.0, 3_000.0).is_err());
        assert!(NfmReceiver::new(2_000_000, 0.0, 6_000.0, 2_500.0, 50.0).is_err());
        assert!(NfmReceiver::new(2_500_000, 0.0, 6_000.0, 2_500.0, 3_000.0).is_err());
        assert!(AmReceiver::new(2_000_000, 0.0, 100.0).is_err());
        assert!(AmReceiver::new(2_000_000, 990_000.0, 10_000.0).is_err());
    }
}
