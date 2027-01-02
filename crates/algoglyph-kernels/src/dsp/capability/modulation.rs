//! The modulations and waveforms of [`crate::dsp::modem`] as four capabilities, split by what a
//! receiver answers and not by family, so a new row of [`crate::dsp::modem::variants`] needs nothing
//! here:
//!
//! - `algoglyph.dsp.modulations`: the rows;
//! - `algoglyph.dsp.modem-symbols`: symbols sent, disturbed and read, beside the rate theory expects;
//! - `algoglyph.dsp.modem-audio`: a tone sent and heard;
//! - `algoglyph.dsp.modem-echo`: a target seen by a radar.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::modem::live::{self, Choice, Domain, Setting};
use crate::dsp::modem::metrics::Errors;
use crate::dsp::modem::radar::Target;
use crate::dsp::modem::theory::Expected;
use crate::dsp::modem::trial::{self, Channel, TrialError};
use crate::dsp::modem::variants::{self, Answer, Family, Variant, VARIANTS};
use crate::dsp::C32;

pub const LIST_ID: &str = "algoglyph.dsp.modulations";
pub const SYMBOLS_ID: &str = "algoglyph.dsp.modem-symbols";
pub const AUDIO_ID: &str = "algoglyph.dsp.modem-audio";
pub const ECHO_ID: &str = "algoglyph.dsp.modem-echo";
/// The version of the shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The most symbols a request may send, samples it may make, and points or samples it may be given back.
pub const MAX_SYMBOLS: u32 = 20_000;
pub const MAX_SAMPLES: usize = 1 << 21;
pub const MAX_SHOWN: u32 = 4096;
/// The seeds: whole numbers every client can hold exactly.
pub const MAX_SEED: u64 = (1 << 53) - 1;
/// The steps results are rounded to: signals and points to 1e-3, levels to 0.1 dB, distances and
/// speeds to 1e-2.
pub const POINT_PER: f64 = 1e3;
pub const DB_PER: f64 = 10.0;
pub const TARGET_PER: f64 = 100.0;

/// The rules of version 1 in words, for the descriptors.
pub const RULES: [(&str, &str); 7] = [
    ("noise", "white Gaussian noise from the seed; for symbols noise_db is Es/N0, the energy of a symbol over the noise's density (a cyclic prefix not counted; for pulses the energy of a frame at height 1); for audio and echoes it is the signal's power over the noise's in the whole sampled band"),
    ("bits", "the first bit of a symbol is its most significant; a constellation has mean energy 1"),
    ("receiver", "with offset_turns and clock_ppm 0 the receiver is given carrier and symbol clock; else it finds both, and the level, on 3000 symbols sent before the message, and a known word of 64 settles the turn"),
    ("locked", "true when the word before the message was found and the same word after it stands in its place, three of its four symbols right; null for a receiver that was given its carrier and clock; a message that did not arrive counts as wrong in every symbol"),
    ("expected", "exact: the symbol error rate of theory; near: the rate as noise grows weak; at-most: a union bound; unknown: no closed form, with the reason; all for a carrier and a clock that are known"),
    ("scope", "a synthetic signal in memory: nothing is sent to a radio, and no whole system (DMR, DAB+, LoRa) is decoded"),
    ("precision", "signals and points to 1e-3, levels to 0.1 dB, distances and speeds to 1e-2, rates to six digits"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}
fn default_symbols() -> u32 {
    2000
}
fn default_shown() -> u32 {
    256
}
fn default_seed() -> u64 {
    1
}
fn default_tone() -> f64 {
    1000.0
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
    /// No row has this id, name or other name.
    UnknownModulation,
    /// The row answers something else: another capability runs it.
    OtherCapability,
    /// A number is not finite or lies outside its range.
    InvalidParameter,
    /// More symbols, samples or shown points than allowed.
    TooMuch,
    /// This row's receiver is given its carrier and clock, so neither may be off.
    NotFollowed,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order.
    pub const ALL: [Reason; 8] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::UnknownModulation,
        Reason::OtherCapability,
        Reason::InvalidParameter,
        Reason::TooMuch,
        Reason::NotFollowed,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooMuch => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of these contracts.
pub type ContractError = contract::ContractError<Reason>;

fn refuse<T>(reason: Reason, field: &str, message: String) -> Result<T, ContractError> {
    Err(ContractError::new(reason, Some(field), message))
}

fn versioned(asked: u32) -> Result<(), ContractError> {
    if asked == CONTRACT_VERSION { Ok(()) } else { Err(ContractError::unsupported(asked, CONTRACT_VERSION)) }
}

/// What a receiver of a row answers, and so which capability runs it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Answers {
    Symbols,
    Audio,
    Echo,
}

impl Answers {
    fn of(v: &Variant) -> Self {
        match v.recipe.answer() {
            Answer::Symbols => Self::Symbols,
            Answer::Audio => Self::Audio,
            Answer::Estimate => Self::Echo,
        }
    }

    fn capability(self) -> &'static str {
        match self {
            Self::Symbols => SYMBOLS_ID,
            Self::Audio => AUDIO_ID,
            Self::Echo => ECHO_ID,
        }
    }
}

/// The input of `algoglyph.dsp.modulations`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ListRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// Only this row, by its id, name or another name (`J3E`, `8-DPSK`); all of them when absent or empty.
    #[serde(default)]
    pub modulation: String,
}

/// A modulation or a waveform.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Row {
    pub id: String,
    pub name: String,
    /// The family's id, for a machine, and its name.
    pub family: String,
    pub family_name: String,
    /// A waveform is made of modulations; it is not one itself.
    pub waveform: bool,
    /// Other names that lead here.
    pub aliases: Vec<String>,
    /// What its receiver answers, and the capability that runs it.
    pub answers: Answers,
    pub capability: String,
    /// How many symbols there are; 0 where there are none.
    pub order: u32,
    /// Where its definition stands.
    pub source: String,
    /// Whether the C ABI receives it from a stream.
    pub live: bool,
    /// What that receiver gives; nothing for a row that is not live.
    pub domain: Option<Gives>,
    /// What that receiver may be told; none for a row that is not live.
    pub settings: Vec<Control>,
}

/// What a live receiver gives: sound to hear, points to draw, or a soft value for each keyed tone.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Gives {
    Audio,
    Symbols,
    Bits,
}

impl From<Domain> for Gives {
    fn from(d: Domain) -> Self {
        match d {
            Domain::Audio => Self::Audio,
            Domain::Symbols => Self::Symbols,
            Domain::Bits => Self::Bits,
        }
    }
}

/// How a setting is chosen.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ControlKind {
    Range,
    Choice,
    Switch,
}

/// A value of a choice.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ControlOption {
    pub value: f64,
    pub label: String,
}

/// A setting of a live receiver. Every value is a number; a switch is 0 or 1.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Control {
    pub id: String,
    pub label: String,
    /// What it does, in a sentence.
    pub about: String,
    /// Empty for a plain number.
    pub unit: String,
    pub kind: ControlKind,
    /// The ends and the step of a range; null for the other kinds.
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub step: Option<f64>,
    /// The values of a choice; empty for the other kinds.
    pub options: Vec<ControlOption>,
    pub default: f64,
}

impl Control {
    fn of(s: &Setting) -> Self {
        let (kind, range, options) = match s.choice {
            Choice::Range { min, max, step } => (ControlKind::Range, Some((min, max, step)), &[][..]),
            Choice::Of(values) => (ControlKind::Choice, None, values),
            Choice::Switch => (ControlKind::Switch, None, &[][..]),
        };
        Self {
            id: s.id.into(),
            label: s.label.into(),
            about: s.about.into(),
            unit: s.unit.into(),
            kind,
            min: range.map(|r| r.0),
            max: range.map(|r| r.1),
            step: range.map(|r| r.2),
            options: options.iter().map(|&(value, label)| ControlOption { value, label: label.into() }).collect(),
            default: s.default,
        }
    }
}

/// The output of `algoglyph.dsp.modulations`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ListResult {
    pub capability: String,
    pub contract_version: u32,
    pub modulations: Vec<Row>,
}

fn row(v: &Variant) -> Row {
    let (family, family_name) = Family::names(v.family);
    let answers = Answers::of(v);
    let live = live::find(v.id);
    Row {
        id: v.id.into(),
        name: v.name.into(),
        family: family.into(),
        family_name: family_name.into(),
        waveform: v.family.is_waveform(),
        aliases: v.aliases.iter().map(|a| a.to_string()).collect(),
        answers,
        capability: answers.capability().into(),
        order: v.recipe.order(),
        source: v.source.into(),
        live: live.is_some(),
        domain: live.map(|l| l.domain.into()),
        settings: live.map_or_else(Vec::new, |l| l.settings.iter().map(Control::of).collect()),
    }
}

fn find(name: &str) -> Result<&'static Variant, ContractError> {
    match variants::find(name) {
        Some(v) => Ok(v),
        // as much of the name as a message bears
        None => refuse(Reason::UnknownModulation, "modulation", format!("{:?} is no modulation of {LIST_ID}", name.chars().take(40).collect::<String>())),
    }
}

/// The row a capability is asked to run.
fn find_for(name: &str, answers: Answers) -> Result<&'static Variant, ContractError> {
    let v = find(name)?;
    let own = Answers::of(v);
    if own != answers {
        return refuse(Reason::OtherCapability, "modulation", format!("{} is run by {}", v.id, own.capability()));
    }
    Ok(v)
}

/// The rows.
pub fn list(req: &ListRequest) -> Result<ListResult, ContractError> {
    versioned(req.contract_version)?;
    let modulations = match req.modulation.trim() {
        "" => VARIANTS.iter().map(row).collect(),
        name => vec![row(find(name)?)],
    };
    Ok(ListResult { capability: LIST_ID.into(), contract_version: CONTRACT_VERSION, modulations })
}

/// The input of `algoglyph.dsp.modem-symbols`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SymbolsRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// A row of `algoglyph.dsp.modulations` that answers symbols, by its id, name or another name.
    pub modulation: String,
    /// How many symbols to send, from 1 to 20000; 2000 when absent.
    #[serde(default = "default_symbols")]
    pub symbols: u32,
    /// Es/N0 in dB, from -30 to 100; no noise when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub noise_db: Option<f64>,
    /// The carrier off by so many turns a symbol, from -0.25 to 0.25.
    #[serde(default)]
    pub offset_turns: f64,
    /// The receiver's clock slow by so many parts in a million, from -500 to 500.
    #[serde(default)]
    pub clock_ppm: f64,
    /// Where the message and the noise start from, to 2^53 - 1; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u64,
    /// The most points, symbols and samples to give back, to 4096; 256 when absent.
    #[serde(default = "default_shown")]
    pub show: u32,
}

/// Wrong ones of so many.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Count {
    pub wrong: u64,
    pub of: u64,
    pub rate: f64,
    /// The rate lies between these with 95 % confidence (Wilson).
    pub low: f64,
    pub high: f64,
}

impl Count {
    fn of(e: Errors) -> Self {
        let (low, high) = e.interval(1.96);
        Self { wrong: e.wrong, of: e.of, rate: digits(e.rate()), low: digits(low.max(0.0)), high: digits(high) }
    }
}

/// How theory's rate is meant.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "kebab-case")]
pub enum Kind {
    Exact,
    Near,
    AtMost,
    Unknown,
}

/// The symbol error rate of theory.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Theory {
    pub kind: Kind,
    /// Null without noise, and when unknown.
    pub rate: Option<f64>,
    /// Why there is none, when unknown.
    pub why: Option<String>,
}

/// The output of `algoglyph.dsp.modem-symbols`. A point is `[I, Q]`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SymbolsResult {
    pub capability: String,
    pub contract_version: u32,
    /// The row's id.
    pub modulation: String,
    pub bits_per_symbol: u32,
    pub samples_per_symbol: u32,
    pub symbol_errors: Count,
    pub bit_errors: Count,
    pub expected: Theory,
    /// Whether the receiver holds carrier and clock; null when it was given both.
    pub locked: Option<bool>,
    /// The first symbols sent and read.
    pub sent: Vec<u32>,
    pub received: Vec<u32>,
    /// The first samples received.
    pub signal: Vec<[f64; 2]>,
    /// The first points decided on; empty where a receiver decides on no point.
    pub points: Vec<[f64; 2]>,
    /// The table, by label; empty likewise, and left out above `show`.
    pub table: Vec<[f64; 2]>,
}

/// Six digits of a rate.
fn digits(x: f64) -> f64 {
    format!("{x:.5e}").parse().unwrap_or(0.0)
}

fn pairs(x: &[C32], show: usize) -> Vec<[f64; 2]> {
    let at = |v: f32| round(f64::from(v), POINT_PER, 1e6);
    x.iter().take(show).map(|v| [at(v.re), at(v.im)]).collect()
}

fn channel(noise_db: Option<f64>, offset: f64, ppm: f64, seed: u64) -> Result<Channel, ContractError> {
    let checks = [
        ("noise_db", noise_db.unwrap_or(0.0), trial::NOISE_DB.0, trial::NOISE_DB.1),
        ("offset_turns", offset, -trial::MAX_OFFSET, trial::MAX_OFFSET),
        ("clock_ppm", ppm, -trial::MAX_PPM, trial::MAX_PPM),
        ("seed", seed as f64, 0.0, MAX_SEED as f64),
    ];
    for (field, v, least, most) in checks {
        if !(least..=most).contains(&v) {
            return refuse(Reason::InvalidParameter, field, format!("{v:?} is not from {least} to {most}"));
        }
    }
    Ok(Channel { noise_db, offset, ppm, seed })
}

fn shown(show: u32) -> Result<usize, ContractError> {
    if show > MAX_SHOWN {
        return refuse(Reason::TooMuch, "show", format!("{show} is over {MAX_SHOWN}"));
    }
    Ok(show as usize)
}

/// A trial's refusal; the numbers were checked before, with their names.
fn refused(v: &Variant, e: TrialError) -> ContractError {
    let (reason, field, message) = match e {
        TrialError::NotFollowed => (Reason::NotFollowed, "offset_turns", format!("the receiver of {} is given its carrier and clock: neither may be off", v.id)),
        TrialError::Size => (Reason::TooMuch, "symbols", "more samples than a trial makes".to_owned()),
        TrialError::Answer | TrialError::Number => (Reason::InvalidParameter, "modulation", format!("{} does not take these numbers", v.id)),
    };
    ContractError::new(reason, Some(field), message)
}

/// Send symbols and read them.
pub fn symbols(req: &SymbolsRequest) -> Result<SymbolsResult, ContractError> {
    versioned(req.contract_version)?;
    let v = find_for(&req.modulation, Answers::Symbols)?;
    let show = shown(req.show)?;
    let channel = channel(req.noise_db, req.offset_turns, req.clock_ppm, req.seed)?;
    let each = trial::samples_a_symbol(&v.recipe);
    if req.symbols == 0 {
        return refuse(Reason::InvalidParameter, "symbols", "at least 1".to_owned());
    }
    let most = (MAX_SAMPLES / each).min(MAX_SYMBOLS as usize);
    if req.symbols as usize > most {
        return refuse(Reason::TooMuch, "symbols", format!("{} is over {most}, the most for {}", req.symbols, v.id));
    }
    let r = trial::symbols(&v.recipe, req.symbols as usize, &channel).map_err(|e| refused(v, e))?;
    let (kind, rate, why) = match r.expected {
        Expected::Exact(p) => (Kind::Exact, Some(p), None),
        Expected::Near(p) => (Kind::Near, Some(p), None),
        Expected::AtMost(p) => (Kind::AtMost, Some(p), None),
        Expected::Unknown(why) => (Kind::Unknown, None, Some(why.to_owned())),
    };
    // a rate a client's plot could not tell from 0 is 0
    let rate = rate.filter(|_| req.noise_db.is_some()).map(|p| if p < 1e-30 { 0.0 } else { digits(p) });
    Ok(SymbolsResult {
        capability: SYMBOLS_ID.into(),
        contract_version: CONTRACT_VERSION,
        modulation: v.id.into(),
        bits_per_symbol: r.bits,
        samples_per_symbol: each as u32,
        symbol_errors: Count::of(r.errors()),
        bit_errors: Count::of(r.bit_errors()),
        expected: Theory { kind, rate, why },
        locked: r.locked,
        sent: r.sent.iter().copied().take(show).collect(),
        received: r.got.iter().copied().take(show).collect(),
        signal: pairs(&r.signal, show),
        points: pairs(&r.points, show),
        table: if r.table.len() > show { Vec::new() } else { pairs(&r.table, show) },
    })
}

/// The input of `algoglyph.dsp.modem-audio`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AudioRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// A row of `algoglyph.dsp.modulations` that answers audio, by its id, name or another name.
    pub modulation: String,
    /// The tone to send, from 400 to 5000 Hz; 1000 when absent.
    #[serde(default = "default_tone")]
    pub tone_hz: f64,
    /// The signal's power over the noise's in the whole sampled band, dB, from -30 to 100; no noise
    /// when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub noise_db: Option<f64>,
    /// Where the noise starts from, to 2^53 - 1; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u64,
    /// The most samples to give back, to 4096; 256 when absent.
    #[serde(default = "default_shown")]
    pub show: u32,
}

/// A tone as it was heard.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Heard {
    pub tone_hz: f64,
    /// The tone over all else from 20 Hz to 6 kHz, dB.
    pub sinad_db: f64,
    /// The first samples after the filters have settled.
    pub audio: Vec<f64>,
}

/// The output of `algoglyph.dsp.modem-audio`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct AudioResult {
    pub capability: String,
    pub contract_version: u32,
    /// The row's id.
    pub modulation: String,
    pub rate_hz: f64,
    pub heard: Heard,
    /// The tone below the carrier, for independent sidebands.
    pub heard_below: Option<Heard>,
    /// Samples received, `[I, Q]`, from the same instant.
    pub signal: Vec<[f64; 2]>,
}

/// Send a tone and hear it.
pub fn audio(req: &AudioRequest) -> Result<AudioResult, ContractError> {
    versioned(req.contract_version)?;
    let v = find_for(&req.modulation, Answers::Audio)?;
    let show = shown(req.show)?;
    let channel = channel(req.noise_db, 0.0, 0.0, req.seed)?;
    if !(trial::TONE.0..=trial::TONE.1).contains(&req.tone_hz) {
        return refuse(Reason::InvalidParameter, "tone_hz", format!("{:?} Hz is not from {} to {} Hz", req.tone_hz, trial::TONE.0, trial::TONE.1));
    }
    let r = trial::audio(&v.recipe, req.tone_hz, &channel).map_err(|e| refused(v, e))?;
    let heard = |tone_hz: f64, x: &[f32], db: f64| Heard {
        tone_hz: round(tone_hz, TARGET_PER, 1e6),
        sinad_db: round(db, DB_PER, 200.0),
        audio: x.iter().skip(trial::SETTLED).take(show).map(|&a| round(f64::from(a), POINT_PER, 1e6)).collect(),
    };
    Ok(AudioResult {
        capability: AUDIO_ID.into(),
        contract_version: CONTRACT_VERSION,
        modulation: v.id.into(),
        rate_hz: r.rate,
        heard: heard(r.tone, &r.audio, r.sinad_db),
        heard_below: r.lower.as_ref().map(|(tone, x, db)| heard(*tone, x, *db)),
        signal: pairs(&r.signal[trial::SETTLED..], show),
    })
}

/// The input of `algoglyph.dsp.modem-echo`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct EchoRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// A row of `algoglyph.dsp.modulations` that answers an echo, by its id, name or another name.
    pub modulation: String,
    /// How far the target is, from 0 to 100000 m.
    pub metres: f64,
    /// How fast it goes away, from -1000 to 1000 m/s; 0 when absent.
    #[serde(default)]
    pub speed: f64,
    /// The echo's power over the noise's in each sample, dB, from -30 to 100; no noise when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub noise_db: Option<f64>,
    /// Where the noise starts from, to 2^53 - 1; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u64,
    /// The most samples to give back, to 4096; 256 when absent.
    #[serde(default = "default_shown")]
    pub show: u32,
}

/// The output of `algoglyph.dsp.modem-echo`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EchoResult {
    pub capability: String,
    pub contract_version: u32,
    /// The row's id.
    pub modulation: String,
    pub rate_hz: f64,
    /// Whether anything stood out of the noise.
    pub seen: bool,
    /// Where it was seen, m, and how fast, m/s; null when it was not, or the waveform tells no speed.
    pub metres: Option<f64>,
    pub speed: Option<f64>,
    /// Two targets nearer than this are one, m; one farther than `farthest_m` shows elsewhere.
    pub metres_apart: f64,
    pub farthest_m: f64,
    /// The same for speeds, m/s; null for a waveform that tells none.
    pub speed_apart: Option<f64>,
    pub fastest: Option<f64>,
    /// The first samples received, `[I, Q]`.
    pub signal: Vec<[f64; 2]>,
}

/// Look at a target.
pub fn echo(req: &EchoRequest) -> Result<EchoResult, ContractError> {
    versioned(req.contract_version)?;
    let v = find_for(&req.modulation, Answers::Echo)?;
    let show = shown(req.show)?;
    let channel = channel(req.noise_db, 0.0, 0.0, req.seed)?;
    for (field, x, least, most) in [("metres", req.metres, 0.0, trial::MOST_METRES), ("speed", req.speed, -trial::MOST_SPEED, trial::MOST_SPEED)] {
        if !(least..=most).contains(&x) {
            return refuse(Reason::InvalidParameter, field, format!("{x:?} is not from {least} to {most}"));
        }
    }
    let r = trial::echoes(&v.recipe, Target { metres: req.metres, speed: req.speed }, &channel).map_err(|e| refused(v, e))?;
    let at = |x: f64| round(x, TARGET_PER, 1e7);
    Ok(EchoResult {
        capability: ECHO_ID.into(),
        contract_version: CONTRACT_VERSION,
        modulation: v.id.into(),
        rate_hz: r.rate,
        seen: r.seen.is_some(),
        metres: r.seen.map(|t| at(t.metres)),
        speed: r.seen.filter(|_| r.speed_apart.is_some()).map(|t| at(t.speed)),
        metres_apart: at(r.metres_apart),
        farthest_m: at(r.farthest),
        speed_apart: r.speed_apart.map(at),
        fastest: r.fastest.map(at),
        signal: pairs(&r.signal, show),
    })
}

/// The textual entry points: cap the size, parse, validate and run.
pub fn handle_list(input: &str) -> Result<ListResult, ContractError> {
    list(&contract::parse(input, CONTRACT_VERSION)?)
}
pub fn handle_symbols(input: &str) -> Result<SymbolsResult, ContractError> {
    symbols(&contract::parse(input, CONTRACT_VERSION)?)
}
pub fn handle_audio(input: &str) -> Result<AudioResult, ContractError> {
    audio(&contract::parse(input, CONTRACT_VERSION)?)
}
pub fn handle_echo(input: &str) -> Result<EchoResult, ContractError> {
    echo(&contract::parse(input, CONTRACT_VERSION)?)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    #[test]
    fn a_setting_becomes_a_control() {
        let of = |choice| Control::of(&Setting { id: "a", label: "A", about: "B.", unit: "Hz", choice, default: 1.0 });
        let r = of(Choice::Range { min: 0.0, max: 2.0, step: 0.5 });
        assert_eq!((r.kind, r.min, r.max, r.step), (ControlKind::Range, Some(0.0), Some(2.0), Some(0.5)));
        let c = of(Choice::Of(&[(1.0, "one")]));
        assert_eq!((c.kind, c.min, c.options), (ControlKind::Choice, None, vec![ControlOption { value: 1.0, label: "one".into() }]));
        let s = of(Choice::Switch);
        assert_eq!((s.kind, s.options.len(), s.default), (ControlKind::Switch, 0, 1.0));
    }

    /// Each capability's request, the directory of its fixture and its envelope.
    fn fixtures() -> [(&'static str, &'static str, &'static str, String); 4] {
        let list = include_str!("../../../fixtures/dsp-modulations/reference.json");
        let symbols = include_str!("../../../fixtures/dsp-modem-symbols/reference.json");
        let audio = include_str!("../../../fixtures/dsp-modem-audio/reference.json");
        let echo = include_str!("../../../fixtures/dsp-modem-echo/reference.json");
        [
            ("dsp-modulations", list, include_str!("../../../fixtures/dsp-modulations/reference.result.json"), contract::envelope(handle_list(list))),
            ("dsp-modem-symbols", symbols, include_str!("../../../fixtures/dsp-modem-symbols/reference.result.json"), contract::envelope(handle_symbols(symbols))),
            ("dsp-modem-audio", audio, include_str!("../../../fixtures/dsp-modem-audio/reference.result.json"), contract::envelope(handle_audio(audio))),
            ("dsp-modem-echo", echo, include_str!("../../../fixtures/dsp-modem-echo/reference.result.json"), contract::envelope(handle_echo(echo))),
        ]
    }

    #[test]
    fn the_reference_outputs_are_the_committed_ones() {
        for (dir, _, committed, ours) in fixtures() {
            let value = |t: &str| serde_json::from_str::<Value>(t).ok();
            assert!(value(committed) == value(&ours), "fixtures/{dir}/reference.result.json differs (just dsp-fixtures); ours:\n{ours}");
        }
    }

    #[test]
    #[ignore = "writes the fixtures; run with --ignored after changing a modulation (just dsp-fixtures)"]
    fn write_fixtures() {
        for (dir, _, _, ours) in fixtures() {
            let path = format!("{}/fixtures/{dir}/reference.result.json", env!("CARGO_MANIFEST_DIR"));
            std::fs::write(path, ours + "\n").unwrap();
        }
    }

    #[test]
    fn every_row_runs_in_the_capability_it_names() {
        let all = handle_list("{}").unwrap().modulations;
        assert_eq!(all.len(), VARIANTS.len());
        for r in &all {
            let input = json!({ "modulation": r.id, "symbols": 40, "noise_db": 40, "show": 16 });
            let (id, of) = match r.answers {
                Answers::Symbols => {
                    let s = handle_symbols(&input.to_string()).unwrap();
                    assert_eq!((s.sent.len(), s.received.len(), s.locked), (16, 16, None), "{}", r.id);
                    assert_eq!(1 << s.bits_per_symbol, r.order, "{}", r.id);
                    assert_eq!(s.expected.why.is_some(), s.expected.kind == Kind::Unknown);
                    assert_eq!(s.expected.rate.is_none(), s.expected.kind == Kind::Unknown);
                    (s.modulation, s.capability)
                }
                Answers::Audio => {
                    let a = handle_audio(&json!({ "modulation": r.id, "show": 9 }).to_string()).unwrap();
                    assert!(a.heard.sinad_db > 40.0 && a.heard.audio.len() == 9 && a.signal.len() == 9, "{}", r.id);
                    assert_eq!(a.heard_below.is_some(), r.id == "isb");
                    (a.modulation, a.capability)
                }
                Answers::Echo => {
                    let e = handle_echo(&json!({ "modulation": r.id, "metres": 50 }).to_string()).unwrap();
                    assert!(e.seen && (e.metres.unwrap() - 50.0).abs() < e.metres_apart, "{}", r.id);
                    assert_eq!(e.speed.is_some(), e.speed_apart.is_some());
                    (e.modulation, e.capability)
                }
            };
            assert_eq!((&id, &of), (&r.id, &r.capability));
        }
        // an empty field, as a form sends it, asks for no row in particular
        assert_eq!(handle_list(r#"{"modulation":" "}"#).unwrap().modulations, all);
        let one = handle_list(r#"{"modulation":"8-dpsk"}"#).unwrap().modulations;
        assert_eq!((one.len(), one[0].id.as_str()), (1, "d8psk"));
    }

    #[test]
    fn a_disturbed_signal_is_followed_and_a_lost_one_says_so() {
        let ask = |offset: f64| handle_symbols(&json!({ "modulation": "QPSK", "noise_db": 20, "offset_turns": offset, "clock_ppm": 30 }).to_string()).unwrap();
        let (held, lost) = (ask(0.005), ask(0.2));
        assert_eq!((held.locked, held.symbol_errors.wrong), (Some(true), 0));
        assert_eq!(lost.locked, Some(false));
        assert!(lost.symbol_errors.rate > 0.3);
        // no noise: no rate to expect; and a table over what may be shown is left out
        let clean = handle_symbols(r#"{"modulation":"qam-64","symbols":10,"show":20}"#).unwrap();
        assert_eq!((clean.expected.rate, clean.table.len(), clean.points.len()), (None, 0, 10));
        // too faint a rate for any plot is 0
        let faint = handle_symbols(r#"{"modulation":"bpsk","symbols":1,"noise_db":60}"#).unwrap();
        assert_eq!(faint.expected.rate, Some(0.0));
        let blind = handle_echo(r#"{"modulation":"chirp","metres":50,"noise_db":-30}"#).unwrap();
        assert_eq!((blind.seen, blind.metres, blind.speed), (false, None, None));
    }

    #[test]
    fn refusals_name_their_reason_and_field() {
        type Run = fn(&str) -> Option<ContractError>;
        type Case = (Run, Value, Reason, &'static str);
        let l: Run = |t| handle_list(t).err();
        let s: Run = |t| handle_symbols(t).err();
        let a: Run = |t| handle_audio(t).err();
        let e: Run = |t| handle_echo(t).err();
        let cases: [Case; 20] = [
            (l, json!({ "modulation": "afsk" }), Reason::UnknownModulation, "modulation"),
            (s, json!({ "modulation": "qam-8" }), Reason::UnknownModulation, "modulation"),
            (s, json!({ "modulation": "am" }), Reason::OtherCapability, "modulation"),
            (a, json!({ "modulation": "fmcw" }), Reason::OtherCapability, "modulation"),
            (e, json!({ "modulation": "qpsk", "metres": 1 }), Reason::OtherCapability, "modulation"),
            (s, json!({ "modulation": "qpsk", "symbols": 0 }), Reason::InvalidParameter, "symbols"),
            (s, json!({ "modulation": "qpsk", "symbols": 20_001 }), Reason::TooMuch, "symbols"),
            (s, json!({ "modulation": "dsss", "symbols": 3000 }), Reason::TooMuch, "symbols"),
            (s, json!({ "modulation": "qpsk", "show": 4097 }), Reason::TooMuch, "show"),
            (s, json!({ "modulation": "qpsk", "noise_db": 101 }), Reason::InvalidParameter, "noise_db"),
            (s, json!({ "modulation": "qpsk", "offset_turns": 0.3 }), Reason::InvalidParameter, "offset_turns"),
            (s, json!({ "modulation": "qpsk", "clock_ppm": -501 }), Reason::InvalidParameter, "clock_ppm"),
            (s, json!({ "modulation": "qpsk", "seed": 1u64 << 54 }), Reason::InvalidParameter, "seed"),
            (s, json!({ "modulation": "msk", "clock_ppm": 5 }), Reason::NotFollowed, "offset_turns"),
            (a, json!({ "modulation": "am", "tone_hz": 100 }), Reason::InvalidParameter, "tone_hz"),
            (a, json!({ "modulation": "am", "show": 9999 }), Reason::TooMuch, "show"),
            (e, json!({ "modulation": "chirp", "metres": -1 }), Reason::InvalidParameter, "metres"),
            (e, json!({ "modulation": "fmcw", "metres": 1, "speed": 2000 }), Reason::InvalidParameter, "speed"),
            (l, json!({ "contract_version": 2 }), Reason::UnsupportedVersion, "contract_version"),
            (s, json!({ "modulation": "qpsk", "bits": 3 }), Reason::MalformedRequest, ""),
        ];
        for (run, input, reason, field) in cases {
            let e = run(&input.to_string()).unwrap_or_else(|| panic!("{input} was taken"));
            assert_eq!((e.reason, e.field.as_deref().unwrap_or("")), (reason, field), "{input}");
        }
        assert_eq!(versioned(3).unwrap_err().reason, Reason::UnsupportedVersion);
        assert_eq!(handle_list(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
        // what a trial refuses, should a check above it ever miss one
        let v = find("qpsk").unwrap();
        for (e, reason) in [(TrialError::Size, Reason::TooMuch), (TrialError::Answer, Reason::InvalidParameter), (TrialError::Number, Reason::InvalidParameter)] {
            assert_eq!(refused(v, e).reason, reason);
        }
    }
}
