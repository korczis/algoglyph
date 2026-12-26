//! `algoglyph.dsp.spectrum`, contract version 1: the averaged power spectrum of a piece of IQ, its
//! noise floor and its peaks, as JSON. The computation is [`SpectrumAnalyzer`], the one a radio's
//! waterfall streams through; this module holds the request's shape, its limits and its refusals,
//! and makes the signal when a request describes one (tones and noise) instead of carrying it.
use serde::{Deserialize, Serialize};

use super::round;
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};
use crate::contract::{self, Refusal};
use crate::dsp::floor::{stretch, FloorRules, LocalFloor};
use crate::dsp::spectrum::{PeakRules, SpectrumAnalyzer, MAX_SAMPLE};
use crate::dsp::synth::add_noise;
use crate::dsp::C32;

/// The capability this module implements.
pub const CAPABILITY_ID: &str = "algoglyph.dsp.spectrum";
/// The version of the input and output shapes and of the rules below.
pub const CONTRACT_VERSION: u32 = 1;
/// The sample rates and the centre frequencies a request may give, in Hz, both ends included.
pub const RATE_HZ: (f64, f64) = (1.0, 1e9);
pub const CENTER_HZ: (f64, f64) = (0.0, 1e12);
/// The samples a block may have and the bins an answer may have: powers of two, ends included.
pub const FFT_SIZE: (u32, u32) = (64, 16_384);
pub const BINS: (u32, u32) = (16, 4096);
/// The most samples of a described signal: blocks times fft_size.
pub const MAX_SAMPLES: u64 = 262_144;
/// The most tones of a described signal, and the levels of a tone and of the noise.
pub const MAX_TONES: usize = 16;
pub const LEVEL_DBFS: (f64, f64) = (-140.0, 0.0);
/// The most peaks, the widest separation in bins, and the margins above the floor, in dB.
pub const MAX_PEAKS: u32 = 64;
pub const MAX_SEPARATION: u32 = 4096;
pub const MARGIN_DB: (f64, f64) = (0.0, 200.0);
/// The steps results are rounded to: levels to 0.01 dB, a frequency between bins to a thousandth
/// of the transform's bin.
pub const DB_PER: f64 = 100.0;
pub const BIN_PER: f64 = 1000.0;
pub const LIMIT_DB: f64 = 700.0;

/// The rules of version 1 in words, for the capability's descriptor.
pub const RULES: [(&str, &str); 8] = [
    ("signal", "either iq, the samples themselves, or a described one: tones (level_dbfs 0 is an amplitude of 1, phase 0 at the first sample) plus, with noise_dbfs, complex Gaussian noise of that total power from the seeded xorshift generator `seed` (Box-Muller), `blocks` blocks long"),
    ("blocks", "the samples are cut into blocks of fft_size that do not overlap; samples after the last whole block are not used and are counted in unused_samples"),
    ("window", "the symmetric 4-term Blackman-Harris window (0.35875, 0.48829, 0.14128, 0.01168) divided by its sum, so a full-scale complex tone on a bin reads 0 dBFS"),
    ("average", "10 log10(P + 1e-20), P the mean over the blocks of |X|² of each bin, 0 Hz in the middle: silence reads -200 dBFS"),
    ("bins", "an fft_size above bins is reduced to them by the maximum of each group; one at or below bins is given as it is, fft_size bins"),
    ("floor", "floor_db is the median of the bins given, and peaks stand above it; with local_floor they stand above local_floor_db instead: at each of `points` places, the `rank` of the transform's bins within `reach` of the band, raised by the distance of that rank from the mean of noise averaged over as many blocks (gamma distributed), drawn straight between the places in dB; with given_floor_db they stand above the caller's own curve"),
    ("peaks", "bins no lower than their neighbours and at least margin_db above the floor, strongest first (of equal ones the lowest frequency), each at least min_separation bins from every stronger one kept; the middle bin (0 Hz) and its two neighbours are skipped"),
    ("precision", "hz is the middle of the bin; refined_hz is the top of the parabola through the strongest transform bin of the group and its two neighbours in dB, to 1/1000 of fft_bin_hz, null at the band's edge; levels to 0.01 dB. The transform is 32-bit; the platform's sine and logarithm may differ in the last bit between machines, the rounded values do not"),
];

fn default_version() -> u32 {
    CONTRACT_VERSION
}

fn default_fft_size() -> u32 {
    1024
}

fn default_bins() -> u32 {
    256
}

fn default_seed() -> u32 {
    1
}

fn default_max_peaks() -> u32 {
    PeakRules::default().count as u32
}

fn default_min_separation() -> u32 {
    PeakRules::default().min_separation as u32
}

fn default_margin_db() -> f64 {
    f64::from(PeakRules::default().margin_db)
}

/// One tone of a described signal.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Tone {
    /// Its frequency from the centre, in Hz: at most half the sample rate either way.
    pub offset_hz: f64,
    /// Its level, in dBFS, from -140 to 0.
    pub level_dbfs: f64,
}

/// How the noise floor is measured along the band; what is absent takes the usual value.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields, default)]
pub struct LocalFloorRequest {
    /// The places it is measured at, 2 to fft_size; 33 when absent.
    pub points: u32,
    /// The part of the band each looks at, above 0 and at most 1, at least 16 transform bins; 0.25
    /// when absent. A signal wider than about half of it is taken for noise.
    pub reach: f64,
    /// The rank taken of the levels there, 0.1 to 0.5 (the median); 0.2 when absent.
    pub rank: f64,
}

impl Default for LocalFloorRequest {
    fn default() -> Self {
        let r = FloorRules::default();
        Self { points: r.points as u32, reach: r.reach, rank: r.rank }
    }
}

impl LocalFloorRequest {
    fn measure(self, fft_size: u32) -> Option<LocalFloor> {
        LocalFloor::new(fft_size as usize, FloorRules { points: self.points as usize, reach: self.reach, rank: self.rank })
    }
}

/// The input of `algoglyph.dsp.spectrum`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpectrumRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// The sample rate, in Hz, from 1 to 1e9.
    pub rate_hz: f64,
    /// The frequency the radio is tuned to, the middle of the band, in Hz; 0 when absent.
    #[serde(default)]
    pub center_hz: f64,
    /// The samples in a block, a power of two from 64 to 16384; 1024 when absent.
    #[serde(default = "default_fft_size")]
    pub fft_size: u32,
    /// The bins of the answer, a power of two from 16 to 4096; 256 when absent.
    #[serde(default = "default_bins")]
    pub bins: u32,
    /// The samples, I then Q of each, full scale 1: at least fft_size of them. Without it the
    /// signal is described by `tones` and `noise_dbfs`.
    #[serde(default)]
    pub iq: Option<Vec<f64>>,
    /// The tones of a described signal, at most 16.
    #[serde(default)]
    pub tones: Vec<Tone>,
    /// The total power of a described signal's noise, in dBFS, from -140 to 0; none when absent.
    #[serde(default)]
    pub noise_dbfs: Option<f64>,
    /// The noise generator's seed, 1 to 4294967295; 1 when absent.
    #[serde(default = "default_seed")]
    pub seed: u32,
    /// The blocks of a described signal; 8 when absent. Not with `iq`, whose length says it.
    #[serde(default)]
    pub blocks: Option<u32>,
    /// The most peaks to name, up to 64; 5 when absent.
    #[serde(default = "default_max_peaks")]
    pub max_peaks: u32,
    /// How many bins apart two peaks must be, up to 4096; 8 when absent.
    #[serde(default = "default_min_separation")]
    pub min_separation: u32,
    /// How far above the floor a peak must stand, in dB, from 0 to 200; 6 when absent.
    #[serde(default = "default_margin_db")]
    pub margin_db: f64,
    /// Measure the floor along the band and hold the peaks against that curve; `{}` for the usual
    /// rules. One median for the whole band when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub local_floor: Option<LocalFloorRequest>,
    /// A floor of the caller's own, in dBFS: 1 to 4096 levels evenly spaced from one end of the
    /// band to the other, drawn straight between; the peaks are held against it. Not with
    /// `local_floor`: a caller changes that one by sending back the curve it was answered.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub given_floor_db: Option<Vec<f64>>,
}

/// A peak of the spectrum.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SpectrumPeak {
    /// Its bin of `db`.
    pub bin: u32,
    /// The middle of that bin, in Hz.
    pub hz: f64,
    /// Its level, in dBFS.
    pub db: f64,
    /// Its frequency between the transform's bins, in Hz; null at the band's edge.
    #[cfg_attr(feature = "schema", schemars(required))]
    pub refined_hz: Option<f64>,
}

/// The output of `algoglyph.dsp.spectrum`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SpectrumResult {
    pub capability: String,
    pub contract_version: u32,
    /// The blocks averaged.
    pub averages: u32,
    /// The samples after the last whole block, not used.
    pub unused_samples: u32,
    /// The distance between two bins of the transform, rate_hz / fft_size, in Hz.
    pub fft_bin_hz: f64,
    /// The distance between two bins of `db`, in Hz.
    pub bin_hz: f64,
    /// The middle of the first bin of `db`, in Hz.
    pub first_hz: f64,
    /// The noise floor, the median of `db`, in dBFS.
    pub floor_db: f64,
    /// The peaks, strongest first.
    pub peaks: Vec<SpectrumPeak>,
    /// The level at each bin, in dBFS, lowest frequency first.
    pub db: Vec<f64>,
    /// With `local_floor` or `given_floor_db`, the floor at each bin, in dBFS.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub local_floor_db: Option<Vec<f64>>,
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
    /// `fft_size` or `bins` is not a power of two within its range.
    InvalidSize,
    /// No signal, two signals (`iq` beside a described one), or an `iq` of an odd length.
    InvalidSignal,
    /// `iq` holds less than one block.
    TooFewSamples,
    /// A described signal longer than `MAX_SAMPLES`, or of more than `MAX_TONES` tones.
    TooManySamples,
    TooManyTones,
    /// `contract_version` is not one this build implements.
    UnsupportedVersion,
}

impl Reason {
    /// Every reason, in declaration order (the capability's descriptor lists them).
    pub const ALL: [Reason; 9] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::InvalidParameter,
        Reason::InvalidSize,
        Reason::InvalidSignal,
        Reason::TooFewSamples,
        Reason::TooManySamples,
        Reason::TooManyTones,
        Reason::UnsupportedVersion,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManySamples | Reason::TooManyTones => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion => ErrorCode::UnsupportedVersion,
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

/// The blocks of a described signal whose request does not say.
const DEFAULT_BLOCKS: u32 = 8;

/// Check a request against the contract and the limits: every client passes here.
pub fn validate(req: &SpectrumRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    if req.contract_version != CONTRACT_VERSION {
        return Err(ContractError::unsupported(req.contract_version, CONTRACT_VERSION));
    }
    let ranges = [
        ("rate_hz", req.rate_hz, RATE_HZ, "Hz"),
        ("center_hz", req.center_hz, CENTER_HZ, "Hz"),
        ("noise_dbfs", req.noise_dbfs.unwrap_or(LEVEL_DBFS.0), LEVEL_DBFS, "dBFS"),
        ("margin_db", req.margin_db, MARGIN_DB, "dB"),
    ];
    for (name, v, (lo, hi), unit) in ranges {
        if !(lo..=hi).contains(&v) {
            return refuse(Reason::InvalidParameter, name, format!("{v:?} {unit} is not from {lo} to {hi} {unit}"));
        }
    }
    for (name, v, (lo, hi)) in [("fft_size", req.fft_size, FFT_SIZE), ("bins", req.bins, BINS)] {
        if !v.is_power_of_two() || !(lo..=hi).contains(&v) {
            return refuse(Reason::InvalidSize, name, format!("{v} is not a power of two from {lo} to {hi}"));
        }
    }
    if req.seed == 0 {
        return refuse(Reason::InvalidParameter, "seed", "the seed is at least 1".into());
    }
    for (name, v, most) in [("max_peaks", req.max_peaks, MAX_PEAKS), ("min_separation", req.min_separation, MAX_SEPARATION)] {
        if v > most {
            return refuse(Reason::InvalidParameter, name, format!("{v}; at most {most}"));
        }
    }
    if req.local_floor.is_some_and(|f| f.measure(req.fft_size).is_none()) {
        return refuse(Reason::InvalidParameter, "local_floor", "points are 2 to fft_size, reach is above 0, at most 1 and at least 16 bins of the transform, rank is 0.1 to 0.5".into());
    }
    if let Some(given) = &req.given_floor_db {
        let ok = req.local_floor.is_none() && (1..=BINS.1 as usize).contains(&given.len()) && given.iter().all(|v| v.abs() <= LIMIT_DB);
        if !ok {
            return refuse(Reason::InvalidParameter, "given_floor_db", format!("1 to {} levels within {LIMIT_DB} dB of 0, and no local_floor beside them", BINS.1));
        }
    }
    match &req.iq {
        Some(iq) => validate_iq(req, iq),
        None => validate_described(req),
    }
}

fn validate_iq(req: &SpectrumRequest, iq: &[f64]) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    for (name, given) in [("tones", !req.tones.is_empty()), ("noise_dbfs", req.noise_dbfs.is_some()), ("blocks", req.blocks.is_some())] {
        if given {
            return refuse(Reason::InvalidSignal, name, format!("iq is the signal: {name} describes another"));
        }
    }
    if iq.len() % 2 != 0 {
        return refuse(Reason::InvalidSignal, "iq", format!("{} numbers are not pairs of I and Q", iq.len()));
    }
    if iq.len() / 2 < req.fft_size as usize {
        return refuse(Reason::TooFewSamples, "iq", format!("{} samples; a block takes {}", iq.len() / 2, req.fft_size));
    }
    match iq.iter().position(|v| v.is_nan() || v.abs() > f64::from(MAX_SAMPLE)) {
        Some(k) => refuse(Reason::InvalidParameter, &format!("iq[{k}]"), format!("{:?} is not a sample", iq[k])),
        None => Ok(()),
    }
}

fn validate_described(req: &SpectrumRequest) -> Result<(), ContractError> {
    let refuse = |reason, field: &str, message: String| Err(ContractError::new(reason, Some(field), message));
    if req.tones.is_empty() && req.noise_dbfs.is_none() {
        return refuse(Reason::InvalidSignal, "iq", "no signal: give iq, or describe one with tones or noise_dbfs".into());
    }
    if req.tones.len() > MAX_TONES {
        return refuse(Reason::TooManyTones, "tones", format!("{} tones; at most {MAX_TONES}", req.tones.len()));
    }
    for (k, t) in req.tones.iter().enumerate() {
        let half = req.rate_hz / 2.0;
        if !(-half..=half).contains(&t.offset_hz) {
            let message = format!("{:?} Hz lies outside the band, {half:?} Hz either way", t.offset_hz);
            return refuse(Reason::InvalidParameter, &format!("tones[{k}].offset_hz"), message);
        }
        if !(LEVEL_DBFS.0..=LEVEL_DBFS.1).contains(&t.level_dbfs) {
            let message = format!("{:?} dBFS is not from {} to {} dBFS", t.level_dbfs, LEVEL_DBFS.0, LEVEL_DBFS.1);
            return refuse(Reason::InvalidParameter, &format!("tones[{k}].level_dbfs"), message);
        }
    }
    let blocks = req.blocks.unwrap_or(DEFAULT_BLOCKS);
    if blocks == 0 {
        return refuse(Reason::InvalidParameter, "blocks", "at least 1 block".into());
    }
    let samples = u64::from(blocks) * u64::from(req.fft_size);
    if samples > MAX_SAMPLES {
        return refuse(Reason::TooManySamples, "blocks", format!("{samples} samples; at most {MAX_SAMPLES}"));
    }
    Ok(())
}

/// The signal a request carries or describes.
fn signal(req: &SpectrumRequest) -> Vec<C32> {
    if let Some(iq) = &req.iq {
        return iq.chunks_exact(2).map(|v| C32::new(v[0] as f32, v[1] as f32)).collect();
    }
    let n = req.blocks.unwrap_or(DEFAULT_BLOCKS) as usize * req.fft_size as usize;
    let tones: Vec<(f64, f64)> = req.tones.iter().map(|t| (t.offset_hz / req.rate_hz, 10f64.powf(t.level_dbfs / 20.0))).collect();
    let mut iq: Vec<C32> = (0..n)
        .map(|i| {
            let (re, im) = tones.iter().fold((0.0, 0.0), |(re, im), &(f, amp)| {
                let (s, c) = (core::f64::consts::TAU * (f * i as f64).fract()).sin_cos();
                (re + amp * c, im + amp * s)
            });
            C32::new(re as f32, im as f32)
        })
        .collect();
    if let Some(level) = req.noise_dbfs {
        add_noise(&mut iq, level, u64::from(req.seed));
    }
    iq
}

/// Analyse one signal.
pub fn analyse(req: &SpectrumRequest) -> Result<SpectrumResult, ContractError> {
    validate(req)?;
    let (rate, size) = (req.rate_hz, f64::from(req.fft_size));
    let iq = signal(req);
    let mut analyser = SpectrumAnalyzer::new(req.fft_size as usize, req.bins as usize).expect("the sizes are validated");
    analyser.process(&iq);
    let spectrum = analyser.take().expect("a validated signal holds a block of numbers");
    let db = |v: f32| round(f64::from(v), DB_PER, LIMIT_DB);
    let rules = PeakRules { count: req.max_peaks as usize, min_separation: req.min_separation as usize, margin_db: req.margin_db as f32 };
    if let Some(mut floor) = req.local_floor.and_then(|f| f.measure(req.fft_size)) {
        spectrum.refloor(&mut floor);
    }
    if let Some(given) = &req.given_floor_db {
        stretch(&given.iter().map(|&v| v as f32).collect::<Vec<_>>(), spectrum.floor_mut());
    }
    let mut peaks = Vec::new();
    spectrum.peaks(rules, |p| {
        peaks.push(SpectrumPeak {
            bin: p.bin as u32,
            hz: req.center_hz + rate * p.centre,
            db: db(p.db),
            refined_hz: p.refined.map(|f| req.center_hz + rate * (round(f * size, BIN_PER, size) / size)),
        });
    });
    let bin_hz = rate / spectrum.db().len() as f64;
    Ok(SpectrumResult {
        capability: CAPABILITY_ID.to_owned(),
        contract_version: CONTRACT_VERSION,
        averages: spectrum.averages(),
        unused_samples: (iq.len() % req.fft_size as usize) as u32,
        fft_bin_hz: rate / size,
        bin_hz,
        first_hz: req.center_hz - rate / 2.0 + bin_hz / 2.0,
        floor_db: db(spectrum.floor_db()),
        peaks,
        db: spectrum.db().iter().map(|&v| db(v)).collect(),
        local_floor_db: (req.local_floor.is_some() || req.given_floor_db.is_some()).then(|| spectrum.floor().iter().map(|&v| db(v)).collect()),
    })
}

/// The one textual entry point: cap the size, parse, validate and run.
pub fn handle(input: &str) -> Result<SpectrumResult, ContractError> {
    analyse(&contract::parse(input, CONTRACT_VERSION)?)
}

/// [`handle`] in the envelope every in-process client reads.
pub fn respond(input: &str) -> String {
    contract::envelope(handle(input))
}

#[cfg(test)]
mod tests {
    use super::*;

    const REFERENCE: &str = include_str!("../../../fixtures/dsp-spectrum/reference.json");

    /// A quarter of the way up a 64 kHz band, at -6 dBFS.
    fn req() -> SpectrumRequest {
        serde_json::from_str(r#"{"rate_hz":64000,"fft_size":64,"bins":64,"tones":[{"offset_hz":16000,"level_dbfs":-6}]}"#).unwrap()
    }

    fn with_iq(iq: Vec<f64>) -> SpectrumRequest {
        SpectrumRequest { iq: Some(iq), tones: vec![], ..req() }
    }

    fn refused(change: impl FnOnce(&mut SpectrumRequest)) -> (ErrorCode, Reason, String) {
        let mut r = req();
        change(&mut r);
        let e = analyse(&r).unwrap_err();
        (e.code, e.reason, e.field.unwrap_or_default())
    }

    #[test]
    fn a_described_tone_is_found_where_it_was_put() {
        let r = analyse(&req()).unwrap();
        assert_eq!((r.averages, r.unused_samples, r.db.len()), (DEFAULT_BLOCKS, 0, 64));
        assert_eq!((r.fft_bin_hz, r.bin_hz, r.first_hz), (1000.0, 1000.0, -31_500.0));
        let p = &r.peaks[0];
        assert_eq!((p.bin, p.hz, p.db, p.refined_hz), (48, 16_500.0, -6.0, Some(16_000.0)));
        let named = |change: fn(&mut SpectrumRequest)| {
            let mut r = req();
            change(&mut r);
            analyse(&r).unwrap().peaks
        };
        assert!(named(|r| r.max_peaks = 0).is_empty());
        assert!(named(|r| r.margin_db = 200.0).is_empty());
        assert_eq!(named(|r| r.center_hz = 1e6)[0].refined_hz, Some(1_016_000.0));
    }

    /// Asked for, the floor is measured along the band; not asked for, the answer has no trace of it.
    #[test]
    fn a_local_floor_is_answered_only_when_asked_for() {
        let text = r#"{"rate_hz":1024000,"fft_size":1024,"bins":1024,"noise_dbfs":-50,"max_peaks":64,"margin_db":15,
            "tones":[{"offset_hz":300000,"level_dbfs":-55}]}"#;
        let mut r: SpectrumRequest = serde_json::from_str(text).unwrap();
        let plain = analyse(&r).unwrap();
        assert_eq!(plain.local_floor_db, None);
        assert!(!serde_json::to_string(&plain).unwrap().contains("local_floor"));
        r.local_floor = serde_json::from_str("{}").unwrap();
        assert_eq!(r.local_floor, Some(LocalFloorRequest::default()));
        let local = analyse(&r).unwrap();
        let curve = local.local_floor_db.as_ref().unwrap();
        // -50 dBFS over 1024 bins, and the window's noise bandwidth of 2.0 bins
        assert!(curve.iter().all(|v| (v + 77.1).abs() < 1.5), "{curve:?}");
        assert!(local.peaks.iter().any(|p| (p.hz - 300_000.0).abs() < 1000.0));
        assert_eq!((local.floor_db, &local.db), (plain.floor_db, &plain.db), "the rest is as before");
        // sent back as it came, the curve gives the same answer; raised, it hides everything
        let mut again = SpectrumRequest { local_floor: None, given_floor_db: Some(vec![-77.0, -77.0]), ..r };
        assert_eq!(analyse(&again).unwrap().local_floor_db, Some(vec![-77.0; 1024]));
        again.given_floor_db = Some(vec![0.0]);
        assert!(analyse(&again).unwrap().peaks.is_empty());
    }

    #[test]
    fn given_samples_read_as_the_signal_they_are() {
        let iq = signal(&req());
        let mut flat: Vec<f64> = iq.iter().flat_map(|v| [f64::from(v.re), f64::from(v.im)]).collect();
        flat.extend([0.5; 20]);
        let ours = analyse(&with_iq(flat)).unwrap();
        assert_eq!(ours.unused_samples, 10);
        assert_eq!(SpectrumResult { unused_samples: 0, ..ours }, analyse(&req()).unwrap());
    }

    #[test]
    fn the_reference_names_its_two_stations_and_not_the_one_at_the_centre() {
        let r = handle(REFERENCE).unwrap();
        let near = |k: usize, hz: f64, db: f64| {
            let p = &r.peaks[k];
            // within 0.03 of a transform bin (59 Hz), and the window's scalloping (0.83 dB)
            assert!((p.refined_hz.unwrap() - hz).abs() < 60.0, "{p:?}");
            assert!((p.hz - hz).abs() <= r.bin_hz / 2.0, "{p:?}");
            assert!((db - 0.85..db + 0.1).contains(&p.db), "{p:?}");
        };
        assert_eq!(r.peaks.len(), 2, "{:?}", r.peaks);
        near(0, 101_300_000.0, -20.0);
        near(1, 97_899_500.0, -35.0);
        assert!(r.db[64] > -31.0, "the carrier at the centre is in the spectrum");
    }

    #[test]
    fn the_limits_are_accepted_and_one_past_them_refused() {
        let largest = SpectrumRequest { fft_size: FFT_SIZE.1, bins: BINS.1, blocks: Some(16), ..req() };
        assert_eq!(analyse(&largest).unwrap().db.len(), 4096);
        let e = analyse(&SpectrumRequest { blocks: Some(17), ..largest }).unwrap_err();
        assert_eq!((e.code, e.reason), (ErrorCode::LimitExceeded, Reason::TooManySamples));
        let tones = vec![req().tones[0].clone(); MAX_TONES + 1];
        let e = analyse(&SpectrumRequest { tones, ..req() }).unwrap_err();
        assert_eq!((e.code, e.reason), (ErrorCode::LimitExceeded, Reason::TooManyTones));
        assert_eq!(handle(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, Reason::RequestTooLarge);
        let silence = analyse(&with_iq(vec![0.0; 128])).unwrap();
        assert_eq!((silence.floor_db, silence.peaks.len()), (-200.0, 0));
        assert!(analyse(&with_iq(vec![f64::from(MAX_SAMPLE); 128])).unwrap().db.iter().all(|v| v.is_finite()));
    }

    #[test]
    fn every_invalid_request_is_refused_with_its_reason_and_field() {
        use ErrorCode::InvalidInput;
        let is = |got: (ErrorCode, Reason, String), reason, field: &str| assert_eq!(got, (InvalidInput, reason, field.to_owned()));
        is(refused(|r| r.rate_hz = 0.5), Reason::InvalidParameter, "rate_hz");
        is(refused(|r| r.rate_hz = f64::NAN), Reason::InvalidParameter, "rate_hz");
        is(refused(|r| r.center_hz = -1.0), Reason::InvalidParameter, "center_hz");
        is(refused(|r| r.noise_dbfs = Some(1.0)), Reason::InvalidParameter, "noise_dbfs");
        is(refused(|r| r.margin_db = -1.0), Reason::InvalidParameter, "margin_db");
        for (points, reach, rank) in [(1, 0.5, 0.2), (65, 0.5, 0.2), (33, 0.1, 0.2), (33, 0.5, 0.7)] {
            is(refused(|r| r.local_floor = Some(LocalFloorRequest { points, reach, rank })), Reason::InvalidParameter, "local_floor");
        }
        for given in [vec![], vec![0.0; 4097], vec![f64::NAN], vec![-701.0]] {
            is(refused(|r| r.given_floor_db = Some(given)), Reason::InvalidParameter, "given_floor_db");
        }
        let both = |r: &mut SpectrumRequest| (r.local_floor, r.given_floor_db) = (Some(LocalFloorRequest { reach: 1.0, ..Default::default() }), Some(vec![0.0]));
        is(refused(both), Reason::InvalidParameter, "given_floor_db");
        is(refused(|r| r.fft_size = 1000), Reason::InvalidSize, "fft_size");
        is(refused(|r| r.fft_size = 32_768), Reason::InvalidSize, "fft_size");
        is(refused(|r| r.bins = 8), Reason::InvalidSize, "bins");
        is(refused(|r| r.seed = 0), Reason::InvalidParameter, "seed");
        is(refused(|r| r.max_peaks = MAX_PEAKS + 1), Reason::InvalidParameter, "max_peaks");
        is(refused(|r| r.min_separation = MAX_SEPARATION + 1), Reason::InvalidParameter, "min_separation");
        is(refused(|r| r.blocks = Some(0)), Reason::InvalidParameter, "blocks");
        is(refused(|r| r.tones[0].offset_hz = 32_001.0), Reason::InvalidParameter, "tones[0].offset_hz");
        is(refused(|r| r.tones[0].level_dbfs = 0.1), Reason::InvalidParameter, "tones[0].level_dbfs");
        is(refused(|r| r.tones.clear()), Reason::InvalidSignal, "iq");
        is(refused(|r| r.iq = Some(vec![0.0; 128])), Reason::InvalidSignal, "tones");
        is(refused(|r| *r = SpectrumRequest { noise_dbfs: Some(-9.0), ..with_iq(vec![0.0; 128]) }), Reason::InvalidSignal, "noise_dbfs");
        is(refused(|r| *r = SpectrumRequest { blocks: Some(1), ..with_iq(vec![0.0; 128]) }), Reason::InvalidSignal, "blocks");
        is(refused(|r| *r = with_iq(vec![0.0; 129])), Reason::InvalidSignal, "iq");
        is(refused(|r| *r = with_iq(vec![0.0; 126])), Reason::TooFewSamples, "iq");
        is(refused(|r| *r = with_iq([vec![0.0; 127], vec![1e31]].concat())), Reason::InvalidParameter, "iq[127]");
        assert_eq!(refused(|r| r.contract_version = 2).0, ErrorCode::UnsupportedVersion);
        for (text, reason) in [
            ("nope", Reason::MalformedRequest),
            (r#"{"tones":[]}"#, Reason::MalformedRequest),
            (r#"{"rate_hz":48000,"window":"hann"}"#, Reason::MalformedRequest),
            (r#"{"rate_hz":48000,"tones":[{"offset_hz":1}]}"#, Reason::MalformedRequest),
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
        let value = |text: &str| serde_json::from_str::<serde_json::Value>(text).unwrap();
        let committed = include_str!("../../../fixtures/dsp-spectrum/reference.result.json");
        let ours = respond(REFERENCE);
        assert!(serde_json::from_str(committed).ok() == Some(value(&ours)), "fixtures/dsp-spectrum/reference.result.json differs; ours:\n{ours}");
    }

    #[test]
    #[ignore = "writes the fixture; run with --ignored after changing the analyser (just dsp-fixtures)"]
    fn write_fixtures() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/dsp-spectrum");
        std::fs::write(format!("{dir}/reference.result.json"), respond(REFERENCE) + "\n").unwrap();
    }
}
