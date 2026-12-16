//! `algoglyph.dsp.fm-receive`, contract version 1: a broadcast FM station on the air and a
//! receiver listening to it, as JSON. The station is [`Transmitter`] (a tone in each channel,
//! the stereo pilot, RDS, the noise of the band) and the receiver [`WfmReceiver`] (channel
//! filter, discriminator, de-emphasis, pilot loop, stereo decoder, RDS); this module holds the
//! request's shape, its limits and its refusals, and measures what the receiver gave.
//!
//! The work is bounded: at most [`MAX_IQ_SAMPLES`] samples of IQ, streamed through the receiver
//! in blocks of [`BLOCK`] (the receiver's output does not depend on the block size).
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::fm::{WfmReceiver, AUDIO_RATE, CHANNEL_STOP, COMPOSITE_RATE};
use crate::dsp::measure;
use crate::dsp::synth::{rds_bits, Modulation, Transmitter};

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.fm-receive";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The shortest and the longest recording, in seconds.
pub const SECONDS: (f64, f64) = (0.5, 3.0);
/// The highest IQ sample rate, in Hz; every rate is a whole multiple of the receiver's
/// composite rate ([`COMPOSITE_RATE`], 400 kS/s).
pub const MAX_RATE_HZ: u32 = 2_400_000;
/// The most IQ samples one request runs, seconds times the rate.
pub const MAX_IQ_SAMPLES: u64 = 2_400_000;
/// The tones a channel may carry, in Hz, both ends included.
pub const TONE_HZ: (f64, f64) = (100.0, 15_000.0);
/// How far apart the two tones of a stereo station must be, in Hz, to be measured apart.
pub const MIN_TONE_SPACING_HZ: f64 = 200.0;
/// The audio's peak deviation a request may ask for, in Hz (the station's limiter takes the
/// pilot's and RDS's share and the pre-emphasis lift off it).
pub const DEVIATION_HZ: (f64, f64) = (1_000.0, 75_000.0);
/// The carrier's level and the noise's total power, in dB relative to full scale.
pub const LEVEL_DBFS: (f64, f64) = (-100.0, 0.0);
pub const NOISE_DBFS: (f64, f64) = (-140.0, 0.0);
/// The de-emphasis time constants a request may ask for, in microseconds (Europe, the Americas).
pub const TAU_US: [u32; 2] = [50, 75];
/// The highest RDS programme type, and the longest station name and RadioText.
pub const MAX_PTY: u8 = 31;
pub const MAX_PS_CHARS: usize = 8;
pub const MAX_RT_CHARS: usize = 63;
/// The audio a measure reads: the last this many samples of each channel (0.34 s at 48 kHz).
pub const ANALYSIS_SAMPLES: usize = 16_384;
/// A tone's power is the power within this many Hz of it.
pub const TONE_WIDTH_HZ: f64 = 30.0;
/// The audio band SINAD is measured over, in Hz.
pub const AUDIO_BAND_HZ: (f64, f64) = (50.0, 15_000.0);
/// The IQ block the station is streamed through the receiver in.
pub const BLOCK: usize = 65_536;
/// The steps results are rounded to: dB to 0.01 dB (none beyond ±300 dB), fractions and
/// amplitudes to 1e-4.
pub const DB_PER: f64 = 100.0;
pub const LINEAR_PER: f64 = 1e4;
pub const LIMIT_DB: f64 = 300.0;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 8] = [
    ("station", "broadcast FM at rate_hz, offset_hz from the centre, level_dbfs: left_hz in the left channel, right_hz in the right (0: silent), pre-emphasised by tau_us; in stereo the 19 kHz pilot at 9 % and L-R on 38 kHz; with rds the station's name (group 0A) and RadioText (group 2A) on 57 kHz at 4 %; the audio's deviation is deviation_hz less what the pilot, RDS and pre-emphasis need of 75 kHz"),
    ("mono", "without stereo the station sends left_hz alone and no pilot; right_hz must then be 0"),
    ("noise", "with noise_dbfs, complex Gaussian noise of that total power over the IQ band, from the seeded xorshift generator `seed` (Box-Muller)"),
    ("receiver", "the receiver tuned to offset_hz with the same tau_us, stereo output on: decimation to 400 kS/s in the planned stages, the channel filter (pass 110 kHz, stop 170 kHz), the discriminator, the pilot's loop, RDS and the audio path to 48 kHz"),
    ("measures", "over the last 16384 samples of each channel: sinad_db, a tone's power within 30 Hz of it over everything else from 50 Hz to 15 kHz (Blackman-Harris window); separation_db, a tone's level in its own channel over its level in the other, the worse of the two tones when both are sent"),
    ("readings", "level_dbfs, pilot_locked, pilot_level, stereo_share, audio_snr_db and rds are the receiver's own readings when the recording ends; audio_peak is the largest |sample| of the whole audio"),
    ("rds", "what the receiver decoded: a PI or a PTY is taken once two groups in a row agree, a name once its four segments came, a RadioText once it came whole; null until then"),
    ("precision", "every dB to 0.01 dB, every fraction and amplitude to 1e-4: the platform's sine, cosine, arctangent and logarithm may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}
fn default_seconds() -> f64 {
    1.0
}
fn default_rate() -> u32 {
    COMPOSITE_RATE
}
fn yes() -> bool {
    true
}
fn default_left() -> f64 {
    1_000.0
}
fn default_deviation() -> f64 {
    40_000.0
}
fn default_level() -> f64 {
    -10.0
}
fn default_tau() -> u32 {
    TAU_US[0]
}
fn default_seed() -> u32 {
    1
}

/// The station's Radio Data System.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RdsStation {
    /// The programme identification code, 0 to 65535.
    pub pi: u16,
    /// The programme type, 0 to 31; 0 when absent.
    #[serde(default)]
    pub pty: u8,
    /// The station's name, 1 to 8 printable ASCII characters (padded with spaces to 8).
    pub ps: String,
    /// The RadioText, up to 63 printable ASCII characters; none when absent.
    #[serde(default)]
    pub rt: String,
}

/// The input of `algoglyph.dsp.fm-receive`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FmReceiveRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// How long the station is received, in seconds, from 0.5 to 3; 1 when absent.
    #[serde(default = "default_seconds")]
    pub seconds: f64,
    /// The IQ sample rate, in Hz: a whole multiple of 400000 up to 2400000; 400000 when absent.
    #[serde(default = "default_rate")]
    pub rate_hz: u32,
    /// The carrier's distance from the centre of the band, in Hz; the channel (170 kHz either
    /// side) must fit within half the rate. 0 when absent.
    #[serde(default)]
    pub offset_hz: f64,
    /// Stereo (pilot and L-R) or mono; stereo when absent.
    #[serde(default = "yes")]
    pub stereo: bool,
    /// The left channel's tone (mono: the tone), in Hz, from 100 to 15000; 1000 when absent.
    #[serde(default = "default_left")]
    pub left_hz: f64,
    /// The right channel's tone, in Hz, from 100 to 15000, at least 200 Hz from left_hz; 0 (the
    /// right channel silent) when absent, and always 0 in mono.
    #[serde(default)]
    pub right_hz: f64,
    /// The audio's peak deviation, in Hz, from 1000 to 75000; 40000 when absent.
    #[serde(default = "default_deviation")]
    pub deviation_hz: f64,
    /// The carrier's level, in dBFS, from -100 to 0; -10 when absent.
    #[serde(default = "default_level")]
    pub level_dbfs: f64,
    /// The noise's total power over the IQ band, in dBFS, from -140 to 0; no noise when absent.
    #[serde(default)]
    pub noise_dbfs: Option<f64>,
    /// The pre-emphasis and de-emphasis time constant, in microseconds: 50 or 75; 50 when absent.
    #[serde(default = "default_tau")]
    pub tau_us: u32,
    /// The noise generator's seed, 1 to 4294967295; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u32,
    /// The station's RDS; none when absent.
    #[serde(default)]
    pub rds: Option<RdsStation>,
}

/// One decimation stage of the receiver's plan.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Stage {
    /// The stage's input rate, in Hz.
    pub rate_in_hz: u32,
    /// Its decimation factor.
    pub down: u32,
    /// Its filter's length.
    pub taps: u32,
}

/// A tone measured in its channel.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ToneMeasure {
    /// The tone, in Hz.
    pub tone_hz: f64,
    /// The tone's power over everything else in the audio band, in dB.
    pub sinad_db: f64,
}

/// What the receiver's RDS decoder read.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RdsReading {
    /// Whether the decoder holds block sync.
    pub synced: bool,
    /// The programme identification, once two groups in a row agreed on it.
    pub pi: Option<u16>,
    /// The programme type (0 until two groups in a row agreed on it).
    pub pty: u8,
    /// The station's name, once its four segments came.
    pub ps: Option<String>,
    /// The RadioText, once it came whole.
    pub rt: Option<String>,
    /// Groups and blocks read, blocks that failed their check, blocks read after correcting a
    /// burst of one or two bits.
    pub groups: u64,
    pub blocks: u64,
    pub block_errors: u64,
    pub corrected: u64,
    /// The symbols' eye opening, 0 to 1.
    pub quality: f64,
}

/// The output of `algoglyph.dsp.fm-receive`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FmReceiveResult {
    pub capability: String,
    pub contract_version: u32,
    /// The IQ samples the station sent.
    pub iq_samples: u32,
    /// The audio samples of each channel, at 48 kHz.
    pub audio_samples: u32,
    /// The receiver's decimation stages down to 400 kS/s (none at 400 kS/s).
    pub stages: Vec<Stage>,
    /// The channel's power after the channel filter, in dBFS (the S-meter).
    pub level_dbfs: f64,
    /// Whether the pilot's loop sits on a pilot.
    pub pilot_locked: bool,
    /// The pilot's amplitude as the loop reads it, a fraction of 75 kHz (a station sends 0.09).
    pub pilot_level: f64,
    /// How much of L-R the receiver mixes in, 0 (mono) to 1.
    pub stereo_share: f64,
    /// The audio's signal-to-noise ratio as the receiver estimates it, in dB.
    pub audio_snr_db: f64,
    /// The largest |sample| of the audio.
    pub audio_peak: f64,
    /// The left tone in the left channel.
    pub left: ToneMeasure,
    /// The right tone in the right channel; null in mono or when the right channel is silent.
    pub right: Option<ToneMeasure>,
    /// How far below its own channel a tone is heard in the other, in dB; null in mono.
    pub separation_db: Option<f64>,
    /// What RDS told.
    pub rds: RdsReading,
}

/// Why a request is refused: stable, like its class.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    /// Not JSON, or JSON of the wrong shape.
    MalformedRequest,
    /// The request is larger than `MAX_REQUEST_BYTES`.
    RequestTooLarge,
    /// A number is not finite or lies outside its range, or the tones do not fit the mode.
    InvalidParameter,
    /// The rate is not a whole multiple of 400000 Hz up to `MAX_RATE_HZ`.
    UnsupportedRate,
    /// The channel does not fit within half the rate at this offset.
    OffsetOutOfBand,
    /// Longer than `SECONDS.1`, or more than `MAX_IQ_SAMPLES` samples.
    TooManySamples,
    /// A PTY above 31, or a name or RadioText that is not printable ASCII of its length.
    InvalidRds,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 8] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::UnsupportedRate,
        Reason::OffsetOutOfBand,
        Reason::TooManySamples,
        Reason::InvalidRds,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManySamples => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

fn printable(text: &str) -> bool {
    text.bytes().all(|b| (b' '..=b'~').contains(&b))
}

/// The IQ samples a request asks for.
fn iq_samples(req: &FmReceiveRequest) -> f64 {
    (req.seconds * f64::from(req.rate_hz)).round()
}

/// Check a request against the contract and the limits: every client passes here.
pub fn validate(req: &FmReceiveRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    let within = |v: f64, (lo, hi): (f64, f64)| (lo..=hi).contains(&v);
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    if req.rate_hz == 0 || req.rate_hz % COMPOSITE_RATE != 0 || req.rate_hz > MAX_RATE_HZ {
        let message = format!("{} Hz is not a whole multiple of {COMPOSITE_RATE} Hz up to {MAX_RATE_HZ} Hz", req.rate_hz);
        return refuse(Reason::UnsupportedRate, "rate_hz", message);
    }
    if !(req.seconds >= SECONDS.0) {
        return refuse(Reason::InvalidParameter, "seconds", format!("{:?} s; at least {} s", req.seconds, SECONDS.0));
    }
    if req.seconds > SECONDS.1 || iq_samples(req) > MAX_IQ_SAMPLES as f64 {
        let message = format!("{:?} s at {} Hz; at most {} s and {MAX_IQ_SAMPLES} samples", req.seconds, req.rate_hz, SECONDS.1);
        return refuse(Reason::TooManySamples, "seconds", message);
    }
    if !req.offset_hz.is_finite() {
        return refuse(Reason::InvalidParameter, "offset_hz", format!("{:?} is not a number of Hz", req.offset_hz));
    }
    let half = f64::from(req.rate_hz) / 2.0;
    if req.offset_hz.abs() + CHANNEL_STOP > half {
        let message = format!("{:?} Hz: the channel reaches {CHANNEL_STOP} Hz either side, past half the rate, {half} Hz", req.offset_hz);
        return refuse(Reason::OffsetOutOfBand, "offset_hz", message);
    }
    if !within(req.left_hz, TONE_HZ) {
        return refuse(Reason::InvalidParameter, "left_hz", format!("{:?} Hz is not from {} to {} Hz", req.left_hz, TONE_HZ.0, TONE_HZ.1));
    }
    if req.right_hz != 0.0 {
        if !req.stereo {
            return refuse(Reason::InvalidParameter, "right_hz", "a mono station sends one tone: right_hz must be 0".into());
        }
        if !within(req.right_hz, TONE_HZ) {
            let message = format!("{:?} Hz is neither 0 nor from {} to {} Hz", req.right_hz, TONE_HZ.0, TONE_HZ.1);
            return refuse(Reason::InvalidParameter, "right_hz", message);
        }
        if (req.right_hz - req.left_hz).abs() < MIN_TONE_SPACING_HZ {
            let message = format!("{:?} Hz lies within {MIN_TONE_SPACING_HZ} Hz of left_hz", req.right_hz);
            return refuse(Reason::InvalidParameter, "right_hz", message);
        }
    }
    if !within(req.deviation_hz, DEVIATION_HZ) {
        let message = format!("{:?} Hz is not from {} to {} Hz", req.deviation_hz, DEVIATION_HZ.0, DEVIATION_HZ.1);
        return refuse(Reason::InvalidParameter, "deviation_hz", message);
    }
    if !within(req.level_dbfs, LEVEL_DBFS) {
        let message = format!("{:?} dBFS is not from {} to {} dBFS", req.level_dbfs, LEVEL_DBFS.0, LEVEL_DBFS.1);
        return refuse(Reason::InvalidParameter, "level_dbfs", message);
    }
    if let Some(n) = req.noise_dbfs {
        if !within(n, NOISE_DBFS) {
            return refuse(Reason::InvalidParameter, "noise_dbfs", format!("{n:?} dBFS is not from {} to {} dBFS", NOISE_DBFS.0, NOISE_DBFS.1));
        }
    }
    if !TAU_US.contains(&req.tau_us) {
        return refuse(Reason::InvalidParameter, "tau_us", format!("{} us; 50 or 75", req.tau_us));
    }
    if req.seed == 0 {
        return refuse(Reason::InvalidParameter, "seed", "the seed is at least 1".into());
    }
    if let Some(rds) = &req.rds {
        if rds.pty > MAX_PTY {
            return refuse(Reason::InvalidRds, "rds.pty", format!("{}; at most {MAX_PTY}", rds.pty));
        }
        if rds.ps.is_empty() || rds.ps.len() > MAX_PS_CHARS || !printable(&rds.ps) {
            return refuse(Reason::InvalidRds, "rds.ps", format!("{:?}: 1 to {MAX_PS_CHARS} printable ASCII characters", rds.ps));
        }
        if rds.rt.len() > MAX_RT_CHARS || !printable(&rds.rt) {
            return refuse(Reason::InvalidRds, "rds.rt", format!("{:?}: up to {MAX_RT_CHARS} printable ASCII characters", rds.rt));
        }
    }
    Ok(())
}

/// The power of `x` within [`TONE_WIDTH_HZ`] of `f`, as [`measure::sinad`] sums a tone.
fn tone_power(x: &[f32], f: f64) -> f64 {
    let (df, p) = measure::power_spectrum(x, f64::from(AUDIO_RATE));
    let (c, w) = ((f / df).round() as isize, (TONE_WIDTH_HZ / df).ceil() as isize);
    (c - w..=c + w).filter(|&k| k >= 0 && (k as usize) < p.len()).map(|k| p[k as usize]).sum()
}

fn sinad(x: &[f32], f: f64) -> f64 {
    measure::sinad(x, f64::from(AUDIO_RATE), &[f], f, AUDIO_BAND_HZ, TONE_WIDTH_HZ).sinad_db
}

fn db(x: f64) -> f64 {
    round(x, DB_PER, LIMIT_DB)
}

fn linear(x: f64) -> f64 {
    round(x, LINEAR_PER, f64::MAX)
}

/// A tone's level in its own channel over its level in the other, in dB.
fn crosstalk(own: &[f32], other: &[f32], f: f64) -> f64 {
    10.0 * (tone_power(own, f).max(1e-300) / tone_power(other, f).max(1e-300)).log10()
}

/// Send the station, receive it and measure what came out.
pub fn receive(req: &FmReceiveRequest) -> Result<FmReceiveResult, ContractError> {
    validate(req)?;
    let rate = f64::from(req.rate_hz);
    let tau = if req.tau_us == 75 { 75e-6 } else { 50e-6 };
    let mut tx = Transmitter::new(rate, Modulation::Wfm, req.offset_hz, req.level_dbfs, req.left_hz, req.deviation_hz);
    tx.set_preemphasis(tau);
    if req.stereo {
        tx.set_stereo(req.right_hz);
    }
    if let Some(rds) = &req.rds {
        tx.set_rds(rds_bits(rds.pi, rds.pty, &rds.ps, &rds.rt));
    }
    if let Some(n) = req.noise_dbfs {
        tx.set_noise(n, u64::from(req.seed));
    }
    let mut rx = WfmReceiver::new(req.rate_hz, req.offset_hz, tau).expect("validate admits only a rate and an offset the plan takes");
    rx.stereo_out = true;
    let total = iq_samples(req) as usize;
    let (mut iq, mut audio) = (Vec::with_capacity(BLOCK), Vec::new());
    let mut sent = 0;
    while sent < total {
        let n = BLOCK.min(total - sent);
        iq.clear();
        tx.process(n, &mut iq);
        rx.process(&iq, &mut audio);
        sent += n;
    }
    let left_all: Vec<f32> = audio.iter().step_by(2).copied().collect();
    let right_all: Vec<f32> = audio.iter().skip(1).step_by(2).copied().collect();
    let from = left_all.len().saturating_sub(ANALYSIS_SAMPLES);
    let (l, r) = (&left_all[from..], &right_all[from..]);
    let right = (req.stereo && req.right_hz > 0.0).then(|| ToneMeasure { tone_hz: req.right_hz, sinad_db: db(sinad(r, req.right_hz)) });
    let separation_db = req.stereo.then(|| {
        let left_tone = crosstalk(l, r, req.left_hz);
        db(if req.right_hz > 0.0 { left_tone.min(crosstalk(r, l, req.right_hz)) } else { left_tone })
    });
    let st = &rx.rds.state;
    Ok(FmReceiveResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        iq_samples: total as u32,
        audio_samples: left_all.len() as u32,
        stages: rx.plan().iter().map(|s| Stage { rate_in_hz: s.rate_in as u32, down: s.down as u32, taps: s.taps as u32 }).collect(),
        level_dbfs: db(f64::from(rx.level_db)),
        pilot_locked: rx.pilot_locked(),
        pilot_level: linear(rx.stereo.pll.level()),
        stereo_share: linear(f64::from(rx.separation)),
        audio_snr_db: db(f64::from(rx.blend.snr_db)),
        audio_peak: linear(audio.iter().fold(0.0f32, |m, v| m.max(v.abs())).into()),
        left: ToneMeasure { tone_hz: req.left_hz, sinad_db: db(sinad(l, req.left_hz)) },
        right,
        separation_db,
        rds: RdsReading {
            synced: rx.rds.synced(),
            pi: st.pi,
            pty: st.pty,
            ps: st.ps.clone(),
            rt: st.rt.clone(),
            groups: st.groups,
            blocks: st.blocks,
            block_errors: st.block_errors,
            corrected: st.corrected,
            quality: linear(f64::from(rx.rds_demod.quality)),
        },
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<FmReceiveResult, ContractError> {
    receive(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-fm-receive/reference.json");

    fn req() -> FmReceiveRequest {
        serde_json::from_str("{}").unwrap()
    }

    fn refused(change: impl FnOnce(&mut FmReceiveRequest)) -> (ErrorCode, Reason, String) {
        let mut r = req();
        change(&mut r);
        let e = receive(&r).unwrap_err();
        (e.code, e.reason, e.field.unwrap_or_default())
    }

    #[test]
    fn the_reference_station_is_received_in_stereo_with_its_name() {
        let out = handle(REFERENCE).unwrap();
        let input: FmReceiveRequest = serde_json::from_str(REFERENCE).unwrap();
        let rds = input.rds.as_ref().unwrap();
        assert!(out.pilot_locked, "{out:?}");
        assert!((out.pilot_level - 0.09).abs() < 0.01, "{}", out.pilot_level);
        assert!(out.stereo_share > 0.9, "{}", out.stereo_share);
        assert!(out.separation_db.unwrap() > 20.0, "{out:?}");
        assert!(out.left.sinad_db > 20.0 && out.right.as_ref().unwrap().sinad_db > 20.0, "{out:?}");
        assert_eq!(out.rds.pi, Some(rds.pi), "{:?}", out.rds);
        assert_eq!(out.rds.pty, rds.pty);
        assert_eq!(out.rds.ps.as_deref(), Some(format!("{:<8}", rds.ps).as_str()), "{:?}", out.rds);
        assert!(out.rds.synced && out.rds.block_errors * 20 <= out.rds.blocks, "{:?}", out.rds);
        assert_eq!(out.iq_samples as f64, input.seconds * 400_000.0);
        assert!(out.stages.is_empty(), "at 400 kS/s the receiver has no stages");
        assert!((out.level_dbfs - input.level_dbfs).abs() < 0.5, "{}", out.level_dbfs);
        assert!(out.audio_peak > 0.1 && out.audio_peak < 1.5, "{}", out.audio_peak);
    }

    #[test]
    fn a_mono_station_has_no_pilot_and_no_separation() {
        let out = receive(&FmReceiveRequest { stereo: false, seconds: 0.5, ..req() }).unwrap();
        assert!(!out.pilot_locked);
        assert_eq!((out.stereo_share, out.separation_db, out.right.clone()), (0.0, None, None));
        assert!(out.left.sinad_db > 40.0, "{out:?}");
        assert_eq!(out.rds.pi, None);
        assert!(!out.rds.synced);
        // 0.5 s at 48 kHz
        assert!(out.audio_samples > 23_000 && out.audio_samples <= 24_000, "{}", out.audio_samples);
    }

    #[test]
    fn a_left_only_station_is_heard_on_the_left() {
        let out = receive(&req()).unwrap();
        assert!(out.pilot_locked && out.right.is_none());
        // one second: the stereo share is still gliding up over the measured tail
        assert!(out.separation_db.unwrap() > 15.0, "{out:?}");
    }

    #[test]
    fn noise_lowers_the_sinad() {
        let clean = receive(&FmReceiveRequest { stereo: false, seconds: 0.5, ..req() }).unwrap();
        let noisy = receive(&FmReceiveRequest { stereo: false, seconds: 0.5, noise_dbfs: Some(-25.0), seed: 3, ..req() }).unwrap();
        assert!(noisy.left.sinad_db < clean.left.sinad_db - 10.0, "{} {}", noisy.left.sinad_db, clean.left.sinad_db);
        assert!(noisy.audio_snr_db < clean.audio_snr_db, "{} {}", noisy.audio_snr_db, clean.audio_snr_db);
    }

    #[test]
    fn a_faster_rate_is_planned_in_stages_and_an_offset_station_is_found() {
        let out = receive(&FmReceiveRequest { rate_hz: 1_200_000, offset_hz: -250_000.0, seconds: 0.5, stereo: false, ..req() }).unwrap();
        assert_eq!(out.stages.iter().map(|s| (s.rate_in_hz, s.down)).collect::<Vec<_>>(), [(1_200_000, 3)]);
        assert!(out.stages[0].taps > 1);
        assert!(out.left.sinad_db > 40.0, "{out:?}");
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        let most = FmReceiveRequest { rate_hz: MAX_RATE_HZ, seconds: 1.0, stereo: false, ..req() };
        assert_eq!(receive(&most).unwrap().iq_samples as u64, MAX_IQ_SAMPLES);
        for (r, field) in [
            (FmReceiveRequest { seconds: 1.000_001, ..most.clone() }, "seconds"),
            (FmReceiveRequest { seconds: SECONDS.1 + 0.001, ..req() }, "seconds"),
        ] {
            let e = receive(&r).unwrap_err();
            assert_eq!((e.code, e.reason, e.field.as_deref()), (ErrorCode::LimitExceeded, Reason::TooManySamples, Some(field)));
        }
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        use ErrorCode::InvalidInput;
        let is = |got: (ErrorCode, Reason, String), reason, field: &str| assert_eq!(got, (InvalidInput, reason, field.to_owned()));
        let rds = || Some(RdsStation { pi: 1, pty: 0, ps: "A".into(), rt: String::new() });
        is(refused(|r| r.rate_hz = 0), Reason::UnsupportedRate, "rate_hz");
        is(refused(|r| r.rate_hz = 500_000), Reason::UnsupportedRate, "rate_hz");
        is(refused(|r| r.rate_hz = MAX_RATE_HZ + COMPOSITE_RATE), Reason::UnsupportedRate, "rate_hz");
        is(refused(|r| r.seconds = 0.49), Reason::InvalidParameter, "seconds");
        is(refused(|r| r.seconds = f64::NAN), Reason::InvalidParameter, "seconds");
        is(refused(|r| r.offset_hz = f64::INFINITY), Reason::InvalidParameter, "offset_hz");
        is(refused(|r| r.offset_hz = 30_001.0), Reason::OffsetOutOfBand, "offset_hz");
        assert!(validate(&FmReceiveRequest { offset_hz: -30_000.0, ..req() }).is_ok(), "the channel may reach half the rate");
        is(refused(|r| r.left_hz = 99.0), Reason::InvalidParameter, "left_hz");
        is(refused(|r| r.left_hz = 15_001.0), Reason::InvalidParameter, "left_hz");
        is(refused(|r| r.right_hz = 50.0), Reason::InvalidParameter, "right_hz");
        is(refused(|r| r.right_hz = 1_100.0), Reason::InvalidParameter, "right_hz");
        is(refused(|r| (r.stereo, r.right_hz) = (false, 3_000.0)), Reason::InvalidParameter, "right_hz");
        is(refused(|r| r.deviation_hz = 75_001.0), Reason::InvalidParameter, "deviation_hz");
        is(refused(|r| r.level_dbfs = 0.5), Reason::InvalidParameter, "level_dbfs");
        is(refused(|r| r.noise_dbfs = Some(-141.0)), Reason::InvalidParameter, "noise_dbfs");
        is(refused(|r| r.tau_us = 60), Reason::InvalidParameter, "tau_us");
        is(refused(|r| r.seed = 0), Reason::InvalidParameter, "seed");
        is(refused(|r| r.rds = Some(RdsStation { pty: 32, ..rds().unwrap() })), Reason::InvalidRds, "rds.pty");
        is(refused(|r| r.rds = Some(RdsStation { ps: String::new(), ..rds().unwrap() })), Reason::InvalidRds, "rds.ps");
        is(refused(|r| r.rds = Some(RdsStation { ps: "NINE CHAR".into(), ..rds().unwrap() })), Reason::InvalidRds, "rds.ps");
        is(refused(|r| r.rds = Some(RdsStation { ps: "Ž".into(), ..rds().unwrap() })), Reason::InvalidRds, "rds.ps");
        is(refused(|r| r.rds = Some(RdsStation { rt: "x".repeat(64), ..rds().unwrap() })), Reason::InvalidRds, "rds.rt");
        is(refused(|r| r.rds = Some(RdsStation { rt: "\n".into(), ..rds().unwrap() })), Reason::InvalidRds, "rds.rt");
        assert!(validate(&FmReceiveRequest { rds: rds(), ..req() }).is_ok());
        assert_eq!(refused(|r| r.contract_version = 2).0, ErrorCode::UnsupportedVersion);
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"gain":2}"#, Reason::MalformedRequest),
            (r#"{"rds":{"pi":1,"ps":"A","di":1}}"#, Reason::MalformedRequest),
            (r#"{"rds":{"pi":65536,"ps":"A"}}"#, Reason::MalformedRequest),
            (r#"{"seed":-1}"#, Reason::MalformedRequest),
            (r#"{"contract_version":2,"gain":2}"#, Reason::UnsupportedVersion),
        ] {
            assert_eq!(handle(text).unwrap_err().reason, reason, "{text}");
        }
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
    }

    #[test]
    fn the_reference_outputs_are_the_committed_ones() {
        // compared as JSON values: the committed text may come from any client (the CLI, the writer below)
        let value = |text: &str| serde_json::from_str::<serde_json::Value>(text).unwrap();
        let committed = include_str!("../../../fixtures/dsp-fm-receive/reference.result.json");
        let ours = respond(REFERENCE);
        // the answer in full on a mismatch: it is the fixture to commit (`just dsp-fixtures`)
        assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-fm-receive/reference.result.json differs; ours:\n{ours}");
    }

    #[test]
    #[ignore = "writes the fixture; run with --ignored after changing the receiver (just dsp-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-fm-receive");
        std::fs::write(format!("{dir}/reference.result.json"), respond(REFERENCE) + "\n").unwrap();
    }
}
