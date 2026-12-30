//! Frequency demodulation: the polar discriminator, de-emphasis, and a broadcast FM receiver
//! from wideband IQ to 48 kHz audio.
//!
//! [`WfmReceiver`] plans its decimation for the input rate. The channel is brought to zero by an
//! [`Nco`], then decimated in stages (largest factor first, where the transition band is widest,
//! so each stage is short) to a 400 kS/s composite rate; every stage rejects by 90 dB whatever
//! would fold into the channel or into the channel filter's stopband, so a strong neighbour
//! anywhere in the band stays out (a one-stage boxcar does not: it folds a neighbour 1.9 MHz
//! away into the channel at about -25 dB). Then the channel filter (pass +/- 110 kHz, stop from
//! 170 kHz, 80 dB), the discriminator, de-emphasis, and the audio path to 48 kHz, which removes
//! the 19 kHz pilot and the stereo subcarrier by at least 70 dB. A [`DcBlock`] takes out the constant
//! a carrier beside the dial leaves. A [`HighBlend`], off unless
//! asked for, cuts the treble of a station too weak for it. The pilot is always tracked: it
//! clocks the RDS decoder, and with `stereo_out` the L-R channel comes down the same filters as
//! the mono one and is mixed in as far as the station's SNR allows ([`stereo_share`]).

use super::blend::{HighBlend, TARGET_SNR_DB};
use super::dc::{DcBlock, DC_CORNER_HZ};
use super::decim::Decimator;
use super::fir::lowpass;
use super::nco::Nco;
use super::rds::{RdsDecoder, RdsDemod};
use super::resample::Resampler;
use super::stereo::{stereo_share, StereoDecoder};
use super::C32;

/// The rate the channel is demodulated at: wide enough for the whole stereo multiplex and RDS.
pub const COMPOSITE_RATE: u32 = 400_000;
/// The audio rate, the rate a browser's audio context runs at.
pub const AUDIO_RATE: u32 = 48_000;
/// Peak deviation of broadcast FM.
pub const WFM_DEVIATION: f64 = 75_000.0;
/// The channel filter: what it passes and where it stops (Hz either side of the carrier).
pub const CHANNEL_PASS: f64 = 110_000.0;
pub const CHANNEL_STOP: f64 = 170_000.0;
/// Rejection of each decimation stage and of the channel filter, in dB.
pub const STAGE_ATTEN_DB: f64 = 90.0;
pub const CHANNEL_ATTEN_DB: f64 = 80.0;

/// The polar discriminator: the phase step between successive samples, scaled so that
/// `deviation` Hz reads 1. State: the previous sample.
#[derive(Clone, Debug)]
pub struct Discriminator {
    last: C32,
    scale: f32,
}

impl Discriminator {
    /// For a stream at `rate` whose full-scale deviation is `deviation` Hz.
    pub fn new(rate: f64, deviation: f64) -> Self {
        Self {
            last: C32::new(1.0, 0.0),
            scale: (rate / (2.0 * core::f64::consts::PI * deviation)) as f32,
        }
    }

    /// Append the instantaneous frequency of each sample of `x` to `out`.
    pub fn process(&mut self, x: &[C32], out: &mut Vec<f32>) {
        for &v in x {
            out.push((v * self.last.conj()).arg() * self.scale);
            self.last = v;
        }
    }
}

/// One-pole de-emphasis with time constant `tau` (50 us in Europe, 75 us in the Americas).
#[derive(Clone, Debug)]
pub struct Deemphasis {
    a: f32,
    y: f32,
}

impl Deemphasis {
    pub fn new(rate: f64, tau: f64) -> Self {
        Self {
            a: (-1.0 / (rate * tau)).exp() as f32,
            y: 0.0,
        }
    }

    /// Filter `x` in place.
    pub fn process(&mut self, x: &mut [f32]) {
        let (a, b) = (self.a, 1.0 - self.a);
        for v in x.iter_mut() {
            self.y = b * *v + a * self.y;
            *v = self.y;
        }
    }
}

/// One decimation stage of a receiver's plan.
#[derive(Clone, Debug, PartialEq)]
pub struct Stage {
    pub rate_in: f64,
    pub down: usize,
    pub taps: usize,
    pub pass_hz: f64,
    pub stop_hz: f64,
}

/// Why a receiver cannot be built.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PlanError {
    /// The input rate is not a whole multiple of [`COMPOSITE_RATE`].
    Rate(u32),
    /// The channel is too close to the band edge for its bandwidth, or a number that shapes it (the
    /// offset, a width, a deviation, a time constant) is out of range or not finite.
    Offset,
}

/// The factors of `n`, largest first.
fn factors(mut n: u32) -> Vec<u32> {
    let mut f = Vec::new();
    let mut p = 2;
    while n > 1 {
        while n % p == 0 {
            f.push(p);
            n /= p;
        }
        p += 1;
    }
    f.sort_unstable_by(|a, b| b.cmp(a));
    f
}

/// The decimation plan from `rate` to [`COMPOSITE_RATE`] for the default channel.
pub fn plan(rate: u32) -> Result<Vec<Stage>, PlanError> {
    plan_for(rate, CHANNEL_PASS, CHANNEL_STOP)
}

/// The decimation plan from `rate` to [`COMPOSITE_RATE`] for a channel passing `pass` Hz and
/// stopping from `stop` Hz.
pub fn plan_for(rate: u32, pass: f64, stop: f64) -> Result<Vec<Stage>, PlanError> {
    if !(0.0 < pass && pass < stop && stop < COMPOSITE_RATE as f64 / 2.0) {
        return Err(PlanError::Offset);
    }
    if rate < COMPOSITE_RATE || rate % COMPOSITE_RATE != 0 {
        return Err(PlanError::Rate(rate));
    }
    let mut fs = rate as f64;
    Ok(factors(rate / COMPOSITE_RATE)
        .into_iter()
        .map(|d| {
            let out = fs / d as f64;
            // Keep what folds onto the channel or the channel filter's stopband out.
            let edge = (out - stop).min(fs / 2.0);
            let taps = lowpass(pass / fs, edge / fs, STAGE_ATTEN_DB).len();
            let s = Stage {
                rate_in: fs,
                down: d as usize,
                taps,
                pass_hz: pass,
                stop_hz: edge,
            };
            fs = out;
            s
        })
        .collect())
}

/// The front half of a receiver: brings the channel at `offset` to zero and decimates it to
/// [`COMPOSITE_RATE`] by the plan, so a server can send a listener 400 kS/s instead of the band.
#[derive(Clone, Debug)]
pub struct Channelizer {
    rate: u32,
    offset: f64,
    nco: Nco,
    plan: Vec<Stage>,
    stages: Vec<Decimator<C32>>,
    a: Vec<C32>,
    b: Vec<C32>,
}

impl Channelizer {
    /// For a band at `rate`, the channel `offset` Hz from its centre, passing `pass` Hz and
    /// keeping whatever would fold within `stop` Hz of the carrier out.
    pub fn new(rate: u32, offset: f64, pass: f64, stop: f64) -> Result<Self, PlanError> {
        let plan = plan_for(rate, pass, stop)?;
        if offset.is_nan() || offset.abs() + stop > rate as f64 / 2.0 {
            return Err(PlanError::Offset);
        }
        let stages = plan
            .iter()
            .map(|s| {
                Decimator::new(
                    &lowpass(s.pass_hz / s.rate_in, s.stop_hz / s.rate_in, STAGE_ATTEN_DB),
                    s.down,
                )
            })
            .collect();
        Ok(Self {
            rate,
            offset,
            nco: Nco::new(offset, rate as f64),
            plan,
            stages,
            a: Vec::new(),
            b: Vec::new(),
        })
    }

    /// Pass `pass` Hz and stop from `stop` Hz from now on, keeping the mixer's phase: the stages
    /// take new filters (their history starts again, a transient of a few hundred samples).
    /// Refused, and nothing changes, where [`Channelizer::new`] would refuse.
    pub fn set_channel(&mut self, pass: f64, stop: f64) -> Result<(), PlanError> {
        let fresh = Self::new(self.rate, self.offset, pass, stop)?;
        self.plan = fresh.plan;
        self.stages = fresh.stages;
        Ok(())
    }

    /// The decimation stages.
    pub fn plan(&self) -> &[Stage] {
        &self.plan
    }

    /// Append the channel at [`COMPOSITE_RATE`] to `out`. A sample that is no number, or past
    /// [`super::MAX_SAMPLE`], counts as silence: this is the one way into every receiver of a
    /// channel, and what follows it averages.
    pub fn process(&mut self, iq: &[C32], out: &mut Vec<C32>) {
        self.a.clear();
        self.a.extend(iq.iter().map(|x| x.or_silence()));
        self.nco.mix(&mut self.a);
        for st in &mut self.stages {
            self.b.clear();
            st.process(&self.a, &mut self.b);
            core::mem::swap(&mut self.a, &mut self.b);
        }
        out.extend_from_slice(&self.a);
    }
}

/// A broadcast FM receiver: wideband IQ at `rate` in, mono audio at [`AUDIO_RATE`] out. At
/// `rate` = [`COMPOSITE_RATE`] (a channel a server already brought down) it has no stages.
#[derive(Clone, Debug)]
pub struct WfmReceiver {
    front: Channelizer,
    channel: Decimator<C32>,
    disc: Discriminator,
    deemph: Deemphasis,
    /// Takes a carrier beside the dial, a constant here, out of the sound; its `mean` times
    /// [`WFM_DEVIATION`] is how far beside it stands. [`WfmReceiver::set_dc_corner`] tunes it.
    dc: DcBlock,
    audio: Decimator<f32>,
    resampler: Resampler<f32>,
    comp: Vec<C32>,
    chan: Vec<C32>,
    mpx: Vec<f32>,
    mid: Vec<f32>,
    /// The channel's power after the channel filter, dBFS (the S-meter).
    pub level_db: f32,
    /// The high blend: its `snr_db` reads the audio SNR, `enabled` lets it cut the treble.
    pub blend: HighBlend,
    /// The pilot's loop and the L-R channel.
    pub stereo: StereoDecoder,
    /// RDS: the bits, and what they said.
    pub rds_demod: RdsDemod,
    pub rds: RdsDecoder,
    /// Interleaved left and right instead of mono.
    pub stereo_out: bool,
    /// How much of L-R is mixed in now, 0 (mono) .. 1.
    pub separation: f32,
    tau: f64,
    side_deemph: Deemphasis,
    /// The same filter on L-R: a phase on one of the two alone would leak left into right.
    side_dc: DcBlock,
    side_audio: Decimator<f32>,
    side_resampler: Resampler<f32>,
    side: Vec<f32>,
    side_mid: Vec<f32>,
    side_out: Vec<f32>,
    mono_out: Vec<f32>,
    cycles: Vec<f64>,
    bits: Vec<u8>,
}

/// The stereo share glides with this time constant, seconds.
const SEPARATION_SECONDS: f64 = 0.3;

impl WfmReceiver {
    /// Listen `offset` Hz from the centre of a band sampled at `rate`, de-emphasising with
    /// `tau` seconds (50e-6 or 75e-6; 0 leaves the sound as it is). A `tau` below 0 or not finite
    /// is refused: the filter would grow without end, or give no number.
    pub fn new(rate: u32, offset: f64, tau: f64) -> Result<Self, PlanError> {
        Self::with_channel(rate, offset, tau, CHANNEL_PASS, CHANNEL_STOP)
    }

    /// As [`WfmReceiver::new`], with the channel filter passing `pass` Hz and stopping from
    /// `stop` Hz either side of the carrier (`pass < stop < 200 kHz`): narrower rejects a
    /// close neighbour, wider keeps the stereo multiplex whole.
    pub fn with_channel(
        rate: u32,
        offset: f64,
        tau: f64,
        pass: f64,
        stop: f64,
    ) -> Result<Self, PlanError> {
        if !(0.0..f64::INFINITY).contains(&tau) {
            return Err(PlanError::Offset);
        }
        let front = Channelizer::new(rate, offset, pass, stop)?;
        let comp = COMPOSITE_RATE as f64;
        let channel = Decimator::new(&lowpass(pass / comp, stop / comp, CHANNEL_ATTEN_DB), 1);
        // 400 kS/s -> 80 kS/s keeps 0-19 kHz clean; 80 -> 48 kHz cuts from 18.5 kHz (the pilot).
        let audio = Decimator::new(&lowpass(15_000.0 / comp, 61_000.0 / comp, 80.0), 5);
        let resampler = Resampler::new(80_000.0, 3, 5, 15_000.0, 18_500.0, 72.0);
        let (side_audio, side_resampler) = (audio.clone(), resampler.clone());
        Ok(Self {
            front,
            channel,
            disc: Discriminator::new(comp, WFM_DEVIATION),
            deemph: Deemphasis::new(comp, tau),
            dc: DcBlock::new(80_000.0, DC_CORNER_HZ),
            audio,
            resampler,
            comp: Vec::new(),
            chan: Vec::new(),
            mpx: Vec::new(),
            mid: Vec::new(),
            level_db: -120.0,
            blend: HighBlend::new(comp, 80_000.0, AUDIO_RATE as f64, tau),
            stereo: StereoDecoder::new(comp),
            rds_demod: RdsDemod::new(comp),
            rds: RdsDecoder::new(),
            stereo_out: false,
            separation: 0.0,
            tau,
            side_deemph: Deemphasis::new(comp, tau),
            side_dc: DcBlock::new(80_000.0, DC_CORNER_HZ),
            side_audio,
            side_resampler,
            side: Vec::new(),
            side_mid: Vec::new(),
            side_out: Vec::new(),
            mono_out: Vec::new(),
            cycles: Vec::new(),
            bits: Vec::new(),
        })
    }

    /// The decimation stages this receiver runs.
    pub fn plan(&self) -> &[Stage] {
        self.front.plan()
    }

    /// A channel filter `width` Hz wide from now on (half of it either side of the carrier,
    /// stopping [`CHANNEL_STOP`] - [`CHANNEL_PASS`] further, as [`WfmReceiver::with_channel`]
    /// builds it), keeping everything after the filter: the pilot's lock, the stereo share, the
    /// RDS decoder and what it has read, the high blend's estimate. Refused, and nothing
    /// changes, where `with_channel` would refuse.
    pub fn set_width(&mut self, width: f64) -> Result<(), PlanError> {
        let pass = width / 2.0;
        let stop = pass + (CHANNEL_STOP - CHANNEL_PASS);
        self.front.set_channel(pass, stop)?;
        let comp = COMPOSITE_RATE as f64;
        self.channel = Decimator::new(&lowpass(pass / comp, stop / comp, CHANNEL_ATTEN_DB), 1);
        Ok(())
    }

    /// Take what lies below about `hz` for a constant and leave it out of the sound ([`DC_CORNER_HZ`]
    /// until set); 0 keeps everything.
    pub fn set_dc_corner(&mut self, hz: f64) {
        self.dc.set_corner(hz);
        self.side_dc.set_corner(hz);
    }

    /// How far the carrier stands beside the dial, in Hz, read off the constant it leaves.
    pub fn beside_hz(&self) -> f64 {
        self.dc.mean() * WFM_DEVIATION
    }

    /// Whether a stereo pilot is present and tracked.
    pub fn pilot_locked(&self) -> bool {
        self.stereo.pll.locked()
    }

    /// Demodulate `iq` and append the audio (about -1..1) to `out`: mono samples, or with
    /// `stereo_out` left and right interleaved.
    pub fn process(&mut self, iq: &[C32], out: &mut Vec<f32>) {
        self.comp.clear();
        self.front.process(iq, &mut self.comp);
        self.chan.clear();
        self.channel.process(&self.comp, &mut self.chan);
        if !self.chan.is_empty() {
            let p =
                self.chan.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / self.chan.len() as f64;
            self.level_db = (10.0 * (p + 1e-12).log10()) as f32;
        }
        self.mpx.clear();
        self.disc.process(&self.chan, &mut self.mpx);
        self.blend.measure_noise(&self.mpx);
        self.side.clear();
        self.cycles.clear();
        self.stereo
            .process(&self.mpx, &mut self.side, Some(&mut self.cycles));
        self.bits.clear();
        self.rds_demod
            .process(&self.mpx, &self.cycles, &mut self.bits);
        self.rds.push(&self.bits);
        self.deemph.process(&mut self.mpx);
        self.mid.clear();
        self.audio.process(&self.mpx, &mut self.mid);
        self.dc.process(&mut self.mid);
        self.blend.measure_audio(&self.mid);
        if !self.stereo_out {
            let start = out.len();
            self.resampler.process(&self.mid, out);
            self.blend.process(&mut out[start..]);
            return;
        }
        self.mono_out.clear();
        self.resampler.process(&self.mid, &mut self.mono_out);
        self.side_deemph.process(&mut self.side);
        self.side_mid.clear();
        self.side_audio.process(&self.side, &mut self.side_mid);
        self.side_dc.process(&mut self.side_mid);
        self.side_out.clear();
        self.side_resampler
            .process(&self.side_mid, &mut self.side_out);
        self.blend
            .process_pair(&mut self.mono_out, Some(&mut self.side_out));
        let target = if self.pilot_locked() {
            stereo_share(self.blend.snr_db as f64, TARGET_SNR_DB, self.tau) as f32
        } else {
            0.0
        };
        let k = (1.0 - (-1.0 / (AUDIO_RATE as f64 * SEPARATION_SECONDS)).exp()) as f32;
        out.reserve(2 * self.mono_out.len());
        for (&m, &s) in self.mono_out.iter().zip(&self.side_out) {
            self.separation += k * (target - self.separation);
            out.push(m + self.separation * s);
            out.push(m - self.separation * s);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::{measure, rds, synth};
    use super::*;

    const LEFT: [f64; 4] = [100.0, 1_000.0, 5_000.0, 12_000.0];
    const RIGHT: [f64; 4] = [400.0, 3_000.0, 8_000.0, 14_000.0];

    /// A wanted stereo station at `offset`, optionally a neighbour `nb_db` stronger `nb_off`
    /// away, noise at -75 dBFS, optionally quantised to int8.
    fn scene(rate: u32, seconds: f64, offset: f64, nb: Option<(f64, f64)>, int8: bool) -> Vec<C32> {
        scene_with(rate, seconds, offset, nb, int8, Some(-75.0), true)
    }

    fn scene_with(
        rate: u32,
        seconds: f64,
        offset: f64,
        nb: Option<(f64, f64)>,
        int8: bool,
        noise: Option<f64>,
        stereo: bool,
    ) -> Vec<C32> {
        let fs = rate as f64;
        let m = synth::multiplex(&LEFT, &RIGHT, fs, seconds, 50e-6, stereo);
        let mut iq = synth::fm(&m, fs, offset, WFM_DEVIATION, -30.0);
        if let Some((off, db)) = nb {
            let m2 = synth::multiplex(&[2_200.0], &[6_600.0], fs, seconds, 50e-6, true);
            for (v, w) in
                iq.iter_mut()
                    .zip(synth::fm(&m2, fs, offset + off, WFM_DEVIATION, -30.0 + db))
            {
                *v += w;
            }
        }
        if let Some(db) = noise {
            synth::add_noise(&mut iq, db, 11);
        }
        if int8 {
            // The neighbour near full scale, as a gain stage would set it; the wanted 20 dB below.
            iq.iter_mut()
                .for_each(|v| *v = C32::new(v.re * 2.5, v.im * 2.5));
            synth::quantise_int8(&mut iq);
        }
        iq
    }

    fn receive(rate: u32, offset: f64, iq: &[C32], block: usize) -> Vec<f32> {
        receive_with(WfmReceiver::new(rate, offset, 50e-6).unwrap(), iq, block)
    }

    fn receive_with(mut rx: WfmReceiver, iq: &[C32], block: usize) -> Vec<f32> {
        let mut out = Vec::new();
        for c in iq.chunks(block) {
            rx.process(c, &mut out);
        }
        out
    }

    fn judge(audio: &[f32]) -> measure::Sinad {
        let tones: Vec<f64> = LEFT.iter().chain(&RIGHT).copied().collect();
        measure::sinad(
            &audio[9_600..],
            AUDIO_RATE as f64,
            &tones,
            1_000.0,
            (50.0, 15_000.0),
            30.0,
        )
    }

    #[test]
    fn plans_largest_factor_first() {
        let p = plan(8_000_000).unwrap();
        assert_eq!(p.iter().map(|s| s.down).collect::<Vec<_>>(), vec![5, 2, 2]);
        assert_eq!(p[2].rate_in, 800_000.0);
        assert_eq!(
            plan(20_000_000)
                .unwrap()
                .iter()
                .map(|s| s.down)
                .collect::<Vec<_>>(),
            vec![5, 5, 2]
        );
        assert_eq!(
            plan(2_400_000)
                .unwrap()
                .iter()
                .map(|s| s.down)
                .collect::<Vec<_>>(),
            vec![3, 2]
        );
        assert_eq!(plan(2_500_000), Err(PlanError::Rate(2_500_000)));
        assert_eq!(plan(200_000), Err(PlanError::Rate(200_000)));
        assert_eq!(
            WfmReceiver::new(2_000_000, 900_000.0, 50e-6).err(),
            Some(PlanError::Offset)
        );
    }

    #[test]
    fn a_clean_stereo_station_is_flat_and_clean() {
        let iq = scene_with(2_000_000, 0.45, -300_000.0, None, false, None, true);
        let s = judge(&receive(2_000_000, -300_000.0, &iq, 65_536));
        assert!(s.sinad_db > 85.0, "{s:?}");
        for &(f, db) in &s.response_db {
            assert!(db.abs() < 0.1, "{f} Hz at {db:.2} dB");
        }
    }

    #[test]
    fn a_strong_neighbour_stays_out() {
        // +20 dB, 900 kHz away: at 400 kS/s it would fold to 100 kHz from the carrier.
        let iq = scene_with(
            2_000_000,
            0.45,
            -300_000.0,
            Some((900_000.0, 20.0)),
            false,
            None,
            true,
        );
        let s = judge(&receive(2_000_000, -300_000.0, &iq, 65_536));
        assert!(s.sinad_db > 85.0, "{s:?}");
    }

    #[test]
    fn eight_megasamples_with_a_neighbour_at_1_9_mhz() {
        // The case a one-stage boxcar decimator fails (SINAD 36 dB): here the chain's own floor.
        let iq = scene_with(
            8_000_000,
            0.4,
            300_000.0,
            Some((1_900_000.0, 20.0)),
            false,
            None,
            true,
        );
        let s = judge(&receive(8_000_000, 300_000.0, &iq, 262_144));
        assert!(s.sinad_db > 85.0, "{s:?}");
    }

    #[test]
    fn noise_sets_the_floor_not_the_receiver() {
        // Noise at -75 dBFS over 2 MHz with the wanted station at -30 dBFS.
        let iq = scene(2_000_000, 0.45, -300_000.0, Some((900_000.0, 20.0)), false);
        let s = judge(&receive(2_000_000, -300_000.0, &iq, 65_536));
        assert!(s.sinad_db > 45.0, "{s:?}");
    }

    #[test]
    fn an_8_bit_adc_is_the_ceiling() {
        // The neighbour near full scale, the wanted 20 dB below, both quantised to 8 bits: the
        // quantiser's products, not the receiver, set what a real SDR can reach.
        let iq = scene(2_000_000, 0.45, -300_000.0, Some((900_000.0, 20.0)), true);
        let s = judge(&receive(2_000_000, -300_000.0, &iq, 65_536));
        assert!(s.sinad_db > 30.0, "{s:?}");
    }

    #[test]
    fn a_wider_or_narrower_channel_still_demodulates() {
        let iq = scene_with(2_000_000, 0.45, -300_000.0, None, false, None, true);
        for (pass, stop) in [(90e3, 150e3), (140e3, 190e3)] {
            let rx = WfmReceiver::with_channel(2_000_000, -300_000.0, 50e-6, pass, stop).unwrap();
            let s = judge(&receive_with(rx, &iq, 65_536));
            assert!(s.sinad_db > 85.0, "{pass}/{stop}: {s:?}");
        }
        assert_eq!(plan_for(2_000_000, 150e3, 120e3), Err(PlanError::Offset));
        assert_eq!(plan_for(2_000_000, 150e3, 210e3), Err(PlanError::Offset));
    }

    #[test]
    fn the_pilot_is_removed() {
        let iq = scene(2_000_000, 0.45, -300_000.0, None, false);
        let audio = receive(2_000_000, -300_000.0, &iq, 65_536);
        let s = measure::sinad(
            &audio[9_600..],
            AUDIO_RATE as f64,
            &[1_000.0, 19_000.0],
            1_000.0,
            (50.0, 23_000.0),
            30.0,
        );
        let pilot = s.response_db[1].1;
        assert!(pilot < -60.0, "pilot at {pilot:.1} dB");
    }

    #[test]
    fn any_block_size_gives_the_same_audio() {
        let iq = scene(2_000_000, 0.05, -300_000.0, None, false);
        let whole = receive(2_000_000, -300_000.0, &iq, iq.len());
        // The same stream within rounding: the NCO restarts its phasor exactly at each block.
        for block in [1_000, 4_096, 77_777] {
            let out = receive(2_000_000, -300_000.0, &iq, block);
            assert_eq!(out.len(), whole.len(), "block {block}");
            let worst = out
                .iter()
                .zip(&whole)
                .map(|(a, b)| (a - b).abs())
                .fold(0.0f32, f32::max);
            assert!(worst < 1e-4, "block {block}: {worst}");
        }
        assert!((whole.len() as f64 - 0.05 * 48_000.0).abs() <= 2.0);
    }

    #[test]
    fn channelizer_then_receiver_equals_the_whole_receiver() {
        // What a server sends (the channel at 400 kS/s) gives the listener the same audio.
        let iq = scene_with(
            2_000_000,
            0.1,
            -300_000.0,
            Some((900_000.0, 20.0)),
            false,
            None,
            true,
        );
        let whole = receive(2_000_000, -300_000.0, &iq, 65_536);
        let mut ch = Channelizer::new(2_000_000, -300_000.0, CHANNEL_PASS, CHANNEL_STOP).unwrap();
        let mut comp = Vec::new();
        for c in iq.chunks(65_536) {
            ch.process(c, &mut comp);
        }
        assert_eq!(ch.plan().len(), 1);
        let split = receive(COMPOSITE_RATE, 0.0, &comp, 16_384);
        assert_eq!(split.len(), whole.len());
        let worst = split
            .iter()
            .zip(&whole)
            .map(|(a, b)| (a - b).abs())
            .fold(0.0f32, f32::max);
        assert!(worst < 1e-4, "{worst}");
        assert!(WfmReceiver::new(COMPOSITE_RATE, 0.0, 50e-6)
            .unwrap()
            .plan()
            .is_empty());
    }

    #[test]
    fn the_s_meter_reads_the_channel() {
        let iq = scene(2_000_000, 0.05, -300_000.0, None, false);
        let mut rx = WfmReceiver::new(2_000_000, -300_000.0, 50e-6).unwrap();
        rx.process(&iq, &mut Vec::new());
        assert!((rx.level_db + 30.0).abs() < 1.0, "{}", rx.level_db);
        assert_eq!(rx.plan().len(), 1);
    }

    /// A 1 kHz tone at 8 % of full deviation (a programme's average level, not its peak),
    /// -30 dBFS, with channel noise at `noise` dBFS (-42: a CNR near the FM threshold, as a
    /// weak station on a short antenna gives).
    fn tone_scene(noise: Option<f64>) -> Vec<C32> {
        let fs = 2_000_000.0;
        let tone = synth::tones(&[1_000.0], 0.08, fs, (1.5 * fs) as usize);
        let mut iq = synth::fm(&tone, fs, 300_000.0, WFM_DEVIATION, -30.0);
        if let Some(db) = noise {
            synth::add_noise(&mut iq, db, 23);
        }
        iq
    }

    fn blend_rx(on: bool) -> WfmReceiver {
        let mut rx = WfmReceiver::new(2_000_000, 300_000.0, 50e-6).unwrap();
        rx.blend.enabled = on;
        rx
    }

    fn run(mut rx: WfmReceiver, iq: &[C32]) -> (Vec<f32>, WfmReceiver) {
        let mut out = Vec::new();
        for c in iq.chunks(50_000) {
            rx.process(c, &mut out);
        }
        (out, rx)
    }

    #[test]
    fn the_blend_reads_the_audio_snr() {
        // truth: the same tone with and without noise, through the same receiver
        let (clean, _) = run(blend_rx(false), &tone_scene(None));
        let (noisy, rx) = run(blend_rx(false), &tone_scene(Some(-42.0)));
        let tail = 48_000..clean.len().min(noisy.len());
        let ps: f64 = clean[tail.clone()]
            .iter()
            .map(|v| (*v as f64).powi(2))
            .sum();
        let pn: f64 = tail
            .clone()
            .map(|i| ((noisy[i] - clean[i]) as f64).powi(2))
            .sum();
        let truth = 10.0 * (ps / pn).log10();
        assert!((25.0..37.0).contains(&truth), "scene SNR {truth}");
        assert!(
            (rx.blend.snr_db as f64 - truth).abs() < 2.5,
            "read {} truth {truth}",
            rx.blend.snr_db
        );
        assert_eq!(rx.blend.cutoff_hz(), 15_000.0); // measured, not acting
    }

    #[test]
    fn the_blend_cuts_hiss_and_keeps_the_tone() {
        let iq = tone_scene(Some(-38.0));
        let (off, _) = run(blend_rx(false), &iq);
        let (on, rx) = run(blend_rx(true), &iq);
        let band = (100.0, 15_000.0);
        let s_off = measure::sinad(&off[48_000..], 48_000.0, &[1_000.0], 1_000.0, band, 30.0);
        let s_on = measure::sinad(&on[48_000..], 48_000.0, &[1_000.0], 1_000.0, band, 30.0);
        assert!(rx.blend.cutoff_hz() < 9_000.0, "{}", rx.blend.cutoff_hz());
        assert!(
            s_on.sinad_db > s_off.sinad_db + 3.0,
            "{s_off:?} -> {s_on:?}"
        );
        assert!(s_on.response_db[0].1.abs() < 0.5, "{s_on:?}");
    }

    #[test]
    fn the_blend_leaves_a_strong_station_alone() {
        let iq = tone_scene(Some(-75.0));
        let (off, _) = run(blend_rx(false), &iq);
        let (on, rx) = run(blend_rx(true), &iq);
        assert!(rx.blend.snr_db > 45.0, "{}", rx.blend.snr_db);
        assert_eq!(off, on);
    }

    /// Left `lf` and right `rf` tones as a stereo broadcast at the composite rate (no stages),
    /// with RDS carrying `rds_bits` when given, and channel noise at `noise` dBFS.
    fn stereo_scene(
        lf: &[f64],
        rf: &[f64],
        seconds: f64,
        rds_bits: Option<&[u8]>,
        noise: Option<f64>,
        stereo: bool,
    ) -> Vec<C32> {
        let fs = COMPOSITE_RATE as f64;
        let mut m = synth::multiplex(lf, rf, fs, seconds, 50e-6, stereo);
        if let Some(bits) = rds_bits {
            for (v, r) in m
                .iter_mut()
                .zip(synth::rds(bits, fs, (seconds * fs) as usize, 0.04))
            {
                *v += r;
            }
        }
        let mut iq = synth::fm(&m, fs, 0.0, WFM_DEVIATION, -30.0);
        if let Some(db) = noise {
            synth::add_noise(&mut iq, db, 5);
        }
        iq
    }

    fn stereo_rx() -> WfmReceiver {
        let mut rx = WfmReceiver::new(COMPOSITE_RATE, 0.0, 50e-6).unwrap();
        rx.stereo_out = true;
        rx
    }

    fn split(lr: &[f32], from: usize) -> (Vec<f32>, Vec<f32>) {
        let l = lr.iter().step_by(2).skip(from).copied().collect();
        let r = lr.iter().skip(1).step_by(2).skip(from).copied().collect();
        (l, r)
    }

    #[test]
    fn stereo_separates_left_from_right() {
        let iq = stereo_scene(&[1_000.0], &[3_000.0], 1.5, None, None, true);
        let (lr, rx) = run(stereo_rx(), &iq);
        assert!(rx.pilot_locked());
        assert!(rx.separation > 0.95, "{}", rx.separation);
        let (l, r) = split(&lr, 48_000);
        let sl = measure::sinad(
            &l,
            48_000.0,
            &[1_000.0, 3_000.0],
            1_000.0,
            (100.0, 15_000.0),
            30.0,
        );
        let sr = measure::sinad(
            &r,
            48_000.0,
            &[3_000.0, 1_000.0],
            3_000.0,
            (100.0, 15_000.0),
            30.0,
        );
        // the other channel's tone, below this one's
        assert!(sl.response_db[1].1 < -25.0, "left hears right: {sl:?}");
        assert!(sr.response_db[1].1 < -25.0, "right hears left: {sr:?}");
    }

    #[test]
    fn without_a_pilot_it_stays_mono() {
        let iq = stereo_scene(&[1_000.0], &[3_000.0], 0.5, None, None, false);
        let (lr, rx) = run(stereo_rx(), &iq);
        assert!(!rx.pilot_locked());
        assert_eq!(rx.separation, 0.0);
        let (l, r) = split(&lr, 0);
        assert_eq!(l, r);
    }

    #[test]
    fn a_weak_stereo_station_is_mostly_mono() {
        let iq = stereo_scene(&[1_000.0], &[3_000.0], 1.5, None, Some(-45.0), true);
        let (_, rx) = run(stereo_rx(), &iq);
        assert!(rx.pilot_locked());
        assert!(
            rx.separation < 0.5,
            "snr {} separation {}",
            rx.blend.snr_db,
            rx.separation
        );
    }

    #[test]
    fn rds_on_a_mono_station_without_a_pilot() {
        let ps = *b"WAVEGLAS";
        let bits: Vec<u8> = (0..4)
            .flat_map(|s| rds::group_bits(rds::group_0a(0x2201, 10, &ps, s), false))
            .collect();
        let iq = stereo_scene(&[1_000.0], &[], 2.0, Some(&bits), Some(-60.0), false);
        let (_, rx) = run(WfmReceiver::new(COMPOSITE_RATE, 0.0, 50e-6).unwrap(), &iq);
        assert!(!rx.pilot_locked());
        assert_eq!(
            rx.rds.state.ps.as_deref(),
            Some("WAVEGLAS"),
            "{}",
            rx.rds.json()
        );
    }

    #[test]
    fn rds_names_the_station_through_the_receiver() {
        let ps = *b"WAVEGLAS";
        let mut rt = [b' '; 64];
        rt[..18].copy_from_slice(b"tuned by algoglyph");
        rt[18] = b'\r';
        let mut groups: Vec<[u16; 4]> = (0..4).map(|s| rds::group_0a(0x2201, 10, &ps, s)).collect();
        groups.extend((0..5).map(|s| rds::group_2a(0x2201, 10, &rt, s, false)));
        let bits: Vec<u8> = groups
            .iter()
            .flat_map(|&g| rds::group_bits(g, false))
            .collect();
        let iq = stereo_scene(&[1_000.0], &[3_000.0], 2.5, Some(&bits), Some(-60.0), true);
        let (_, rx) = run(WfmReceiver::new(COMPOSITE_RATE, 0.0, 50e-6).unwrap(), &iq);
        let st = &rx.rds.state;
        assert_eq!(st.pi, Some(0x2201), "{}", rx.rds.json());
        assert_eq!(st.ps.as_deref(), Some("WAVEGLAS"), "{}", rx.rds.json());
        assert_eq!(st.rt.as_deref(), Some("tuned by algoglyph"));
        assert!(rx.rds_demod.quality > 0.5, "{}", rx.rds_demod.quality);
        assert!(st.block_errors * 20 < st.blocks, "{}", rx.rds.json());
    }

    /// A bare carrier `away` Hz beside the dial, received, its first half second left out.
    fn beside(away: f64, block: usize) -> Vec<f32> {
        let fs = 2_000_000.0;
        let silence = vec![0.0; 2_000_000];
        let iq = synth::fm(&silence, fs, -300_000.0 + away, WFM_DEVIATION, -30.0);
        receive(2_000_000, -300_000.0, &iq, block)[24_000..].to_vec()
    }

    /// Measured on a HackRF (2026-12-26): a carrier 95 kHz beside the dial is a constant past full
    /// scale after the discriminator, and it clipped every sample of the sound.
    #[test]
    fn a_carrier_beside_the_dial_leaves_no_constant_in_the_sound() {
        for away in [95_000.0, 20_000.0, -60_000.0] {
            let y = beside(away, 65_536);
            let mean = y.iter().sum::<f32>() / y.len() as f32;
            let top = y.iter().fold(0.0f32, |m, v| m.max(v.abs()));
            assert!(
                mean.abs() < 1e-3 && top < 0.02,
                "{away} Hz: mean {mean}, peak {top}"
            );
        }
    }

    /// The filter turns the phase of low notes, so L+R and L-R must both go through it: on L+R alone
    /// a 60 Hz note on the left is heard 28 dB down on the right.
    #[test]
    fn low_notes_stay_on_their_side() {
        let iq = stereo_scene(&[60.0], &[3_000.0], 4.0, None, None, true);
        let (lr, _) = run(stereo_rx(), &iq);
        let (l, r) = split(&lr, 144_000);
        let level = |x: &[f32]| {
            let w = 2.0 * core::f64::consts::PI * 60.0 / 48_000.0;
            let (mut re, mut im) = (0.0, 0.0);
            for (n, v) in x[..x.len() / 800 * 800].iter().enumerate() {
                re += *v as f64 * (w * n as f64).cos();
                im += *v as f64 * (w * n as f64).sin();
            }
            10.0 * (re * re + im * im).log10()
        };
        assert!(level(&l) - level(&r) > 45.0, "{} dB", level(&l) - level(&r));
    }

    #[test]
    fn reads_how_far_beside_the_dial_the_carrier_stands() {
        let fs = 2_000_000.0;
        let iq = synth::fm(
            &vec![0.0; 1_000_000],
            fs,
            -300_000.0 + 12_000.0,
            WFM_DEVIATION,
            -30.0,
        );
        let mut rx = WfmReceiver::new(2_000_000, -300_000.0, 50e-6).unwrap();
        rx.process(&iq, &mut Vec::new());
        let hz = rx.beside_hz();
        assert!((hz - 12_000.0).abs() < 50.0, "{hz} Hz");
        rx.set_dc_corner(0.0);
        let mut out = Vec::new();
        rx.process(&iq, &mut out);
        assert!(
            (out[out.len() - 1] - 0.16).abs() < 1e-3,
            "off, the constant stays"
        );
    }
}
