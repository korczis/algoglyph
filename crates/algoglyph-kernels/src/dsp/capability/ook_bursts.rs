//! `algoglyph.dsp.ook-bursts`, contract version 1: the pulses and gaps of remotes and thermometers,
//! as JSON. A request describes transmitters by what they key; [`Keyers`] puts them on the air in
//! noise, [`BurstReceiver`] receives the band knowing nothing of them, and the answer holds the
//! bursts it got. This module holds the shapes, the limits and the refusals.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::burst::{Burst, BurstReceiver, APART_HZ, AT_ONCE, FEWEST_RUNS, LONGEST_S, QUIET_S, RATES};
use crate::dsp::synth::{Keyer, Keyers};
use crate::dsp::C32;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.ook-bursts";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The sample rates of a band, in Hz, both ends included.
pub const RATE_HZ: (u32, u32) = RATES;
/// The most transmitters a request may describe, and the most pulses and gaps of one burst.
pub const MAX_TRANSMITTERS: usize = AT_ONCE;
pub const MAX_RUNS: usize = 2_048;
/// The most samples of a band: seconds times rate_hz.
pub const MAX_SAMPLES: f64 = 6_000_000.0;
/// The levels of pulses and of noise, in dBFS.
pub const LEVEL_DBFS: (f64, f64) = (-100.0, 0.0);
/// The length of a pulse or a gap, in microseconds.
pub const RUN_US: (f32, f32) = (50.0, 1_000_000.0);

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 6] = [
    ("signal", "each transmitter switches a carrier hz from the band's centre on for its first run, off for the next and so on, once from start_s; an edge takes 10 us"),
    ("noise", "complex Gaussian noise of total power noise_dbfs over the whole band, from the seeded xorshift generator `seed` (Box-Muller); level_dbfs is the height of the pulses"),
    ("detection", "a bin of a short FFT opens a burst when it stands 13 dB out of its own noise; the band's 0 Hz and its neighbours are skipped, and so is what lies nearer than 75 kHz to a burst already followed"),
    ("burst", "it ends after 25 ms of quiet or at 1.25 s, when it is marked cut; what does not keep to two amplitudes at least 8 dB apart, or has under 8 runs, is no burst"),
    ("runs", "pulses and gaps in turn, a pulse first and last, cut halfway between the two amplitudes; a run under 40 us is a splinter of noise and joins the runs about it"),
    ("precision", "runs to 10 us, at_s to 1e-4 s, hz to 100 Hz, levels to 1 dB. The platform's sine may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn default_rate() -> u32 {
    2_000_000
}

fn default_seconds() -> f64 {
    0.5
}

fn default_noise() -> f64 {
    -45.0
}

fn default_seed() -> u32 {
    1
}

fn default_level() -> f64 {
    -20.0
}

/// A transmitter to put on the air.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Transmitter {
    /// Its carrier, in Hz from the band's centre, within half the rate.
    pub hz: f64,
    /// The height of its pulses, in dBFS, -100 to 0; -20 when absent.
    #[serde(default = "default_level")]
    pub level_dbfs: f64,
    /// When its burst begins, in seconds; 0 when absent.
    #[serde(default)]
    pub start_s: f64,
    /// Its pulses and gaps in turn, in microseconds, a pulse first: 1 to 2048 of them, each 50 to
    /// 1000000.
    pub runs_us: Vec<f32>,
}

/// The input of `algoglyph.dsp.ook-bursts`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BurstsRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// What sends, at most 8; none leaves the band to its noise.
    pub transmitters: Vec<Transmitter>,
    /// The band's sample rate, in Hz, 250000 to 24000000; 2000000 when absent.
    #[serde(default = "default_rate")]
    pub rate_hz: u32,
    /// How long it is received, in seconds: at most 6000000 samples; 0.5 when absent.
    #[serde(default = "default_seconds")]
    pub seconds: f64,
    /// The total power of its noise, in dBFS, -100 to 0; -45 when absent.
    #[serde(default = "default_noise")]
    pub noise_dbfs: f64,
    /// The noise generator's seed, 1 to 4294967295; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u32,
}

/// A burst received.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadBurst {
    /// When its first pulse came, in seconds.
    pub at_s: f64,
    /// Its carrier, in Hz from the band's centre.
    pub hz: f64,
    /// The height of its pulses, in dBFS.
    pub level_dbfs: f64,
    /// How far they stand out of the gaps, in dB.
    pub snr_db: f64,
    /// Whether it was longer than a burst may be, and this is a part of it.
    pub cut: bool,
    /// Its pulses and gaps in turn, in microseconds, a pulse first and last.
    pub runs_us: Vec<f64>,
}

/// The output of `algoglyph.dsp.ook-bursts`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct BurstsResult {
    pub capability: String,
    pub contract_version: u32,
    /// The places in the band that stood out of the noise, bursts or not.
    pub opened: u32,
    /// The bursts, by when they began.
    pub bursts: Vec<ReadBurst>,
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
    /// A transmitter has a value that cannot be sent.
    InvalidTransmitter,
    /// More than `MAX_TRANSMITTERS` transmitters, or `MAX_RUNS` runs in one.
    TooManyTransmitters,
    TooManyRuns,
    /// A band longer than `MAX_SAMPLES`.
    TooManySamples,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 8] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::InvalidTransmitter,
        Reason::TooManyTransmitters,
        Reason::TooManyRuns,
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
            Reason::RequestTooLarge | Reason::TooManyTransmitters | Reason::TooManyRuns | Reason::TooManySamples => ErrorCode::LimitExceeded,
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
pub fn validate(req: &BurstsRequest) -> Result<(), ContractError> {
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    let n = req.transmitters.len();
    if n > MAX_TRANSMITTERS {
        return Err(refusal(Reason::TooManyTransmitters, "transmitters", format!("{n} transmitters; at most {MAX_TRANSMITTERS}")));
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
    for (k, t) in req.transmitters.iter().enumerate() {
        let wrong = |field: &str, message: String| Err(refusal(Reason::InvalidTransmitter, &format!("transmitters[{k}].{field}"), message));
        let half = f64::from(req.rate_hz) / 2.0;
        if !(-half < t.hz && t.hz < half) {
            return wrong("hz", format!("{:?} Hz is not within {half} Hz of the centre", t.hz));
        }
        if !(LEVEL_DBFS.0..=LEVEL_DBFS.1).contains(&t.level_dbfs) {
            return wrong("level_dbfs", format!("{:?} dBFS is not from {} to {} dBFS", t.level_dbfs, LEVEL_DBFS.0, LEVEL_DBFS.1));
        }
        if !(0.0..=req.seconds).contains(&t.start_s) {
            return wrong("start_s", format!("{:?} s is not within the {} s received", t.start_s, req.seconds));
        }
        if t.runs_us.is_empty() {
            return wrong("runs_us", "a burst has at least one pulse".into());
        }
        if t.runs_us.len() > MAX_RUNS {
            let message = format!("{} runs; at most {MAX_RUNS}", t.runs_us.len());
            return Err(refusal(Reason::TooManyRuns, &format!("transmitters[{k}].runs_us"), message));
        }
        if let Some(i) = t.runs_us.iter().position(|us| !(RUN_US.0..=RUN_US.1).contains(us)) {
            return wrong(&format!("runs_us[{i}]"), format!("{:?} us is not from {} to {} us", t.runs_us[i], RUN_US.0, RUN_US.1));
        }
    }
    Ok(())
}

fn read(b: &Burst) -> ReadBurst {
    ReadBurst {
        at_s: round(b.at, 1e4, 1e9),
        hz: round(b.hz, 1e-2, 1e9),
        level_dbfs: round(f64::from(b.level_db), 1.0, 300.0),
        snr_db: round(f64::from(b.snr_db), 1.0, 300.0),
        cut: b.cut,
        runs_us: b.runs.iter().map(|&us| round(f64::from(us), 0.1, 1e9)).collect(),
    }
}

/// Send and receive the bursts of one request.
pub fn receive(req: &BurstsRequest) -> Result<BurstsResult, ContractError> {
    validate(req)?;
    let rate = f64::from(req.rate_hz);
    let mut band = Keyers::new(rate);
    for t in &req.transmitters {
        let sent = band.add(Keyer { hz: t.hz, level_db: t.level_dbfs, runs: t.runs_us.clone(), first_s: t.start_s, every_s: 0.0 });
        debug_assert!(sent, "a validated transmitter can be sent");
    }
    band.set_noise(req.noise_dbfs, u64::from(req.seed));
    let mut receiver = BurstReceiver::new(req.rate_hz).expect("the rate is validated");
    let mut iq: Vec<C32> = Vec::new();
    let mut bursts: Vec<ReadBurst> = Vec::new();
    let mut left = (req.seconds * rate) as usize;
    while left > 0 {
        iq.clear();
        let n = left.min(1 << 16);
        band.process(n, &mut iq);
        bursts.extend(receiver.process(&iq).iter().map(read));
        left -= n;
    }
    // what the receiver still follows comes out with silence behind it
    bursts.extend(receiver.process(&vec![C32::default(); receiver.latency()]).iter().map(read));
    bursts.sort_by(|a, b| a.at_s.total_cmp(&b.at_s).then(a.hz.total_cmp(&b.hz)));
    Ok(BurstsResult { capability: CAPABILITY_ID.to_owned(), contract_version: CONTRACT_VERSION, opened: receiver.counts().opened as u32, bursts })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<BurstsResult, ContractError> {
    receive(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-ook-bursts/reference.json");

    fn req() -> BurstsRequest {
        serde_json::from_str(REFERENCE).unwrap()
    }

    #[test]
    fn described_transmitters_are_received_with_every_run_as_long_as_it_was() {
        let r = handle(REFERENCE).unwrap();
        assert_eq!((r.bursts.len(), r.opened >= 2), (2, true));
        for (b, t) in r.bursts.iter().zip(&req().transmitters) {
            assert!((b.hz - t.hz).abs() <= 200.0 && (b.at_s - t.start_s).abs() <= 2e-4 && !b.cut, "{b:?}");
            assert_eq!(b.runs_us.len(), t.runs_us.len());
            assert!(b.runs_us.iter().zip(&t.runs_us).all(|(a, &b)| (a - f64::from(b)).abs() <= 20.0), "{b:?}");
        }
        let none = receive(&BurstsRequest { transmitters: vec![], ..req() }).unwrap();
        assert_eq!(none.bursts, vec![]);
    }

    #[test]
    fn the_words_say_the_kernels_own_numbers() {
        let words = |k: &str| RULES.iter().find(|r| r.0 == k).unwrap().1;
        assert!(words("detection").contains(&format!("{} kHz", APART_HZ / 1e3)));
        assert!(words("burst").contains(&format!("{} ms", QUIET_S * 1e3)));
        assert!(words("burst").contains(&format!("{LONGEST_S} s")) && words("burst").contains(&format!("under {FEWEST_RUNS} runs")));
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        let one = req().transmitters[0].clone();
        let many = |n| BurstsRequest { transmitters: vec![one.clone(); n], seconds: 0.2, ..req() };
        assert!(receive(&many(MAX_TRANSMITTERS)).is_ok());
        let limit = |r: BurstsRequest| {
            let e = receive(&r).unwrap_err();
            assert_eq!(e.code, ErrorCode::LimitExceeded);
            e.reason
        };
        assert_eq!(limit(many(MAX_TRANSMITTERS + 1)), Reason::TooManyTransmitters);
        assert_eq!(limit(BurstsRequest { seconds: 3.01, ..req() }), Reason::TooManySamples);
        let long = |n| BurstsRequest { transmitters: vec![Transmitter { runs_us: vec![50.0; n], ..one.clone() }], seconds: 0.2, ..req() };
        assert!(receive(&long(MAX_RUNS)).is_ok());
        assert_eq!(limit(long(MAX_RUNS + 1)), Reason::TooManyRuns);
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        let cases: [(&dyn Fn(&mut BurstsRequest), Reason, &str); 11] = [
            (&|r| r.rate_hz = 249_999, Reason::InvalidParameter, "rate_hz"),
            (&|r| r.noise_dbfs = 0.1, Reason::InvalidParameter, "noise_dbfs"),
            (&|r| r.seed = 0, Reason::InvalidParameter, "seed"),
            (&|r| r.seconds = 0.0, Reason::InvalidParameter, "seconds"),
            (&|r| r.seconds = f64::NAN, Reason::InvalidParameter, "seconds"),
            (&|r| r.transmitters[1].hz = 1e6, Reason::InvalidTransmitter, "transmitters[1].hz"),
            (&|r| r.transmitters[0].hz = f64::NAN, Reason::InvalidTransmitter, "transmitters[0].hz"),
            (&|r| r.transmitters[0].level_dbfs = 1.0, Reason::InvalidTransmitter, "transmitters[0].level_dbfs"),
            (&|r| r.transmitters[0].start_s = -0.1, Reason::InvalidTransmitter, "transmitters[0].start_s"),
            (&|r| r.transmitters[0].runs_us.clear(), Reason::InvalidTransmitter, "transmitters[0].runs_us"),
            (&|r| r.transmitters[0].runs_us[3] = 49.0, Reason::InvalidTransmitter, "transmitters[0].runs_us[3]"),
        ];
        for (change, reason, field) in cases {
            let mut r = req();
            change(&mut r);
            let e = receive(&r).unwrap_err();
            assert_eq!((e.code, e.reason, e.field.as_deref()), (ErrorCode::InvalidInput, reason, Some(field)));
        }
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"transmitters":[],"when":1}"#, Reason::MalformedRequest),
            (r#"{"contract_version":2,"iq":[]}"#, Reason::UnsupportedVersion),
        ] {
            assert_eq!(handle(text).unwrap_err().reason, reason, "{text}");
        }
        assert_eq!(receive(&BurstsRequest { contract_version: 2, ..req() }).unwrap_err().code, ErrorCode::UnsupportedVersion);
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
    }

    #[test]
    fn the_reference_output_is_the_committed_one() {
        let value = |text: &str| serde_json::from_str::<serde_json::Value>(text).unwrap();
        let ours = respond(REFERENCE);
        let committed = include_str!("../../../fixtures/dsp-ook-bursts/reference.result.json");
        assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-ook-bursts/reference.result.json differs; ours:\n{ours}");
    }

    #[test]
    #[ignore = "writes the fixtures; run with --ignored after changing the receiver (just dsp-fixtures)"]
    fn write_fixtures() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-ook-bursts/reference.result.json");
        std::fs::write(path, respond(REFERENCE) + "\n").unwrap();
    }
}
