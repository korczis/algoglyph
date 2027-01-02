//! `algoglyph.dsp.mode-s`, contract version 1: what aircraft say on 1090 MHz, as JSON. A request
//! carries frames as hexadecimal and has them read, or describes aircraft and has the whole way
//! run: [`Squitters`] puts them on the air in noise, [`ModeSReceiver`] receives the band, and the
//! answer holds the frames it got. This module holds the shapes, the limits and the refusals.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::mode_s::{Frame, ModeSReceiver, RATES};
use crate::dsp::squitter::{Message, SpeedKind, Tracker, LONG, SHORT};
use crate::dsp::synth::{Aircraft, Squitters};
use crate::dsp::C32;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.mode-s";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The sample rates of a described band, in Hz, both ends included.
pub const RATE_HZ: (u32, u32) = RATES;
/// The most frames a request may carry, and the most aircraft it may describe.
pub const MAX_FRAMES: usize = 256;
pub const MAX_AIRCRAFT: usize = 16;
/// The most samples of a described band: seconds times rate_hz.
pub const MAX_SAMPLES: f64 = 6_000_000.0;
/// The levels of pulses and of noise, in dBFS.
pub const LEVEL_DBFS: (f64, f64) = (-100.0, 0.0);
/// The times a carried frame may have, in seconds.
pub const AT_S: (f64, f64) = (0.0, 1e9);

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 7] = [
    ("signal", "either frames, read as they stand, or aircraft, sent and received: each flies on along a great circle's tangent from where it is at the first sample and sends a position and a velocity about twice a second and its callsign about every five, at times its address decides"),
    ("noise", "complex Gaussian noise of total power noise_dbfs over the whole band, from the seeded xorshift generator `seed` (Box-Muller); level_dbfs is the height of the pulses"),
    ("parity", "CRC-24, generator 0x1FFF409. A carried frame whose parity fails is not repaired; its index is in unread. In a received one a single bit is repaired in formats 17 and 18, when the parity locates it and the receiver held it among its most doubtful"),
    ("formats", "11 (all-call reply), 17 and 18 (extended squitter); in those identification, airborne position (barometric in 25 ft steps, or satellite height) and airborne velocity are read, other types give their address and type code"),
    ("position", "a report is paired with the newest of the other parity from the same address at most 10 s older (compact position reporting, global decoding); a report without a pair, or with one across a change of longitude zones, has no position"),
    ("time", "at_s is seconds from the first sample to the frame's first pulse, or the time the request gave. Times are rounded to a microsecond before a limit is held against the time between two"),
    ("precision", "latitude and longitude to 1e-5 degrees, about what a report resolves; at_s to 1e-6 s, level_dbfs to 0.1 dB, confidence to 0.01, speed to 0.1 kt, track to 0.1 degrees, altitude to 1 ft. The platform's sine may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn default_rate() -> u32 {
    2_400_000
}

fn default_seconds() -> f64 {
    1.2
}

fn default_noise() -> f64 {
    -40.0
}

fn default_seed() -> u32 {
    1
}

fn default_category() -> String {
    "A3".into()
}

fn default_level() -> f64 {
    -20.0
}

/// A frame to read.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GivenFrame {
    /// Its 7 or 14 bytes as hexadecimal digits.
    pub hex: String,
    /// When it was received, in seconds, no earlier than the frame before it; 0 when absent.
    #[serde(default)]
    pub at_s: f64,
}

/// An aircraft to put on the air.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GivenAircraft {
    /// Its address, up to six hexadecimal digits.
    pub icao: String,
    /// Its callsign, up to 8 of A-Z, 0-9 and space; empty when absent.
    #[serde(default)]
    pub callsign: String,
    /// Its category, a letter A to D and a digit 0 to 7; A3, a large aeroplane, when absent.
    #[serde(default = "default_category")]
    pub category: String,
    /// Its latitude at the first sample, in degrees, -90 to 90.
    pub lat: f64,
    /// Its longitude at the first sample, in degrees, -180 to 180.
    pub lon: f64,
    /// Its altitude, in feet, -1000 to 50175.
    pub altitude_ft: f64,
    /// Its speed over ground, in knots, 0 to 1022; 0 when absent.
    #[serde(default)]
    pub speed_kt: f64,
    /// Its track, in degrees clockwise from north; 0 when absent.
    #[serde(default)]
    pub track_deg: f64,
    /// Its climb, in feet per minute, up positive, at most 32640 either way; 0 when absent.
    #[serde(default)]
    pub climb_fpm: f64,
    /// The height of its pulses, in dBFS, -100 to 0; -20 when absent.
    #[serde(default = "default_level")]
    pub level_dbfs: f64,
    /// Its carrier's distance from 1090 MHz, in Hz, at most 1000000 either way; 0 when absent.
    #[serde(default)]
    pub carrier_hz: f64,
}

/// The input of `algoglyph.dsp.mode-s`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ModeSRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// Frames to read, at most 256. Without them `aircraft` describes a band to receive.
    #[serde(default)]
    pub frames: Vec<GivenFrame>,
    /// The aircraft of a described band, at most 16.
    #[serde(default)]
    pub aircraft: Vec<GivenAircraft>,
    /// The band's sample rate, in Hz, 2000000 to 24000000; 2400000 when absent.
    #[serde(default = "default_rate")]
    pub rate_hz: u32,
    /// How long it is received, in seconds: at most 6000000 samples; 1.2 when absent.
    #[serde(default = "default_seconds")]
    pub seconds: f64,
    /// The total power of its noise, in dBFS, -100 to 0; -40 when absent.
    #[serde(default = "default_noise")]
    pub noise_dbfs: f64,
    /// The noise generator's seed, 1 to 4294967295; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u32,
}

/// What a velocity is measured against.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum SpeedOver {
    Ground,
    IndicatedAir,
    TrueAir,
}

/// A frame read.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadFrame {
    /// When its first pulse came, in seconds.
    pub at_s: f64,
    /// Its bytes, as hexadecimal digits, after any repair.
    pub hex: String,
    /// The downlink format: 11, 17 or 18.
    pub df: u8,
    /// The address, six hexadecimal digits.
    pub icao: String,
    /// The type code of an extended squitter; 0 without one.
    pub type_code: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub callsign: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub category: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub altitude_ft: Option<f64>,
    /// Whether the altitude is a height by satellite and not by air pressure.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub altitude_by_satellite: Option<bool>,
    /// Whether a position report is odd.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub odd: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lat: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lon: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed_kt: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed_over: Option<SpeedOver>,
    /// The track over ground, or the heading beside an airspeed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub track_deg: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub climb_fpm: Option<f64>,
    /// The height of its pulses, in dBFS; only of a received frame.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub level_dbfs: Option<f64>,
    /// How sure its most doubtful bit was, 0 to 1; only of a received frame.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confidence: Option<f64>,
    /// The bits repaired, 0 or 1; only of a received frame.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub repaired: Option<u32>,
}

/// The output of `algoglyph.dsp.mode-s`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ModeSResult {
    pub capability: String,
    pub contract_version: u32,
    /// The frames sent whole within the time, or carried by the request.
    pub sent: u32,
    /// The frames read, in the order they came.
    pub frames: Vec<ReadFrame>,
    /// The carried frames that are no frame of formats 11, 17 or 18 with a good parity, by index.
    pub unread: Vec<u32>,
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
    /// A number is not finite or lies outside its range.
    InvalidParameter,
    /// A frame is not 14 or 28 hexadecimal digits, or comes before the one ahead of it.
    InvalidFrame,
    /// An aircraft has a value that cannot be sent.
    InvalidAircraft,
    /// Neither frames nor aircraft, or both.
    InvalidSignal,
    /// More than `MAX_FRAMES` frames or `MAX_AIRCRAFT` aircraft.
    TooManyFrames,
    TooManyAircraft,
    /// A band longer than `MAX_SAMPLES`.
    TooManySamples,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 10] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::InvalidFrame,
        Reason::InvalidAircraft,
        Reason::InvalidSignal,
        Reason::TooManyFrames,
        Reason::TooManyAircraft,
        Reason::TooManySamples,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManyFrames | Reason::TooManyAircraft | Reason::TooManySamples => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

fn refusal(reason: Reason, field: &str, message: String) -> ContractError {
    ContractError::new(reason, Some(field), message)
}

/// Check a request against the contract and the limits: every client passes here.
pub fn validate(req: &ModeSRequest) -> Result<(), ContractError> {
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    match (req.frames.len(), req.aircraft.len()) {
        (0, 0) => return Err(refusal(Reason::InvalidSignal, "frames", "nothing to read: give frames, or aircraft to receive".into())),
        (1.., 1..) => return Err(refusal(Reason::InvalidSignal, "aircraft", "frames are read as they stand: aircraft describe another band".into())),
        (n, _) if n > MAX_FRAMES => return Err(refusal(Reason::TooManyFrames, "frames", format!("{n} frames; at most {MAX_FRAMES}"))),
        (_, n) if n > MAX_AIRCRAFT => return Err(refusal(Reason::TooManyAircraft, "aircraft", format!("{n} aircraft; at most {MAX_AIRCRAFT}"))),
        _ => {}
    }
    if !(RATE_HZ.0..=RATE_HZ.1).contains(&req.rate_hz) {
        let message = format!("{} Hz is not from {} to {} Hz", req.rate_hz, RATE_HZ.0, RATE_HZ.1);
        return Err(refusal(Reason::InvalidParameter, "rate_hz", message));
    }
    if !(LEVEL_DBFS.0..=LEVEL_DBFS.1).contains(&req.noise_dbfs) {
        let message = format!("{:?} dBFS is not from {} to {} dBFS", req.noise_dbfs, LEVEL_DBFS.0, LEVEL_DBFS.1);
        return Err(refusal(Reason::InvalidParameter, "noise_dbfs", message));
    }
    if req.seed == 0 {
        return Err(refusal(Reason::InvalidParameter, "seed", "the seed is at least 1".into()));
    }
    if !(req.seconds > 0.0 && req.seconds.is_finite()) {
        return Err(refusal(Reason::InvalidParameter, "seconds", format!("{:?} s is no time to receive", req.seconds)));
    }
    let samples = req.seconds * f64::from(req.rate_hz);
    if samples > MAX_SAMPLES {
        return Err(refusal(Reason::TooManySamples, "seconds", format!("{samples:.0} samples; at most {MAX_SAMPLES}")));
    }
    Ok(())
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02X}")).collect()
}

/// The bytes of the frames a request carries, with their times.
fn given(frames: &[GivenFrame]) -> Result<Vec<(Vec<u8>, f64)>, ContractError> {
    let mut before = AT_S.0;
    let one = |(k, f): (usize, &GivenFrame)| {
        let digits = f.hex.as_bytes();
        let digit = |c: u8| char::from(c).to_digit(16).map(|d| d as u8);
        let byte = |p: &[u8]| Some((digit(p[0])? << 4) | digit(p[1])?);
        let bytes: Option<Vec<u8>> = digits.chunks_exact(2).map(byte).collect();
        let bytes = bytes.filter(|_| digits.len() == 2 * SHORT || digits.len() == 2 * LONG);
        let bytes = bytes.ok_or_else(|| {
            let message = format!("a frame is {} or {} hexadecimal digits", 2 * SHORT, 2 * LONG);
            refusal(Reason::InvalidFrame, &format!("frames[{k}].hex"), message)
        })?;
        if !(before..=AT_S.1).contains(&f.at_s) {
            let message = format!("{:?} s is not from {before:?} to {} s: frames come in order", f.at_s, AT_S.1);
            return Err(refusal(Reason::InvalidFrame, &format!("frames[{k}].at_s"), message));
        }
        before = f.at_s;
        Ok((bytes, f.at_s))
    };
    frames.iter().enumerate().map(one).collect()
}

/// The aircraft a request describes.
fn craft(k: usize, a: &GivenAircraft) -> Result<Aircraft, ContractError> {
    let no = |field: &str, message: String| refusal(Reason::InvalidAircraft, &format!("aircraft[{k}].{field}"), message);
    let hexadecimal = |s: &str, len: usize| {
        let good = !s.is_empty() && s.len() <= len && s.bytes().all(|c| c.is_ascii_hexdigit());
        good.then(|| u32::from_str_radix(s, 16).ok()).flatten()
    };
    let icao = hexadecimal(&a.icao, 6).ok_or_else(|| no("icao", format!("{:?} is not up to six hexadecimal digits", a.icao)))?;
    let name = a.callsign.as_bytes();
    if name.len() > 8 || !name.iter().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || *c == b' ') {
        return Err(no("callsign", format!("{:?} is not up to 8 of A-Z, 0-9 and space", a.callsign)));
    }
    let mut callsign = [b' '; 8];
    callsign[..name.len()].copy_from_slice(name);
    let category = match a.category.as_bytes() {
        [letter @ b'A'..=b'D', number @ b'0'..=b'7'] => ((letter - b'A' + 10) << 4) | (number - b'0'),
        _ => return Err(no("category", format!("{:?} is not a letter A to D and a digit 0 to 7", a.category))),
    };
    let ranges = [
        ("lat", a.lat, (-90.0, 90.0)),
        ("lon", a.lon, (-180.0, 180.0)),
        ("altitude_ft", a.altitude_ft, (-1000.0, 50_175.0)),
        ("speed_kt", a.speed_kt, (0.0, 1022.0)),
        ("track_deg", a.track_deg, (-360.0, 360.0)),
        ("climb_fpm", a.climb_fpm, (-32_640.0, 32_640.0)),
        ("level_dbfs", a.level_dbfs, LEVEL_DBFS),
        ("carrier_hz", a.carrier_hz, (-1e6, 1e6)),
    ];
    for (field, v, (lo, hi)) in ranges {
        if !(lo..=hi).contains(&v) {
            return Err(no(field, format!("{v:?} is not from {lo} to {hi}")));
        }
    }
    Ok(Aircraft {
        icao,
        callsign,
        category,
        lat: a.lat,
        lon: a.lon,
        altitude_ft: a.altitude_ft,
        speed_kt: a.speed_kt,
        track_deg: a.track_deg,
        vertical_fpm: a.climb_fpm,
        level_db: a.level_dbfs,
        carrier_hz: a.carrier_hz,
    })
}

fn written(m: &Message, bytes: &[u8], at: f64, position: Option<(f64, f64)>) -> ReadFrame {
    let v = m.velocity;
    let tenth = |x: f64| round(x, 10.0, 1e5);
    let degrees = |x: f64| round(x, 1e5, 360.0);
    ReadFrame {
        at_s: round(at, 1e6, AT_S.1),
        hex: hex(bytes),
        df: m.df,
        icao: format!("{:06X}", m.icao),
        type_code: m.type_code,
        callsign: m.callsign.map(|c| String::from_utf8_lossy(&c).trim_end().to_owned()),
        category: m.category.map(|c| format!("{c:X}")),
        altitude_ft: m.altitude.map(|a| round(a.feet, 1.0, 1e6)),
        altitude_by_satellite: m.altitude.map(|a| a.gnss),
        odd: m.cpr.map(|c| c.odd),
        lat: position.map(|p| degrees(p.0)),
        lon: position.map(|p| degrees(p.1)),
        speed_kt: v.and_then(|v| v.speed_kt).map(tenth),
        speed_over: v.map(|v| match v.kind {
            SpeedKind::Ground => SpeedOver::Ground,
            SpeedKind::Indicated => SpeedOver::IndicatedAir,
            SpeedKind::True => SpeedOver::TrueAir,
        }),
        track_deg: v.and_then(|v| v.track_deg).map(tenth),
        climb_fpm: v.and_then(|v| v.vertical_fpm),
        level_dbfs: None,
        confidence: None,
        repaired: None,
    }
}

fn received(f: &Frame) -> ReadFrame {
    ReadFrame {
        level_dbfs: Some(round(f64::from(f.level_db), 10.0, 300.0)),
        confidence: Some(round(f64::from(f.confidence), 100.0, 1.0)),
        repaired: Some(f.repaired),
        ..written(&f.message, f.bytes(), f.at, f.position)
    }
}

/// Read or receive the frames of one request.
pub fn receive(req: &ModeSRequest) -> Result<ModeSResult, ContractError> {
    validate(req)?;
    let mut result = ModeSResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        sent: req.frames.len() as u32,
        frames: Vec::new(),
        unread: Vec::new(),
    };
    if !req.frames.is_empty() {
        let mut tracker = Tracker::new();
        for (k, (bytes, at)) in given(&req.frames)?.into_iter().enumerate() {
            match Message::read(&bytes) {
                Some(m) => {
                    // version 1 gives no position on the ground
                    let position = tracker.take(&m, at).filter(|_| m.cpr.is_some());
                    result.frames.push(written(&m, &bytes, at, position));
                }
                None => result.unread.push(k as u32),
            }
        }
        return Ok(result);
    }
    let rate = f64::from(req.rate_hz);
    let mut sky = Squitters::new(rate, 0.0);
    for (k, a) in req.aircraft.iter().enumerate() {
        sky.add(craft(k, a)?);
    }
    sky.set_noise(req.noise_dbfs, u64::from(req.seed));
    let mut receiver = ModeSReceiver::new(req.rate_hz, 0.0).expect("the rate is validated");
    let mut iq: Vec<C32> = Vec::new();
    let mut left = (req.seconds * rate) as usize;
    while left > 0 {
        iq.clear();
        let n = left.min(1 << 16);
        sky.process(n, &mut iq);
        result.frames.extend(receiver.process(&iq).iter().map(received));
        left -= n;
    }
    result.sent = sky.sent() as u32;
    // what the receiver still holds comes out with silence behind it
    let rest = receiver.process(&vec![C32::default(); receiver.latency()]);
    result.frames.extend(rest.iter().map(received));
    Ok(result)
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<ModeSResult, ContractError> {
    receive(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::PAIRING_S;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-mode-s/reference.json");
    const FRAMES: &str = include_str!("../../../fixtures/dsp-mode-s/frames.json");

    fn req(text: &str) -> ModeSRequest {
        serde_json::from_str(text).unwrap()
    }

    #[test]
    fn carried_frames_are_read_and_paired_by_their_times() {
        let r = handle(FRAMES).unwrap();
        assert_eq!((r.sent, r.frames.len(), &r.unread[..]), (5, 4, &[3][..]));
        assert_eq!(r.frames[0].callsign.as_deref(), Some("KLM1023"));
        assert_eq!((r.frames[1].lat, r.frames[1].odd), (None, Some(true)));
        assert_eq!((r.frames[2].lat, r.frames[2].lon), (Some(52.2572), Some(3.91937)));
        assert_eq!((r.frames[3].speed_kt, r.frames[3].speed_over), (Some(159.2), Some(SpeedOver::Ground)));
        assert_eq!(r.frames[3].level_dbfs, None);
        let mut late = req(FRAMES);
        late.frames[2].at_s = late.frames[1].at_s + PAIRING_S + 0.1;
        late.frames.truncate(3);
        assert_eq!(receive(&late).unwrap().frames[2].lat, None);
        // ten seconds in decimal fractions are ten seconds
        let decimal = r#"{"frames":[{"hex":"8D40621D58C386435CC412692AD6","at_s":6.1},{"hex":"8D40621D58C382D690C8AC2863A7","at_s":16.1}]}"#;
        let last = receive(&req(decimal)).unwrap().frames.pop().unwrap();
        assert_eq!((last.lat, last.lon), (Some(52.2572), Some(3.91937)));
    }

    #[test]
    fn version_1_gives_an_aircraft_on_the_ground_no_position() {
        let mut r = req(FRAMES);
        r.frames = ["8D40621D58C382D690C8AC2863A7", "8D40621D58C386435CC412692AD6",
            "8C4841753AAB238733C8CD4020B1", "8C4841753A8A35323FAEBDAC702D"]
            .map(|hex| GivenFrame { hex: hex.into(), at_s: 0.0 }).to_vec();
        let frames = receive(&r).unwrap().frames;
        assert!(frames[1].lat.is_some());
        let last = &frames[3];
        assert_eq!((last.type_code, last.lat, last.odd, last.speed_kt), (7, None, None, None));
    }

    #[test]
    fn an_airspeed_says_which_and_what_is_left_out_has_its_default() {
        let mut r = req(FRAMES);
        // the published true airspeed, and the same as an indicated one of an invented aircraft
        let indicated = crate::dsp::synth::extended_squitter(0xABCDEF, 0x9B_06B6_2F18_9400);
        r.frames = [hex(&[0x8D, 0xA0, 0x5F, 0x21, 0x9B, 0x06, 0xB6, 0xAF, 0x18, 0x94, 0, 0xCB, 0xC3, 0x3F]), hex(&indicated)]
            .map(|hex| GivenFrame { hex, at_s: 0.0 }).to_vec();
        let said: Vec<_> = receive(&r).unwrap().frames.iter().map(|f| (f.speed_over, f.speed_kt)).collect();
        assert_eq!(said, [(Some(SpeedOver::TrueAir), Some(375.0)), (Some(SpeedOver::IndicatedAir), Some(375.0))]);
        let r = req(r#"{"aircraft":[{"icao":"ABCDEF","lat":50,"lon":14,"altitude_ft":3000}]}"#);
        let a = &r.aircraft[0];
        assert_eq!((a.category.as_str(), a.level_dbfs, a.callsign.as_str(), a.speed_kt), ("A3", -20.0, "", 0.0));
    }

    #[test]
    fn described_aircraft_are_received_as_described() {
        let r = handle(REFERENCE).unwrap();
        assert!(r.frames.len() as u32 >= r.sent - 1 && r.unread.is_empty(), "{} of {}", r.frames.len(), r.sent);
        for (icao, name, lat, lon, feet) in [("4B1805", "SWR123", 50.1, 14.26, 36_000.0), ("49D0C7", "OKTVR", 50.08, 14.44, 2_500.0)] {
            let own = || r.frames.iter().filter(|f| f.icao == icao);
            assert!(own().any(|f| f.callsign.as_deref() == Some(name)), "{icao}");
            let f = own().find(|f| f.lat.is_some()).unwrap();
            // 0.13 nautical miles in a second at 480 kt
            assert!((f.lat.unwrap() - lat).abs() < 4e-3 && (f.lon.unwrap() - lon).abs() < 6e-3, "{f:?}");
            assert!((f.altitude_ft.unwrap() - feet).abs() <= 50.0);
        }
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        let one = req(REFERENCE).aircraft[0].clone();
        let full = ModeSRequest { aircraft: vec![one.clone(); MAX_AIRCRAFT], seconds: 0.01, ..req(REFERENCE) };
        assert!(receive(&full).is_ok());
        let limit = |r: ModeSRequest| {
            let e = receive(&r).unwrap_err();
            assert_eq!(e.code, ErrorCode::LimitExceeded);
            e.reason
        };
        assert_eq!(limit(ModeSRequest { aircraft: vec![one; MAX_AIRCRAFT + 1], ..full.clone() }), Reason::TooManyAircraft);
        assert_eq!(limit(ModeSRequest { seconds: 2.51, ..req(REFERENCE) }), Reason::TooManySamples);
        let frame = req(FRAMES).frames[0].clone();
        let many = |n| ModeSRequest { frames: vec![frame.clone(); n], ..req(FRAMES) };
        assert_eq!(receive(&many(MAX_FRAMES)).unwrap().frames.len(), MAX_FRAMES);
        assert_eq!(limit(many(MAX_FRAMES + 1)), Reason::TooManyFrames);
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        let refused = |text: &str, change: &dyn Fn(&mut ModeSRequest)| {
            let mut r = req(text);
            change(&mut r);
            let e = receive(&r).unwrap_err();
            assert_eq!(e.code, ErrorCode::InvalidInput);
            (e.reason, e.field.unwrap_or_default())
        };
        let band: [(&dyn Fn(&mut ModeSRequest), Reason, &str); 15] = [
            (&|r| r.aircraft.clear(), Reason::InvalidSignal, "frames"),
            (&|r| r.frames = req(FRAMES).frames, Reason::InvalidSignal, "aircraft"),
            (&|r| r.rate_hz = 1_999_999, Reason::InvalidParameter, "rate_hz"),
            (&|r| r.noise_dbfs = 0.1, Reason::InvalidParameter, "noise_dbfs"),
            (&|r| r.seed = 0, Reason::InvalidParameter, "seed"),
            (&|r| r.seconds = 0.0, Reason::InvalidParameter, "seconds"),
            (&|r| r.seconds = f64::NAN, Reason::InvalidParameter, "seconds"),
            (&|r| r.aircraft[1].icao = "1234567".into(), Reason::InvalidAircraft, "aircraft[1].icao"),
            (&|r| r.aircraft[0].icao = "+1".into(), Reason::InvalidAircraft, "aircraft[0].icao"),
            (&|r| r.aircraft[0].callsign = "abc".into(), Reason::InvalidAircraft, "aircraft[0].callsign"),
            (&|r| r.aircraft[0].category = "E1".into(), Reason::InvalidAircraft, "aircraft[0].category"),
            (&|r| r.aircraft[0].lat = 90.5, Reason::InvalidAircraft, "aircraft[0].lat"),
            (&|r| r.aircraft[0].speed_kt = -1.0, Reason::InvalidAircraft, "aircraft[0].speed_kt"),
            (&|r| r.aircraft[0].level_dbfs = 1.0, Reason::InvalidAircraft, "aircraft[0].level_dbfs"),
            (&|r| r.aircraft[0].carrier_hz = 2e6, Reason::InvalidAircraft, "aircraft[0].carrier_hz"),
        ];
        for (change, reason, field) in band {
            assert_eq!(refused(REFERENCE, change), (reason, field.to_owned()));
        }
        for hex in ["", "8D4840D6202CC3711", "8D4840D6202CC371C32CE057609", "8D4840D6202CC371C32CE057609G", "é8D4840D6202CC371C32CE05760"] {
            let got = refused(FRAMES, &|r| r.frames[1].hex = hex.into());
            assert_eq!(got, (Reason::InvalidFrame, "frames[1].hex".into()), "{hex}");
        }
        assert_eq!(refused(FRAMES, &|r| r.frames[2].at_s = 0.5).1, "frames[2].at_s");
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"frames":[{"hex":"00","when":1}]}"#, Reason::MalformedRequest),
            (r#"{"contract_version":2,"iq":[]}"#, Reason::UnsupportedVersion),
        ] {
            assert_eq!(handle(text).unwrap_err().reason, reason, "{text}");
        }
        let newer = ModeSRequest { contract_version: 2, ..req(FRAMES) };
        assert_eq!(receive(&newer).unwrap_err().code, ErrorCode::UnsupportedVersion);
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
    }

    #[test]
    fn the_reference_outputs_are_the_committed_ones() {
        let value = |text: &str| serde_json::from_str::<serde_json::Value>(text).unwrap();
        for (request, committed, name) in [
            (REFERENCE, include_str!("../../../fixtures/dsp-mode-s/reference.result.json"), "reference"),
            (FRAMES, include_str!("../../../fixtures/dsp-mode-s/frames.result.json"), "frames"),
        ] {
            let ours = respond(request);
            assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-mode-s/{name}.result.json differs; ours:\n{ours}");
        }
    }

    #[test]
    #[ignore = "writes the fixtures; run with --ignored after changing the receiver (just dsp-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-mode-s");
        for (request, name) in [(REFERENCE, "reference"), (FRAMES, "frames")] {
            std::fs::write(format!("{dir}/{name}.result.json"), respond(request) + "\n").unwrap();
        }
    }
}
