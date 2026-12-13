//! `algoglyph.filter.one-euro`, contract version 1: a whole recording through one
//! [`OneEuroBank`](super::one_euro::OneEuroBank), as JSON. The filter's arithmetic is the bank's;
//! this module holds the request's shape, its limits and its refusals.
//!
//! The arithmetic is IEEE addition, multiplication and division only, so the native and the wasm
//! build return the same bits.
use serde::{Deserialize, Serialize};

use super::one_euro::OneEuroBank;
pub use super::one_euro::MAX_CHANNELS;
use crate::contract::{self, Refusal};
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.filter.one-euro";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The most samples of one recording.
pub const MAX_SAMPLES: usize = 4096;
/// The most values of one recording, samples times channels.
pub const MAX_VALUES: usize = 32768;
/// The cutoffs a request may ask for, in Hz, both ends included.
pub const CUTOFF_HZ: (f64, f64) = (1e-6, 1e6);
/// The largest beta, in Hz per (unit per second).
pub const MAX_BETA: f64 = 1e6;
/// The largest time, either side of 0, in milliseconds: room for any epoch time.
pub const MAX_ABS_T_MS: f64 = 1e15;
/// The shortest step forward in time, in milliseconds: below a microsecond, so that samples a
/// microsecond apart are accepted at epoch times, where rounding alone can take a quarter off. A
/// step of 0 or backwards is allowed and repeats the output.
///
/// With the bounds above, nothing in the filter leaves the finite numbers: τ lies in
/// [1.5e-7, 1.6e5] s and dt in [5e-7, 2e12] s, so τ/dt is finite; a speed is at most
/// 6.8e38/5e-7 ≈ 1.4e45, and the cutoff it opens at most about 1.4e51.
pub const MIN_STEP_MS: f64 = 5e-4;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 6] = [
    ("layout", "channels[c][k] is channel c's value at t_ms[k]; the output has the same layout"),
    ("smoothing", "a first-order low-pass: x̂ += α(cutoff)·(x − x̂), α(f) = 1/(1 + τ/dt), τ = 1/(2πf), dt in seconds"),
    ("cutoff", "min_cutoff + beta·|dx̂|, where dx̂ is (x − the last output)/dt low-passed at d_cutoff"),
    ("first", "the first sample passes through; a null there reads as 0"),
    ("repeat", "a null value, or a sample whose time does not advance, repeats the last output"),
    ("precision", "values are rounded to 32-bit floats on the way in and out; the filter's state is 64-bit"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn one() -> f64 {
    1.0
}

/// The input of `algoglyph.filter.one-euro`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FilterRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// The cutoff at rest, in Hz, from 1e-6 to 1e6; 1 when absent.
    #[serde(default = "one")]
    pub min_cutoff: f64,
    /// How much the cutoff rises with speed, in Hz per (unit per second), from 0 to 1e6; 0
    /// when absent.
    #[serde(default)]
    pub beta: f64,
    /// The cutoff of the speed's own low-pass, in Hz, from 1e-6 to 1e6; 1 when absent.
    #[serde(default = "one")]
    pub d_cutoff: f64,
    /// Each sample's time, in milliseconds, at most 1e15 either side of 0.
    pub t_ms: Vec<f64>,
    /// One list per channel, as long as `t_ms`; null is a missing value.
    pub channels: Vec<Vec<Option<f64>>>,
}

/// The output of `algoglyph.filter.one-euro`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FilterResult {
    pub capability: String,
    pub contract_version: u32,
    /// Samples filtered, the length of every channel.
    pub samples: u32,
    /// The filtered values, laid out as the input.
    pub channels: Vec<Vec<f64>>,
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
    /// No samples, or no channels.
    EmptyRecording,
    /// More than `MAX_CHANNELS` channels.
    TooManyChannels,
    /// More than `MAX_SAMPLES` samples, or more than `MAX_VALUES` values in all.
    TooManySamples,
    /// A channel is not as long as `t_ms`.
    LengthMismatch,
    /// A cutoff lies outside `CUTOFF_HZ`, or beta outside 0 to `MAX_BETA`.
    InvalidParameter,
    /// A value does not fit a 32-bit float, or a time lies beyond `MAX_ABS_T_MS`.
    ValueOutOfRange,
    /// Time advances by less than `MIN_STEP_MS`.
    StepTooSmall,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 10] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::EmptyRecording,
        Reason::TooManyChannels,
        Reason::TooManySamples,
        Reason::LengthMismatch,
        Reason::InvalidParameter,
        Reason::ValueOutOfRange,
        Reason::StepTooSmall,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManyChannels | Reason::TooManySamples => {
                ErrorCode::LimitExceeded
            }
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

/// Check a request against the contract and the limits: every client passes here, a direct call
/// from Rust as much as a request through any transport.
pub fn validate(req: &FilterRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| {
        Err(ContractError::new(reason, Some(field), message))
    };
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(
            req.contract_version,
            CONTRACT_VERSION,
        ));
    }
    for (name, v) in [("min_cutoff", req.min_cutoff), ("d_cutoff", req.d_cutoff)] {
        if !(CUTOFF_HZ.0..=CUTOFF_HZ.1).contains(&v) {
            return refuse(
                Reason::InvalidParameter,
                name,
                format!("{v:?} Hz is not from {} to {} Hz", CUTOFF_HZ.0, CUTOFF_HZ.1),
            );
        }
    }
    if !(0.0..=MAX_BETA).contains(&req.beta) {
        return refuse(
            Reason::InvalidParameter,
            "beta",
            format!("{:?} is not from 0 to {MAX_BETA}", req.beta),
        );
    }
    let (n, c) = (req.t_ms.len(), req.channels.len());
    if n == 0 || c == 0 {
        let field = if n == 0 { "t_ms" } else { "channels" };
        return refuse(
            Reason::EmptyRecording,
            field,
            "a recording needs at least one sample of one channel".into(),
        );
    }
    if c > MAX_CHANNELS {
        return refuse(
            Reason::TooManyChannels,
            "channels",
            format!("{c} channels; at most {MAX_CHANNELS}"),
        );
    }
    if n > MAX_SAMPLES || n * c > MAX_VALUES {
        let message = format!(
            "{n} samples of {c} channels; at most {MAX_SAMPLES} samples and {MAX_VALUES} values"
        );
        return refuse(Reason::TooManySamples, "t_ms", message);
    }
    for (i, ch) in req.channels.iter().enumerate() {
        if ch.len() != n {
            let message = format!("{} values for {n} times", ch.len());
            return refuse(Reason::LengthMismatch, &format!("channels[{i}]"), message);
        }
        if let Some(k) = ch
            .iter()
            .position(|v| v.is_some_and(|v| !(v as f32).is_finite()))
        {
            return refuse(
                Reason::ValueOutOfRange,
                &format!("channels[{i}][{k}]"),
                "the value does not fit a 32-bit float".into(),
            );
        }
    }
    // the filter's clock stands at the latest time it accepted: a step is measured from there
    let mut clock = req.t_ms[0];
    for (k, &t) in req.t_ms.iter().enumerate() {
        if !(-MAX_ABS_T_MS..=MAX_ABS_T_MS).contains(&t) {
            return refuse(
                Reason::ValueOutOfRange,
                &format!("t_ms[{k}]"),
                format!("{t:?} ms lies beyond {MAX_ABS_T_MS} ms"),
            );
        }
        if t > clock {
            if t - clock < MIN_STEP_MS {
                let message = format!(
                    "time advances by {:?} ms; at least {MIN_STEP_MS}, or not at all",
                    t - clock
                );
                return refuse(Reason::StepTooSmall, &format!("t_ms[{k}]"), message);
            }
            clock = t;
        }
    }
    Ok(())
}

/// Filter one recording.
pub fn filter(req: &FilterRequest) -> Result<FilterResult, ContractError> {
    validate(req)?;
    let c = req.channels.len();
    let mut bank = OneEuroBank::new();
    bank.init(c, req.min_cutoff, req.beta, req.d_cutoff);
    let (mut input, mut output) = (vec![0.0f32; c], vec![0.0f32; c]);
    let mut channels = vec![Vec::with_capacity(req.t_ms.len()); c];
    for (k, &t) in req.t_ms.iter().enumerate() {
        for (slot, ch) in input.iter_mut().zip(&req.channels) {
            *slot = ch[k].map_or(f32::NAN, |v| v as f32);
        }
        bank.filter(t, &input, &mut output);
        for (ch, v) in channels.iter_mut().zip(&output) {
            ch.push(f64::from(*v));
        }
    }
    Ok(FilterResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        samples: req.t_ms.len() as u32,
        channels,
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<FilterResult, ContractError> {
    filter(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope the wasm module returns.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

/// [`respond`] for raw bytes ([`contract::respond_bytes`]).
pub fn respond_bytes(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle)
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../fixtures/one-euro/reference.json");

    fn req(n: usize, c: usize) -> FilterRequest {
        FilterRequest {
            contract_version: 1,
            min_cutoff: 1.0,
            beta: 0.0,
            d_cutoff: 1.0,
            t_ms: (0..n).map(|k| k as f64 * 20.0).collect(),
            channels: vec![vec![Some(1.0); n]; c],
        }
    }

    fn refused(change: impl FnOnce(&mut FilterRequest)) -> (ErrorCode, Reason, String) {
        let mut r = req(3, 2);
        change(&mut r);
        let e = filter(&r).unwrap_err();
        (e.code, e.reason, e.field.unwrap_or_default())
    }

    #[test]
    fn the_first_steps_are_the_paper_arithmetic_by_hand() {
        // one channel, dt = 0.5 s, min_cutoff = 1/π Hz, so τ = 0.5 s = dt and α = 1/2: a step from
        // 0 to 8 halves its distance each sample, 4, 6, 7; a null and a stalled clock repeat
        let r = FilterRequest {
            min_cutoff: 1.0 / std::f64::consts::PI,
            t_ms: vec![0.0, 500.0, 1000.0, 1500.0, 1500.0, 2000.0],
            channels: vec![vec![
                Some(0.0),
                Some(8.0),
                Some(8.0),
                Some(8.0),
                Some(99.0),
                None,
            ]],
            ..req(1, 1)
        };
        assert_eq!(
            filter(&r).unwrap().channels,
            [[0.0, 4.0, 6.0, 7.0, 7.0, 7.0]]
        );
        // the same with β = 1/(8π) and d_cutoff = 1/π: dx̂ = ½·(8/0.5) = 8, so the cutoff doubles,
        // τ = ¼ s, α = 1/(1 + ½) = ⅔ and the first step reaches 16/3
        let fast = FilterRequest {
            beta: 1.0 / (8.0 * std::f64::consts::PI),
            d_cutoff: r.min_cutoff,
            ..r
        };
        assert_eq!(
            filter(&fast).unwrap().channels[0][1],
            f64::from(16.0f32 / 3.0)
        );
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        assert_eq!(
            filter(&req(MAX_VALUES / MAX_CHANNELS, MAX_CHANNELS))
                .unwrap()
                .channels
                .len(),
            MAX_CHANNELS
        );
        assert_eq!(
            filter(&req(MAX_SAMPLES, MAX_VALUES / MAX_SAMPLES))
                .unwrap()
                .samples as usize,
            MAX_SAMPLES
        );
        for (r, reason) in [
            (req(1, MAX_CHANNELS + 1), Reason::TooManyChannels),
            (req(MAX_SAMPLES + 1, 1), Reason::TooManySamples),
            (
                req(MAX_VALUES / MAX_CHANNELS + 1, MAX_CHANNELS),
                Reason::TooManySamples,
            ),
        ] {
            let e = filter(&r).unwrap_err();
            assert_eq!((e.code, e.reason), (ErrorCode::LimitExceeded, reason));
        }
        // the largest recording at full precision fits the request cap's other side: its answer
        // is bounded by the values, and a request past the cap is refused before parsing
        assert_eq!(
            handle(&" ".repeat(MAX_REQUEST_BYTES + 1))
                .unwrap_err()
                .reason,
            Reason::RequestTooLarge
        );
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        use ErrorCode::{InvalidInput, UnsupportedVersion};
        let is = |got: (ErrorCode, Reason, String), reason, field: &str| {
            assert_eq!(got, (InvalidInput, reason, field.to_owned()))
        };
        is(
            refused(|r| r.min_cutoff = 0.0),
            Reason::InvalidParameter,
            "min_cutoff",
        );
        is(
            refused(|r| r.d_cutoff = f64::NAN),
            Reason::InvalidParameter,
            "d_cutoff",
        );
        is(refused(|r| r.beta = -0.1), Reason::InvalidParameter, "beta");
        is(
            refused(|r| r.beta = MAX_BETA * 1.001),
            Reason::InvalidParameter,
            "beta",
        );
        is(
            refused(|r| r.min_cutoff = CUTOFF_HZ.0 * 0.999),
            Reason::InvalidParameter,
            "min_cutoff",
        );
        is(
            refused(|r| r.d_cutoff = CUTOFF_HZ.1 * 1.001),
            Reason::InvalidParameter,
            "d_cutoff",
        );
        is(
            refused(|r| r.t_ms[0] = -MAX_ABS_T_MS * 1.001),
            Reason::ValueOutOfRange,
            "t_ms[0]",
        );
        is(refused(|r| r.t_ms.clear()), Reason::EmptyRecording, "t_ms");
        is(
            refused(|r| r.channels.clear()),
            Reason::EmptyRecording,
            "channels",
        );
        is(
            refused(|r| r.channels[1].truncate(2)),
            Reason::LengthMismatch,
            "channels[1]",
        );
        is(
            refused(|r| r.channels[1][2] = Some(1e39)),
            Reason::ValueOutOfRange,
            "channels[1][2]",
        );
        is(
            refused(|r| r.t_ms[1] = f64::INFINITY),
            Reason::ValueOutOfRange,
            "t_ms[1]",
        );
        is(
            refused(|r| r.t_ms[1] = 1e-4),
            Reason::StepTooSmall,
            "t_ms[1]",
        );
        // the step is measured from the filter's clock, not from a sample that went backwards
        is(
            refused(|r| r.t_ms = vec![20.0, 0.0, 20.0001]),
            Reason::StepTooSmall,
            "t_ms[2]",
        );
        assert!(filter(&FilterRequest {
            t_ms: vec![20.0, 0.0, 20.0],
            ..req(3, 1)
        })
        .is_ok());
        assert_eq!(refused(|r| r.contract_version = 2).0, UnsupportedVersion);
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"t_ms":[0]}"#, Reason::MalformedRequest),
            (
                r#"{"t_ms":[0],"channels":[[1]],"gain":2}"#,
                Reason::MalformedRequest,
            ),
            (
                r#"{"t_ms":[0],"channels":[[1]],"gain":2,"contract_version":2}"#,
                Reason::UnsupportedVersion,
            ),
        ] {
            assert_eq!(handle(text).unwrap_err().reason, reason, "{text}");
        }
        assert!(respond_bytes(&[0xFF], 1).contains("malformed_request"));
        assert!(respond_bytes(&[], MAX_REQUEST_BYTES + 1).contains("request_too_large"));
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
    }

    #[test]
    fn the_extremes_the_contract_admits_stay_finite() {
        // every corner of the parameters, over the longest and the shortest steps, between the
        // largest values and from rest
        let big = f64::from(f32::MAX);
        let t = MAX_ABS_T_MS;
        let clocks = [
            vec![-t, t, t],
            vec![0.0, MIN_STEP_MS, 2.0 * MIN_STEP_MS],
            vec![0.0, MIN_STEP_MS, t],
            vec![-t, 0.0, MIN_STEP_MS],
        ];
        let values = [
            [big, -big, big],
            [0.0, big, -big],
            [big, big, 0.0],
            [0.0, 0.0, big],
        ];
        for min_cutoff in [CUTOFF_HZ.0, CUTOFF_HZ.1] {
            for d_cutoff in [CUTOFF_HZ.0, CUTOFF_HZ.1] {
                for beta in [0.0, f64::MIN_POSITIVE, MAX_BETA] {
                    for t_ms in &clocks {
                        let channels = values
                            .iter()
                            .map(|v| v.iter().map(|x| Some(*x)).collect())
                            .collect();
                        let r = FilterRequest {
                            min_cutoff,
                            beta,
                            d_cutoff,
                            t_ms: t_ms.clone(),
                            channels,
                            ..req(1, 1)
                        };
                        let out = filter(&r).unwrap();
                        assert!(
                            out.channels.iter().flatten().all(|v| v.is_finite()),
                            "{r:?}: {:?}",
                            out.channels
                        );
                    }
                }
            }
        }
    }

    #[test]
    fn requests_that_once_answered_nan_are_refused() {
        // τ and dt both overflowed, and inf/inf is not a number
        for (text, field) in [
            (
                r#"{"min_cutoff":5e-324,"t_ms":[-1.7e308,1.7e308,1.75e308],"channels":[[1,2,3]]}"#,
                "min_cutoff",
            ),
            (
                r#"{"d_cutoff":1e-310,"t_ms":[-1e308,1e308],"channels":[[1,2]]}"#,
                "d_cutoff",
            ),
        ] {
            let e = handle(text).unwrap_err();
            assert_eq!(
                (e.code, e.reason, e.field.as_deref()),
                (
                    ErrorCode::InvalidInput,
                    Reason::InvalidParameter,
                    Some(field)
                )
            );
        }
        let e = handle(r#"{"t_ms":[-1.7e308,1.7e308],"channels":[[1,2]]}"#).unwrap_err();
        assert_eq!(
            (e.reason, e.field.as_deref()),
            (Reason::ValueOutOfRange, Some("t_ms[0]"))
        );
    }

    #[test]
    fn samples_a_microsecond_apart_are_accepted_at_epoch_times() {
        let start = 1.8e12;
        let t_ms: Vec<f64> = (0..1000).map(|k| start + f64::from(k) * 1e-3).collect();
        assert!(
            t_ms.windows(2).any(|w| w[1] - w[0] < 1e-3),
            "rounding takes some steps below a microsecond"
        );
        assert!(filter(&FilterRequest {
            t_ms,
            ..req(1000, 1)
        })
        .is_ok());
    }

    #[test]
    fn the_reference_outputs_are_the_committed_ones() {
        assert_eq!(
            respond(REFERENCE) + "\n",
            include_str!("../../fixtures/one-euro/reference.result.json")
        );
    }

    #[test]
    #[ignore = "writes the fixture; run with --ignored after changing the filter (just one-euro-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/one-euro");
        std::fs::write(
            format!("{dir}/reference.result.json"),
            respond(REFERENCE) + "\n",
        )
        .unwrap();
    }
}
