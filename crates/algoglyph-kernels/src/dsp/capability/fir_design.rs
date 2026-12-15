//! `algoglyph.dsp.fir-design`, contract version 1: a linear-phase low-pass by the Kaiser window
//! method ([`crate::dsp::fir::lowpass`]), as JSON: its taps, the window's beta, and its magnitude
//! response measured at evenly spaced frequencies. The design's arithmetic is the kernel's; this
//! module holds the request's shape, its limits and its refusals.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::fir::{lowpass, passband_ripple_db, response_db, worst_stopband_db};
use crate::dsp::window::kaiser_beta;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.fir-design";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The sample rates a request may give, in Hz, both ends included.
pub const RATE_HZ: (f64, f64) = (1.0, 1e9);
/// The stopband attenuations a request may ask for, in dB, both ends included.
pub const ATTEN_DB: (f64, f64) = (20.0, 150.0);
/// The most taps a design may have: a narrower transition is refused, not truncated.
pub const MAX_TAPS: usize = 1025;
/// The fewest and the most frequencies the response is measured at.
pub const POINTS: (u32, u32) = (2, 1024);
/// The steps results are rounded to: beta to 1e-9, levels in dB to 1e-4 dB, and no level
/// below -300 dB (an exact zero of the response).
pub const BETA_PER: f64 = 1e9;
pub const DB_PER: f64 = 1e4;
pub const FLOOR_DB: f64 = 300.0;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 7] = [
    ("taps", "N = ceil((A - 7.95) / (14.36 · Δf)) + 1, made odd, where A is atten_db and Δf = (stop_hz - pass_hz) / rate_hz (Kaiser 1974)"),
    ("beta", "0.1102 (A - 8.7) above 50 dB, 0.5842 (A - 21)^0.4 + 0.07886 (A - 21) from 21 to 50 dB, 0 below"),
    ("taps-values", "the ideal low-pass sin(2π fc t)/(π t), fc midway between pass_hz and stop_hz, times the Kaiser window, scaled so the taps sum to 1 (unity gain at 0 Hz), rounded to 32-bit floats"),
    ("response", "|H(f)| in dB at `points` frequencies from 0 to rate_hz/2 inclusive, evenly spaced, H(f) = Σ h[n] e^(-2πi f n / rate_hz)"),
    ("measures", "passband_ripple_db: the largest |H| in dB from 0 to pass_hz; worst_stopband_db: the highest |H| in dB from stop_hz to rate_hz/2; both sampled at 4·max(N, 64) + 1 points"),
    ("limits", "N at most 1025 taps; a transition too narrow for it is refused, never truncated"),
    ("precision", "beta to 1e-9 and every level to 1e-4 dB, none below -300 dB: the platform's sine and logarithm may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn default_points() -> u32 {
    64
}

/// The input of `algoglyph.dsp.fir-design`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FirDesignRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// The sample rate, in Hz, from 1 to 1e9.
    pub rate_hz: f64,
    /// Where the passband ends, in Hz: above 0 and below `stop_hz`.
    pub pass_hz: f64,
    /// Where the stopband starts, in Hz: at most half the sample rate.
    pub stop_hz: f64,
    /// The stopband's attenuation, in dB, from 20 to 150.
    pub atten_db: f64,
    /// How many frequencies, from 0 to half the sample rate, the response is measured at, from
    /// 2 to 1024; 64 when absent.
    #[serde(default = "default_points")]
    pub points: u32,
}

/// The magnitude response at one frequency.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ResponsePoint {
    /// The frequency, in Hz.
    pub f_hz: f64,
    /// |H(f)| in dB, to 1e-4 dB, at least -300.
    pub db: f64,
}

/// The output of `algoglyph.dsp.fir-design`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FirDesignResult {
    pub capability: String,
    pub contract_version: u32,
    /// The number of taps, odd.
    pub taps: u32,
    /// The Kaiser window's beta, to 1e-9.
    pub beta: f64,
    /// The ideal filter's cutoff, midway between the pass and the stop edge, in Hz.
    pub cutoff_hz: f64,
    /// The filter's delay, (taps - 1) / 2 samples.
    pub delay_samples: u32,
    /// The taps, 32-bit floats, symmetric, summing to 1.
    pub coefficients: Vec<f64>,
    /// The largest deviation from 0 dB in the passband, in dB.
    pub passband_ripple_db: f64,
    /// The highest level in the stopband, in dB.
    pub worst_stopband_db: f64,
    /// The magnitude response from 0 to half the sample rate.
    pub response: Vec<ResponsePoint>,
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
    /// A number is not finite or lies outside its range (`RATE_HZ`, `ATTEN_DB`).
    InvalidParameter,
    /// The edges are not 0 < pass_hz < stop_hz <= rate_hz / 2.
    InvalidBand,
    /// The design needs more than `MAX_TAPS` taps.
    TooManyTaps,
    /// More than `POINTS.1` points (fewer than `POINTS.0` is an invalid parameter).
    TooManyPoints,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 7] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::InvalidBand,
        Reason::TooManyTaps,
        Reason::TooManyPoints,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManyTaps | Reason::TooManyPoints => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

/// The taps a design needs, as the kernel counts them ([`crate::dsp::window::kaiser_taps`]), or
/// `None` past `MAX_TAPS`: computed here in floating point first, so a tiny transition is
/// refused before it overflows a count.
fn taps_needed(req: &FirDesignRequest) -> Option<usize> {
    // the kernel's own arithmetic: the edges as fractions of the rate, then their difference
    let transition = req.stop_hz / req.rate_hz - req.pass_hz / req.rate_hz;
    let n = ((req.atten_db - 7.95) / (14.36 * transition)).ceil().max(1.0) + 1.0;
    (n <= MAX_TAPS as f64).then(|| (n as usize) | 1)
}

/// Check a request against the contract and the limits: every client passes here.
pub fn validate(req: &FirDesignRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    if !(RATE_HZ.0..=RATE_HZ.1).contains(&req.rate_hz) {
        return refuse(Reason::InvalidParameter, "rate_hz", format!("{:?} Hz is not from {} to {} Hz", req.rate_hz, RATE_HZ.0, RATE_HZ.1));
    }
    if !(ATTEN_DB.0..=ATTEN_DB.1).contains(&req.atten_db) {
        return refuse(Reason::InvalidParameter, "atten_db", format!("{:?} dB is not from {} to {} dB", req.atten_db, ATTEN_DB.0, ATTEN_DB.1));
    }
    for (name, v) in [("pass_hz", req.pass_hz), ("stop_hz", req.stop_hz)] {
        if !v.is_finite() {
            return refuse(Reason::InvalidParameter, name, format!("{v:?} is not a number of Hz"));
        }
    }
    if req.pass_hz <= 0.0 {
        return refuse(Reason::InvalidBand, "pass_hz", format!("{:?} Hz; the passband must end above 0 Hz", req.pass_hz));
    }
    if req.stop_hz <= req.pass_hz {
        let message = format!("{:?} Hz is not above pass_hz, {:?} Hz", req.stop_hz, req.pass_hz);
        return refuse(Reason::InvalidBand, "stop_hz", message);
    }
    if req.stop_hz > req.rate_hz / 2.0 {
        let message = format!("{:?} Hz lies above half the sample rate, {:?} Hz", req.stop_hz, req.rate_hz / 2.0);
        return refuse(Reason::InvalidBand, "stop_hz", message);
    }
    if req.points < POINTS.0 || req.points > POINTS.1 {
        let reason = if req.points < POINTS.0 { Reason::InvalidParameter } else { Reason::TooManyPoints };
        return refuse(reason, "points", format!("{} points; from {} to {}", req.points, POINTS.0, POINTS.1));
    }
    if taps_needed(req).is_none() {
        let message = format!("a transition of {:?} Hz at {:?} dB needs more than {MAX_TAPS} taps", req.stop_hz - req.pass_hz, req.atten_db);
        return refuse(Reason::TooManyTaps, "stop_hz", message);
    }
    Ok(())
}

/// Design one filter and measure it.
pub fn design(req: &FirDesignRequest) -> Result<FirDesignResult, ContractError> {
    validate(req)?;
    let (rate, pass, stop) = (req.rate_hz, req.pass_hz / req.rate_hz, req.stop_hz / req.rate_hz);
    let h = lowpass(pass, stop, req.atten_db);
    let db = |v: f64| round(v, DB_PER, FLOOR_DB);
    let last = f64::from(req.points - 1);
    let response = (0..req.points)
        .map(|k| {
            let f_hz = rate / 2.0 * f64::from(k) / last;
            ResponsePoint { f_hz, db: db(response_db(&h, f_hz / rate)) }
        })
        .collect();
    Ok(FirDesignResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        taps: h.len() as u32,
        beta: round(kaiser_beta(req.atten_db), BETA_PER, 1e3),
        cutoff_hz: (req.pass_hz + req.stop_hz) / 2.0,
        delay_samples: (h.len() as u32 - 1) / 2,
        coefficients: h.iter().map(|&v| f64::from(v)).collect(),
        passband_ripple_db: db(passband_ripple_db(&h, pass)),
        worst_stopband_db: db(worst_stopband_db(&h, stop)),
        response,
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<FirDesignResult, ContractError> {
    design(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-fir-design/reference.json");

    fn req() -> FirDesignRequest {
        FirDesignRequest { contract_version: 1, rate_hz: 48_000.0, pass_hz: 4_000.0, stop_hz: 6_000.0, atten_db: 60.0, points: 64 }
    }

    fn refused(change: impl FnOnce(&mut FirDesignRequest)) -> (ErrorCode, Reason, String) {
        let mut r = req();
        change(&mut r);
        let e = design(&r).unwrap_err();
        (e.code, e.reason, e.field.unwrap_or_default())
    }

    #[test]
    fn a_design_meets_its_own_specification() {
        let d = design(&req()).unwrap();
        // N = ceil(52.05 / (14.36 · 2000/48000)) + 1 = ceil(86.99) + 1 = 88, made odd: 89
        assert_eq!((d.taps, d.delay_samples), (89, 44));
        assert_eq!(Some(d.taps as usize), taps_needed(&req()));
        assert_eq!(d.beta, round(0.1102 * (60.0 - 8.7), BETA_PER, 1e3));
        assert_eq!(d.cutoff_hz, 5_000.0);
        assert_eq!(d.coefficients.len(), 89);
        let sum: f64 = d.coefficients.iter().sum();
        assert!((sum - 1.0).abs() < 1e-5, "{sum}");
        for k in 0..89 {
            assert!((d.coefficients[k] - d.coefficients[88 - k]).abs() < 1e-7, "linear phase: symmetric taps");
        }
        assert!(d.worst_stopband_db <= -59.0, "{}", d.worst_stopband_db);
        assert!(d.passband_ripple_db < 0.02, "{}", d.passband_ripple_db);
        assert_eq!(d.response.len(), 64);
        assert_eq!((d.response[0].f_hz, d.response[63].f_hz), (0.0, 24_000.0));
        assert!(d.response[0].db.abs() < 1e-3, "{}", d.response[0].db);
        for p in &d.response {
            // the worst level is sampled on a finer grid of its own, so a point may sit a little above it
            assert!(p.f_hz < 6_000.0 || p.db <= d.worst_stopband_db + 0.5, "{p:?}");
            assert!(p.db >= -FLOOR_DB);
        }
    }

    #[test]
    fn beta_follows_kaisers_three_regions() {
        let beta = |atten_db| design(&FirDesignRequest { atten_db, ..req() }).unwrap().beta;
        assert_eq!(beta(20.0), 0.0);
        assert_eq!(beta(80.0), round(0.1102 * 71.3, BETA_PER, 1e3));
        let mid = beta(40.0);
        assert!((mid - (0.5842 * 19f64.powf(0.4) + 0.07886 * 19.0)).abs() < 1e-9, "{mid}");
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        // 1025 taps exactly: (150 - 7.95) / (14.36 · Δf) = 1024 at Δf = 142.05 / (14.36 · 1024)
        let edge = 142.05 / (14.36 * 1024.0);
        let widest = FirDesignRequest { rate_hz: 1.0, pass_hz: 0.25, stop_hz: 0.25 + edge * 1.000_001, atten_db: 150.0, points: 1024, ..req() };
        assert_eq!(design(&widest).unwrap().taps as usize, MAX_TAPS);
        let past = FirDesignRequest { stop_hz: 0.25 + edge * 0.999, ..widest.clone() };
        let e = design(&past).unwrap_err();
        assert_eq!((e.code, e.reason), (ErrorCode::LimitExceeded, Reason::TooManyTaps));
        // a transition of almost nothing is refused, not counted to overflow
        let tiny = FirDesignRequest { stop_hz: 0.25 + 1e-15, ..widest };
        assert_eq!(design(&tiny).unwrap_err().reason, Reason::TooManyTaps);
        let e = design(&FirDesignRequest { points: POINTS.1 + 1, ..req() }).unwrap_err();
        assert_eq!((e.code, e.reason), (ErrorCode::LimitExceeded, Reason::TooManyPoints));
        assert_eq!(design(&FirDesignRequest { points: POINTS.1, ..req() }).unwrap().response.len(), 1024);
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        use ErrorCode::InvalidInput;
        let is = |got: (ErrorCode, Reason, String), reason, field: &str| assert_eq!(got, (InvalidInput, reason, field.to_owned()));
        is(refused(|r| r.rate_hz = 0.5), Reason::InvalidParameter, "rate_hz");
        is(refused(|r| r.rate_hz = f64::NAN), Reason::InvalidParameter, "rate_hz");
        is(refused(|r| r.atten_db = 19.9), Reason::InvalidParameter, "atten_db");
        is(refused(|r| r.atten_db = 150.1), Reason::InvalidParameter, "atten_db");
        is(refused(|r| r.pass_hz = f64::INFINITY), Reason::InvalidParameter, "pass_hz");
        is(refused(|r| r.stop_hz = f64::NAN), Reason::InvalidParameter, "stop_hz");
        is(refused(|r| r.points = 1), Reason::InvalidParameter, "points");
        is(refused(|r| r.pass_hz = 0.0), Reason::InvalidBand, "pass_hz");
        is(refused(|r| r.stop_hz = r.pass_hz), Reason::InvalidBand, "stop_hz");
        is(refused(|r| r.stop_hz = 24_000.5), Reason::InvalidBand, "stop_hz");
        assert!(design(&FirDesignRequest { stop_hz: 24_000.0, ..req() }).is_ok(), "the stop edge may be half the rate");
        assert_eq!(refused(|r| r.contract_version = 2).0, ErrorCode::UnsupportedVersion);
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"rate_hz":48000}"#, Reason::MalformedRequest),
            (r#"{"rate_hz":48000,"pass_hz":1,"stop_hz":2,"atten_db":60,"window":"hann"}"#, Reason::MalformedRequest),
            (r#"{"rate_hz":48000,"pass_hz":1,"stop_hz":2,"atten_db":60,"points":-1}"#, Reason::MalformedRequest),
            (r#"{"contract_version":2,"window":"hann"}"#, Reason::UnsupportedVersion),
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
        let committed = include_str!("../../../fixtures/dsp-fir-design/reference.result.json");
        let ours = respond(REFERENCE);
        // the answer in full on a mismatch: it is the fixture to commit (`just dsp-fixtures`)
        assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-fir-design/reference.result.json differs; ours:\n{ours}");
    }

    #[test]
    #[ignore = "writes the fixture; run with --ignored after changing the design (just dsp-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-fir-design");
        std::fs::write(format!("{dir}/reference.result.json"), respond(REFERENCE) + "\n").unwrap();
    }
}
