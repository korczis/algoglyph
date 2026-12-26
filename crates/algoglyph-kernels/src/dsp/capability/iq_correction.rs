//! `algoglyph.dsp.iq-correction`, contract version 1: a radio's own DC and the mirror image of its
//! I and Q mismatch, found from the samples and taken out, as JSON. The computation is
//! [`IqBalance`], the one a radio's stream passes through; this module makes the band a request
//! describes, puts it through a radio with the faults it names, and compares what was found with
//! what was put there.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::iq::{Correction, IqBalance, IqRules, IqSettings};
use crate::dsp::spectrum::SpectrumAnalyzer;
use crate::dsp::synth::{add_noise, fm, murmur, unbalance};
use crate::dsp::C32;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.iq-correction";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The sample rates a request may give, in Hz, both ends included.
pub const RATE_HZ: (f64, f64) = (48_000.0, 20e6);
/// The most stations, their levels and the noise's in dBFS, and their deviations in Hz.
pub const MAX_STATIONS: usize = 8;
pub const LEVEL_DBFS: (f64, f64) = (-140.0, 0.0);
pub const DEVIATION_HZ: (f64, f64) = (0.0, 100_000.0);
/// The radio's faults: Q against I in dB and in degrees off the right angle, and the constant.
pub const GAIN_DB: (f64, f64) = (-6.0, 6.0);
pub const PHASE_DEG: (f64, f64) = (-45.0, 45.0);
pub const DC: (f64, f64) = (-0.5, 0.5);
/// The rules a request may set, in dB and as a share.
pub const CONTRAST_DB: (f64, f64) = (3.0, 60.0);
pub const COHERENCE: (f64, f64) = (0.0, 1.0);
/// The samples of a described band.
pub const SAMPLES: (u32, u32) = (65_536, 524_288);
/// The samples in a frame, the frames between two looks on average, and the frames remembered.
pub const SETTINGS: IqSettings = IqSettings { size: 1024, every: 2, memory: 64 };
/// The bins of the two spectra.
pub const BINS: usize = 128;
/// The top of a station's audio, in Hz.
pub const AUDIO_HZ: f64 = 3_000.0;
/// The steps results are rounded to: levels, decibels of mismatch, degrees and the constant.
pub const DB_PER: f64 = 10.0;
pub const GAIN_PER: f64 = 1_000.0;
pub const PHASE_PER: f64 = 100.0;
pub const DC_PER: f64 = 1e5;
/// No level is below this.
pub const FLOOR_DB: f64 = 120.0;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 8] = [
    ("band", "each station is a carrier at offset_hz frequency-modulated by noise below about 3 kHz of its own (seeded by `seed` and its place in the list), deviation_hz at 0.4 rms full scale; deviation_hz 0 leaves the bare carrier; noise_dbfs adds complex Gaussian noise of that total power"),
    ("radio", "I' = I + dc_i and Q' = g (Q cos p + I sin p) + dc_q, g = 10^(gain_db / 20) and p = phase_deg: with r = g e^(-jp) a station x comes out as a x + b x* with b = w a*, its image |w| = |1 - r| / |1 + r| times as strong"),
    ("correction", "z = (y - dc - w (y - dc)*) / (1 - |w|²), applied to every sample; a new one is reached in a straight line over one frame"),
    ("estimate", "frames of 1024 samples under a Blackman-Harris window, on average one in 2; for each pair of bins k and -k the averages of both powers and of Y(k) Y(-k) over up to 64 frames, the oldest fading; w is the sum of the products over the sum of the stronger powers, over the pairs trusted"),
    ("trusted", "a pair more than 8 bins from the centre whose stronger side is contrast_db above the weaker, and of whose weaker side a share of `coherence` follows the stronger; no pair trusted, or fewer than 32 frames, and the last correction stays (none at first)"),
    ("dc", "the mean of the middle bin, while that mean holds half of the bin's power or more; otherwise the last one stays"),
    ("measures", "image_before_db and image_after_db follow from the faults put in and the correction in use at the end: |b - w a*| / |a - w b*|, the image beside its station; both spectra are of the second half of the samples, 1024-sample blocks reduced to 128 bins by the maximum"),
    ("precision", "levels to 0.1 dB, none below -120 dB, the mismatch to 0.001 dB and 0.01 degrees, the constant to 1e-5: the platform's sine and logarithm may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn default_deviation() -> f64 {
    5_000.0
}

fn default_seed() -> u32 {
    1
}

fn default_samples() -> u32 {
    131_072
}

fn default_contrast() -> f64 {
    f64::from(IqRules::default().contrast_db)
}

fn default_coherence() -> f64 {
    f64::from(IqRules::default().coherence)
}

/// One station of the band.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Station {
    /// Its carrier's frequency from the centre, in Hz: at most half the sample rate either way.
    pub offset_hz: f64,
    /// Its level, in dBFS, from -140 to 0.
    pub level_dbfs: f64,
    /// How far its audio moves the carrier, in Hz, from 0 (a bare carrier) to 100000; 5000 when
    /// absent.
    #[serde(default = "default_deviation")]
    pub deviation_hz: f64,
}

/// A correction given instead of the one found.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Given {
    /// How much stronger Q is than I, in dB, from -6 to 6.
    pub gain_db: f64,
    /// How far Q is off the right angle, in degrees, from -45 to 45.
    pub phase_deg: f64,
    /// The constant in I and in Q, from -0.5 to 0.5; 0 when absent.
    #[serde(default)]
    pub dc_i: f64,
    #[serde(default)]
    pub dc_q: f64,
}

/// The input of `algoglyph.dsp.iq-correction`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct IqCorrectionRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// The sample rate, in Hz, from 48000 to 20000000.
    pub rate_hz: f64,
    /// The stations of the band, at most 8.
    pub stations: Vec<Station>,
    /// The noise's total power, in dBFS, from -140 to 0; none when absent.
    #[serde(default)]
    pub noise_dbfs: Option<f64>,
    /// How much stronger the radio's Q path is than its I path, in dB, from -6 to 6; 0 when
    /// absent.
    #[serde(default)]
    pub gain_db: f64,
    /// How far the radio's Q is off the right angle, in degrees, from -45 to 45; 0 when absent.
    #[serde(default)]
    pub phase_deg: f64,
    /// The constant the radio adds to I and to Q, full scale 1, from -0.5 to 0.5; 0 when absent.
    #[serde(default)]
    pub dc_i: f64,
    #[serde(default)]
    pub dc_q: f64,
    /// The seed of the stations' audio and of the noise, 1 to 4294967295; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u32,
    /// How many samples, from 65536 to 524288; 131072 when absent.
    #[serde(default = "default_samples")]
    pub samples: u32,
    /// How far one side of a pair must stand above the other to be believed, in dB, from 3 to 60;
    /// 20 when absent.
    #[serde(default = "default_contrast")]
    pub contrast_db: f64,
    /// How much of the weaker side must follow the stronger, from 0 to 1; 0.5 when absent.
    #[serde(default = "default_coherence")]
    pub coherence: f64,
    /// A correction to use from the first sample on, instead of the one found.
    #[serde(default)]
    pub given: Option<Given>,
}

/// The correction in use at the end.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct InUse {
    /// How much stronger it takes Q to be than I, in dB.
    pub gain_db: f64,
    /// How far off the right angle it takes Q to be, in degrees.
    pub phase_deg: f64,
    /// The constant it takes away.
    pub dc_i: f64,
    pub dc_q: f64,
}

/// The output of `algoglyph.dsp.iq-correction`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct IqCorrectionResult {
    pub capability: String,
    pub contract_version: u32,
    /// The frames looked at, up to 64: those the averages remember.
    pub frames: u32,
    /// The correction in use at the end.
    pub correction: InUse,
    /// The pairs of bins the estimate stands on; 0 where nothing could be learnt.
    pub pairs: u32,
    /// How far those pairs disagree, in dB beside a station; null without pairs.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub spread_db: Option<f64>,
    /// Every station's image beside it, in dB: as the radio gives it, and corrected.
    pub image_before_db: f64,
    pub image_after_db: f64,
    /// The level of the constant, in dBFS: as the radio gives it, and what is left of it.
    pub dc_before_dbfs: f64,
    pub dc_after_dbfs: f64,
    /// The middle of the spectra's first bin and the distance between two, in Hz.
    pub first_hz: f64,
    pub bin_hz: f64,
    /// The band as the radio gives it and corrected, in dBFS, lowest frequency first.
    pub before_db: Vec<f64>,
    pub after_db: Vec<f64>,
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
    /// More than `MAX_STATIONS` stations.
    TooManyStations,
    /// More than `SAMPLES.1` samples (fewer than `SAMPLES.0` is an invalid parameter).
    TooManySamples,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 6] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::TooManyStations,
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
            Reason::RequestTooLarge | Reason::TooManyStations | Reason::TooManySamples => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

/// Check a request against the contract and the limits: every client passes here.
pub fn validate(req: &IqCorrectionRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    if req.stations.len() > MAX_STATIONS {
        return refuse(Reason::TooManyStations, "stations", format!("{} stations; at most {MAX_STATIONS}", req.stations.len()));
    }
    let mut ranges = vec![
        ("rate_hz".to_owned(), req.rate_hz, RATE_HZ, "Hz"),
        ("noise_dbfs".to_owned(), req.noise_dbfs.unwrap_or(LEVEL_DBFS.0), LEVEL_DBFS, "dBFS"),
        ("gain_db".to_owned(), req.gain_db, GAIN_DB, "dB"),
        ("phase_deg".to_owned(), req.phase_deg, PHASE_DEG, "degrees"),
        ("dc_i".to_owned(), req.dc_i, DC, "of full scale"),
        ("dc_q".to_owned(), req.dc_q, DC, "of full scale"),
        ("contrast_db".to_owned(), req.contrast_db, CONTRAST_DB, "dB"),
        ("coherence".to_owned(), req.coherence, COHERENCE, "of 1"),
    ];
    if let Some(g) = &req.given {
        ranges.extend([
            ("given.gain_db".to_owned(), g.gain_db, GAIN_DB, "dB"),
            ("given.phase_deg".to_owned(), g.phase_deg, PHASE_DEG, "degrees"),
            ("given.dc_i".to_owned(), g.dc_i, DC, "of full scale"),
            ("given.dc_q".to_owned(), g.dc_q, DC, "of full scale"),
        ]);
    }
    let half = req.rate_hz / 2.0;
    for (k, s) in req.stations.iter().enumerate() {
        ranges.extend([
            (format!("stations[{k}].offset_hz"), s.offset_hz, (-half, half), "Hz"),
            (format!("stations[{k}].level_dbfs"), s.level_dbfs, LEVEL_DBFS, "dBFS"),
            (format!("stations[{k}].deviation_hz"), s.deviation_hz, DEVIATION_HZ, "Hz"),
        ]);
    }
    for (name, v, (lo, hi), unit) in ranges {
        if !(lo..=hi).contains(&v) {
            return refuse(Reason::InvalidParameter, &name, format!("{v:?} is not from {lo} to {hi} {unit}"));
        }
    }
    if req.seed == 0 {
        return refuse(Reason::InvalidParameter, "seed", "the seed is at least 1".into());
    }
    if req.samples < SAMPLES.0 || req.samples > SAMPLES.1 {
        let reason = if req.samples < SAMPLES.0 { Reason::InvalidParameter } else { Reason::TooManySamples };
        return refuse(reason, "samples", format!("{} samples; from {} to {}", req.samples, SAMPLES.0, SAMPLES.1));
    }
    Ok(())
}

/// The band as it reaches the radio.
fn band(req: &IqCorrectionRequest) -> Vec<C32> {
    let n = req.samples as usize;
    let mut iq = vec![C32::default(); n];
    for (k, s) in req.stations.iter().enumerate() {
        // a stream of its own for each: the multiplier spreads seeds that lie side by side
        let seed = (u64::from(req.seed) + k as u64 + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
        let audio = murmur(n, req.rate_hz, AUDIO_HZ, seed);
        for (v, x) in iq.iter_mut().zip(fm(&audio, req.rate_hz, s.offset_hz, s.deviation_hz, s.level_dbfs)) {
            *v += x;
        }
    }
    if let Some(level) = req.noise_dbfs {
        add_noise(&mut iq, level, u64::from(req.seed));
    }
    iq
}

/// The band in dBFS, to 0.1 dB.
fn picture(iq: &[C32]) -> Vec<f64> {
    let mut analyser = SpectrumAnalyzer::new(SETTINGS.size, BINS).expect("the sizes are constants");
    analyser.process(iq);
    let spectrum = analyser.take().expect("half of the fewest samples is 32 blocks");
    spectrum.db().iter().map(|&v| level(f64::from(v))).collect()
}

fn level(db: f64) -> f64 {
    round(db, DB_PER, FLOOR_DB)
}

fn db(ratio: f64) -> f64 {
    level(20.0 * (ratio + 1e-20).log10())
}

/// The image beside its station once `c` has been applied to a radio of mismatch `w`: both the
/// station's factor a (1 - c w*) and the image's a* (w - c) share |a|.
fn image(w: C32, c: C32) -> f64 {
    let (w, c) = ((f64::from(w.re), f64::from(w.im)), (f64::from(c.re), f64::from(c.im)));
    let left = (w.0 - c.0).hypot(w.1 - c.1);
    let kept = (1.0 - c.0 * w.0 - c.1 * w.1).hypot(c.0 * w.1 - c.1 * w.0);
    left / kept
}

/// Make the band, spoil it as the radio would, and correct it.
pub fn correct(req: &IqCorrectionRequest) -> Result<IqCorrectionResult, ContractError> {
    validate(req)?;
    let mut iq = band(req);
    unbalance(&mut iq, req.gain_db, req.phase_deg, req.dc_i, req.dc_q);
    let half = iq.len() / 2;
    let before_db = picture(&iq[half..]);
    let rules = IqRules { contrast_db: req.contrast_db as f32, coherence: req.coherence as f32, ..IqRules::default() };
    let mut balance = IqBalance::new(SETTINGS, rules).expect("the settings are constants");
    if let Some(g) = &req.given {
        balance.set(Correction { dc: C32::new(g.dc_i as f32, g.dc_q as f32), ..Correction::of(g.gain_db, g.phase_deg) });
    }
    balance.process(&mut iq);
    let (now, fit) = (balance.correction(), balance.fit());
    let radio = Correction::of(req.gain_db, req.phase_deg).mirror;
    let constant = |v: f32| round(f64::from(v), DC_PER, 1.0);
    let bin_hz = req.rate_hz / BINS as f64;
    Ok(IqCorrectionResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        frames: balance.seen().frames,
        correction: InUse {
            gain_db: round(now.gain_db(), GAIN_PER, 100.0),
            phase_deg: round(now.phase_deg(), PHASE_PER, 180.0),
            dc_i: constant(now.dc.re),
            dc_q: constant(now.dc.im),
        },
        pairs: fit.map_or(0, |f| f.pairs),
        spread_db: fit.map(|f| level(f64::from(f.spread_db))),
        image_before_db: db(image(radio, C32::default())),
        image_after_db: db(image(radio, now.mirror)),
        dc_before_dbfs: db(req.dc_i.hypot(req.dc_q)),
        dc_after_dbfs: db((req.dc_i - f64::from(now.dc.re)).hypot(req.dc_q - f64::from(now.dc.im))),
        first_hz: (bin_hz - req.rate_hz) / 2.0,
        bin_hz,
        before_db,
        after_db: picture(&iq[half..]),
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<IqCorrectionResult, ContractError> {
    correct(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-iq-correction/reference.json");

    fn req() -> IqCorrectionRequest {
        serde_json::from_str(REFERENCE).unwrap()
    }

    fn run(change: impl FnOnce(&mut IqCorrectionRequest)) -> IqCorrectionResult {
        let mut r = req();
        change(&mut r);
        correct(&r).unwrap()
    }

    fn refused(change: impl FnOnce(&mut IqCorrectionRequest)) -> (ErrorCode, Reason, String) {
        let mut r = req();
        change(&mut r);
        let e = correct(&r).unwrap_err();
        (e.code, e.reason, e.field.unwrap_or_default())
    }

    #[test]
    fn the_reference_radios_faults_are_found_and_go() {
        let (q, r) = (req(), run(|_| ()));
        let c = &r.correction;
        assert!((c.gain_db - q.gain_db).abs() < 0.02 && (c.phase_deg - q.phase_deg).abs() < 0.1, "{c:?}");
        assert!((c.dc_i - q.dc_i).abs() < 1e-3 && (c.dc_q - q.dc_q).abs() < 1e-3, "{c:?}");
        assert!(r.image_after_db < r.image_before_db - 25.0, "{} {}", r.image_before_db, r.image_after_db);
        assert!(r.dc_after_dbfs < r.dc_before_dbfs - 20.0, "{} {}", r.dc_before_dbfs, r.dc_after_dbfs);
        assert_eq!((r.before_db.len(), r.after_db.len(), r.bin_hz), (BINS, BINS, q.rate_hz / 128.0));
        // the pictures say so too: the strong station's mirror drops, the weak real one stays
        let at = |v: &[f64], hz: f64| v[((hz - r.first_hz) / r.bin_hz).round() as usize];
        let (strong, weak) = (q.stations[0].offset_hz, q.stations[1].offset_hz);
        assert!(at(&r.after_db, -strong) < at(&r.before_db, -strong) - 15.0);
        for hz in [strong, weak] {
            assert!((at(&r.after_db, hz) - at(&r.before_db, hz)).abs() <= 0.5, "{hz}");
        }
    }

    #[test]
    fn a_correction_given_is_used_and_the_estimate_still_told() {
        let given = |gain_db, phase_deg| Some(Given { gain_db, phase_deg, dc_i: 0.0, dc_q: 0.0 });
        let right = run(|r| r.given = given(r.gain_db, r.phase_deg));
        assert_eq!((right.image_after_db, right.dc_after_dbfs), (-120.0, right.dc_before_dbfs));
        assert!(right.pairs > 0);
        // the wrong way round it doubles the fault
        let wrong = run(|r| r.given = given(-r.gain_db, -r.phase_deg));
        assert!((wrong.image_after_db - wrong.image_before_db - 6.0).abs() < 0.2, "{}", wrong.image_after_db);
    }

    #[test]
    fn with_no_station_or_rules_too_strict_nothing_is_corrected() {
        for r in [run(|r| r.stations.clear()), run(|r| r.contrast_db = 60.0)] {
            assert_eq!((r.pairs, r.spread_db, r.correction.gain_db), (0, None, 0.0));
            assert_eq!(r.image_after_db, r.image_before_db);
        }
    }

    #[test]
    fn a_sound_radio_is_left_as_it_is() {
        let r = run(|r| (r.gain_db, r.phase_deg, r.dc_i, r.dc_q) = (0.0, 0.0, 0.0, 0.0));
        assert_eq!((r.image_before_db, r.dc_before_dbfs), (-120.0, -120.0));
        assert!(r.image_after_db < -60.0, "{}", r.image_after_db);
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        use ErrorCode::{InvalidInput, LimitExceeded};
        let is = |got: (ErrorCode, Reason, String), field: &str| assert_eq!(got, (InvalidInput, Reason::InvalidParameter, field.to_owned()));
        is(refused(|r| r.rate_hz = 47_999.0), "rate_hz");
        is(refused(|r| r.rate_hz = f64::NAN), "rate_hz");
        is(refused(|r| r.noise_dbfs = Some(0.1)), "noise_dbfs");
        is(refused(|r| r.gain_db = 6.1), "gain_db");
        is(refused(|r| r.phase_deg = -46.0), "phase_deg");
        is(refused(|r| r.dc_i = 0.6), "dc_i");
        is(refused(|r| r.dc_q = -0.6), "dc_q");
        is(refused(|r| r.contrast_db = 2.0), "contrast_db");
        is(refused(|r| r.coherence = 1.1), "coherence");
        is(refused(|r| r.given = Some(Given { gain_db: 0.0, phase_deg: 0.0, dc_i: 0.0, dc_q: 1.0 })), "given.dc_q");
        is(refused(|r| r.stations[1].offset_hz = r.rate_hz), "stations[1].offset_hz");
        is(refused(|r| r.stations[0].level_dbfs = 1.0), "stations[0].level_dbfs");
        is(refused(|r| r.stations[0].deviation_hz = -1.0), "stations[0].deviation_hz");
        is(refused(|r| r.seed = 0), "seed");
        is(refused(|r| r.samples = SAMPLES.0 - 1), "samples");
        assert_eq!(refused(|r| r.samples = SAMPLES.1 + 1), (LimitExceeded, Reason::TooManySamples, "samples".into()));
        assert_eq!(
            refused(|r| r.stations = vec![r.stations[0].clone(); MAX_STATIONS + 1]),
            (LimitExceeded, Reason::TooManyStations, "stations".into())
        );
        assert_eq!(refused(|r| r.contract_version = 2).0, ErrorCode::UnsupportedVersion);
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"rate_hz":1000000}"#, Reason::MalformedRequest),
            (r#"{"rate_hz":1000000,"stations":[],"iq":[]}"#, Reason::MalformedRequest),
            (r#"{"contract_version":2,"iq":[]}"#, Reason::UnsupportedVersion),
        ] {
            assert_eq!(handle(text).unwrap_err().reason, reason, "{text}");
        }
        for r in Reason::ALL {
            assert_eq!(ContractError::new(r, None, "").code, r.code());
        }
    }

    #[test]
    fn the_largest_request_runs() {
        let r = run(|r| (r.samples, r.stations) = (SAMPLES.1, vec![r.stations[0].clone(); MAX_STATIONS]));
        assert_eq!(r.frames, SETTINGS.memory);
    }

    #[test]
    fn the_reference_outputs_are_the_committed_ones() {
        let value = |text: &str| serde_json::from_str::<serde_json::Value>(text).unwrap();
        let committed = include_str!("../../../fixtures/dsp-iq-correction/reference.result.json");
        let ours = respond(REFERENCE);
        assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-iq-correction/reference.result.json differs; ours:\n{ours}");
    }

    #[test]
    #[ignore = "writes the fixture; run with --ignored after changing the correction (just dsp-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-iq-correction");
        std::fs::write(format!("{dir}/reference.result.json"), respond(REFERENCE) + "\n").unwrap();
    }
}
