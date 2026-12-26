//! The radio's signal processing as capabilities: `algoglyph.dsp.fm-receive`, a broadcast FM
//! station received and measured, `algoglyph.dsp.fir-design`, a Kaiser-window low-pass and its
//! response, `algoglyph.dsp.spectrum`, a signal's averaged spectrum and its peaks,
//! `algoglyph.dsp.mode-s`, aircraft received on 1090 MHz, and `algoglyph.dsp.ook-bursts`, the pulses
//! and gaps of remotes and thermometers. The computation, validation, limits and refusals are the kernel's
//! (`algoglyph_kernels::dsp::capability`); this file only describes them to the registry.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::dsp::capability::{fir_design as fd, fm_receive as fm, mode_s as ms, ook_bursts as ob, spectrum as sp};
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, InvokeError, Registry};

/// The reference station: the fixture every interface runs.
pub const FM_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-fm-receive/reference.json");
/// The reference design: the receiver's own audio filter (400 kS/s, 15 kHz to 61 kHz, 80 dB).
pub const FIR_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-fir-design/reference.json");
/// The reference band: two stations and a carrier at the centre in noise, 8 MS/s around 100 MHz.
pub const SPECTRUM_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-spectrum/reference.json");

/// The reference sky: an airliner and a light aircraft for 1.2 s at 2.4 MS/s.
pub const MODE_S_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-mode-s/reference.json");
/// Published frames to read, one of them damaged.
pub const MODE_S_FRAMES: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-mode-s/frames.json");

/// A door contact and a thermometer in one band.
pub const OOK_BURSTS_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-ook-bursts/reference.json");

/// Register the five capabilities.
pub fn register(r: &mut Registry) {
    r.register(Box::new(FmReceive));
    r.register(Box::new(FirDesign));
    r.register(Box::new(Spectrum));
    r.register(Box::new(ModeS));
    r.register(Box::new(OokBursts));
}

fn rules(rules: &[(&str, &str)]) -> Value {
    rules.iter().map(|(k, v)| (k.to_string(), json!(v))).collect()
}

pub struct FmReceive;

impl Capability for FmReceive {
    fn descriptor(&self) -> Descriptor {
        let reference: Value = serde_json::from_str(FM_REFERENCE).expect("the fixture is JSON");
        Descriptor {
            id: fm::CAPABILITY_ID.into(),
            contract_version: fm::CONTRACT_VERSION,
            title: "A broadcast FM station, received and measured".into(),
            summary: format!(
                "Put an FM station on the air (a tone in each channel, the stereo pilot, RDS with its name \
                 and RadioText, the noise of the band), receive up to {} s of it with the broadcast FM \
                 receiver and measure the audio: SINAD, stereo separation, the pilot, and what RDS decoded.",
                fm::SECONDS.1
            ),
            catalogue: vec!["fm-quadrature-demodulation".into()],
            input_schema: schema_of::<fm::FmReceiveRequest>(),
            output_schema: schema_of::<fm::FmReceiveResult>(),
            error_schema: schema_of::<fm::ContractError>(),
            limits: json!({
                "seconds": [fm::SECONDS.0, fm::SECONDS.1],
                "max_rate_hz": fm::MAX_RATE_HZ,
                "max_iq_samples": fm::MAX_IQ_SAMPLES,
                "tone_hz": [fm::TONE_HZ.0, fm::TONE_HZ.1],
                "min_tone_spacing_hz": fm::MIN_TONE_SPACING_HZ,
                "deviation_hz": [fm::DEVIATION_HZ.0, fm::DEVIATION_HZ.1],
                "level_dbfs": [fm::LEVEL_DBFS.0, fm::LEVEL_DBFS.1],
                "noise_dbfs": [fm::NOISE_DBFS.0, fm::NOISE_DBFS.1],
                "tau_us": fm::TAU_US,
                "max_pty": fm::MAX_PTY,
                "max_ps_chars": fm::MAX_PS_CHARS,
                "max_rt_chars": fm::MAX_RT_CHARS,
                "analysis_samples": fm::ANALYSIS_SAMPLES,
                "max_request_bytes": fm::MAX_REQUEST_BYTES,
            }),
            rules: rules(&fm::RULES),
            errors: fm::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: reference },
                Example { name: "mono".into(), input: json!({ "stereo": false, "seconds": 0.5, "left_hz": 440 }) },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = fm::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

pub struct FirDesign;

impl Capability for FirDesign {
    fn descriptor(&self) -> Descriptor {
        let reference: Value = serde_json::from_str(FIR_REFERENCE).expect("the fixture is JSON");
        Descriptor {
            id: fd::CAPABILITY_ID.into(),
            contract_version: fd::CONTRACT_VERSION,
            title: "A Kaiser-window low-pass FIR filter, designed and measured".into(),
            summary: format!(
                "Design a linear-phase low-pass by the Kaiser window method from a sample rate, a pass edge, \
                 a stop edge and an attenuation (up to {} taps), and answer its taps, the window's beta, its \
                 passband ripple, its worst stopband level and its magnitude response.",
                fd::MAX_TAPS
            ),
            catalogue: vec!["window-method-fir".into()],
            input_schema: schema_of::<fd::FirDesignRequest>(),
            output_schema: schema_of::<fd::FirDesignResult>(),
            error_schema: schema_of::<fd::ContractError>(),
            limits: json!({
                "rate_hz": [fd::RATE_HZ.0, fd::RATE_HZ.1],
                "atten_db": [fd::ATTEN_DB.0, fd::ATTEN_DB.1],
                "max_taps": fd::MAX_TAPS,
                "points": [fd::POINTS.0, fd::POINTS.1],
                "max_request_bytes": fd::MAX_REQUEST_BYTES,
            }),
            rules: rules(&fd::RULES),
            errors: fd::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: reference },
                Example {
                    name: "telephone".into(),
                    input: json!({ "rate_hz": 8000, "pass_hz": 3000, "stop_hz": 3400, "atten_db": 50, "points": 129 }),
                },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = fd::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

pub struct Spectrum;

impl Capability for Spectrum {
    fn descriptor(&self) -> Descriptor {
        let reference: Value = serde_json::from_str(SPECTRUM_REFERENCE).expect("the fixture is JSON");
        Descriptor {
            id: sp::CAPABILITY_ID.into(),
            contract_version: sp::CONTRACT_VERSION,
            title: "The averaged spectrum of a radio signal, its floor and its peaks".into(),
            summary: format!(
                "Average the power spectra of complex IQ samples (given, or described as tones and noise) over \
                 blocks of up to {} samples under a Blackman-Harris window, and answer the level of each bin in \
                 dBFS, the median noise floor and the strongest peaks with their frequencies between bins.",
                sp::FFT_SIZE.1
            ),
            catalogue: vec!["welch-psd".into()],
            input_schema: schema_of::<sp::SpectrumRequest>(),
            output_schema: schema_of::<sp::SpectrumResult>(),
            error_schema: schema_of::<sp::ContractError>(),
            limits: json!({
                "rate_hz": [sp::RATE_HZ.0, sp::RATE_HZ.1],
                "center_hz": [sp::CENTER_HZ.0, sp::CENTER_HZ.1],
                "fft_size": [sp::FFT_SIZE.0, sp::FFT_SIZE.1],
                "bins": [sp::BINS.0, sp::BINS.1],
                "max_samples": sp::MAX_SAMPLES,
                "max_tones": sp::MAX_TONES,
                "level_dbfs": [sp::LEVEL_DBFS.0, sp::LEVEL_DBFS.1],
                "max_peaks": sp::MAX_PEAKS,
                "max_separation": sp::MAX_SEPARATION,
                "margin_db": [sp::MARGIN_DB.0, sp::MARGIN_DB.1],
                "max_request_bytes": sp::MAX_REQUEST_BYTES,
            }),
            rules: rules(&sp::RULES),
            errors: sp::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: reference },
                Example {
                    name: "between-bins".into(),
                    input: json!({ "rate_hz": 48000, "fft_size": 256, "bins": 64, "tones": [{ "offset_hz": 5000, "level_dbfs": -12 }] }),
                },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = sp::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

pub struct ModeS;

impl Capability for ModeS {
    fn descriptor(&self) -> Descriptor {
        let input = |text| serde_json::from_str(text).expect("the fixture is JSON");
        Descriptor {
            id: ms::CAPABILITY_ID.into(),
            contract_version: ms::CONTRACT_VERSION,
            title: "Aircraft on 1090 MHz, received and read (Mode S, ADS-B)".into(),
            summary: format!(
                "Read up to {} Mode S frames given as hexadecimal, or put up to {} described aircraft on the air \
                 in noise and receive the band: the answer gives each frame's address, callsign, altitude, \
                 position from paired even and odd reports, speed, track and climb.",
                ms::MAX_FRAMES,
                ms::MAX_AIRCRAFT
            ),
            catalogue: vec!["adsb-cpr".into()],
            input_schema: schema_of::<ms::ModeSRequest>(),
            output_schema: schema_of::<ms::ModeSResult>(),
            error_schema: schema_of::<ms::ContractError>(),
            limits: json!({
                "rate_hz": [ms::RATE_HZ.0, ms::RATE_HZ.1],
                "max_frames": ms::MAX_FRAMES,
                "max_aircraft": ms::MAX_AIRCRAFT,
                "max_samples": ms::MAX_SAMPLES,
                "level_dbfs": [ms::LEVEL_DBFS.0, ms::LEVEL_DBFS.1],
                "at_s": [ms::AT_S.0, ms::AT_S.1],
                "max_request_bytes": ms::MAX_REQUEST_BYTES,
            }),
            rules: rules(&ms::RULES),
            errors: ms::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: input(MODE_S_REFERENCE) },
                Example { name: "frames".into(), input: input(MODE_S_FRAMES) },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = ms::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

pub struct OokBursts;

impl Capability for OokBursts {
    fn descriptor(&self) -> Descriptor {
        let input = |text| serde_json::from_str(text).expect("the fixture is JSON");
        Descriptor {
            id: ob::CAPABILITY_ID.into(),
            contract_version: ob::CONTRACT_VERSION,
            title: "Pulses and gaps of remotes and thermometers, received (OOK)".into(),
            summary: format!(
                "Put up to {} on-off keyed transmitters on the air in noise, each with the pulses and gaps it \
                 sends, and receive the whole band without being told of them: the answer gives each burst's \
                 carrier, start, level and the length of every pulse and gap, and, when asked, what the \
                 receiver saw at one frequency.",
                ob::MAX_TRANSMITTERS
            ),
            catalogue: vec!["on-off-keyed-bursts".into()],
            input_schema: schema_of::<ob::BurstsRequest>(),
            output_schema: schema_of::<ob::BurstsResult>(),
            error_schema: schema_of::<ob::ContractError>(),
            limits: json!({
                "rate_hz": [ob::RATE_HZ.0, ob::RATE_HZ.1],
                "max_transmitters": ob::MAX_TRANSMITTERS,
                "max_runs": ob::MAX_RUNS,
                "max_samples": ob::MAX_SAMPLES,
                "level_dbfs": [ob::LEVEL_DBFS.0, ob::LEVEL_DBFS.1],
                "run_us": [ob::RUN_US.0, ob::RUN_US.1],
                "opens_db": [ob::OPENING_DB.0, ob::OPENING_DB.1],
                "max_watch_s": ob::MAX_WATCH_S,
                "max_request_bytes": ob::MAX_REQUEST_BYTES,
            }),
            rules: rules(&ob::RULES),
            errors: ob::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: input(OOK_BURSTS_REFERENCE) },
                Example {
                    name: "watched".into(),
                    input: json!({
                        "transmitters": [{ "hz": 125000, "start_s": 0.006, "runs_us": [300, 300, 300, 900, 900, 300, 300, 900, 900, 300, 300] }],
                        "rate_hz": 1000000, "seconds": 0.014, "watch_hz": 125000
                    }),
                },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = ob::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_ook_bursts_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = OokBursts.descriptor();
        let r = OokBursts.invoke(&d.examples[0].input.to_string()).unwrap();
        let sent = d.examples[0].input["transmitters"].as_array().unwrap();
        assert_eq!(r["bursts"].as_array().unwrap().len(), sent.len());
        let watched = OokBursts.invoke(&d.examples[1].input.to_string()).unwrap();
        assert_eq!(watched["bursts"][0]["runs_us"].as_array().unwrap().len(), 11);
        assert!(!watched["watched"]["envelope_dbfs"].as_array().unwrap().is_empty() && r.get("watched").is_none());
        assert_eq!(d.limits["max_transmitters"], ob::MAX_TRANSMITTERS);
        assert_eq!(d.errors.as_array().unwrap().len(), ob::Reason::ALL.len());
        assert_eq!(d.rules.as_object().unwrap().len(), ob::RULES.len());
        let e = OokBursts.invoke(r#"{"transmitters":[{"hz":0,"runs_us":[1]}]}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "invalid_transmitter", Some("transmitters[0].runs_us[0]")));
    }

    #[test]
    fn every_mode_s_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = ModeS.descriptor();
        let run = |ex: &Example| ModeS.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name));
        let (sky, frames) = (run(&d.examples[0]), run(&d.examples[1]));
        assert!(sky["frames"].as_array().unwrap().iter().any(|f| f["callsign"] == "SWR123"));
        assert_eq!((&frames["frames"][0]["callsign"], &frames["unread"]), (&json!("KLM1023"), &json!([3])));
        assert_eq!(d.limits["max_frames"], ms::MAX_FRAMES);
        assert_eq!(d.errors.as_array().unwrap().len(), ms::Reason::ALL.len());
        assert_eq!(d.rules.as_object().unwrap().len(), ms::RULES.len());
        assert!(d.summary.contains(&ms::MAX_FRAMES.to_string()), "the summary names the kernel's own limit");
        let e = ModeS.invoke(r#"{"frames":[{"hex":"8D"}]}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "invalid_frame", Some("frames[0].hex")));
    }

    #[test]
    fn every_fm_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = FmReceive.descriptor();
        let locked: Vec<Value> = d
            .examples
            .iter()
            .map(|ex| FmReceive.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name))["pilot_locked"].clone())
            .collect();
        assert_eq!(locked, [true, false]);
        assert_eq!(d.limits["max_iq_samples"], fm::MAX_IQ_SAMPLES);
        assert_eq!(d.errors.as_array().unwrap().len(), fm::Reason::ALL.len());
        assert_eq!(d.rules.as_object().unwrap().len(), fm::RULES.len());
        assert!(d.summary.contains(&fm::SECONDS.1.to_string()), "the summary names the kernel's own limit");
        let e = FmReceive.invoke(r#"{"rate_hz":500000}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "unsupported_rate", Some("rate_hz")));
    }

    #[test]
    fn every_spectrum_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = Spectrum.descriptor();
        let peaks: Vec<f64> = d
            .examples
            .iter()
            .map(|ex| Spectrum.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name))["peaks"][0]["refined_hz"].as_f64().unwrap())
            .collect();
        // each within 0.03 of a transform bin: 1953 Hz and 187.5 Hz
        assert!((peaks[0] - 101_300_000.0).abs() < 60.0 && (peaks[1] - 5_000.0).abs() < 6.0, "{peaks:?}");
        assert_eq!(d.limits["max_samples"], sp::MAX_SAMPLES);
        assert_eq!(d.errors.as_array().unwrap().len(), sp::Reason::ALL.len());
        assert_eq!(d.rules.as_object().unwrap().len(), sp::RULES.len());
        assert!(d.summary.contains(&sp::FFT_SIZE.1.to_string()), "the summary names the kernel's own limit");
        let e = Spectrum.invoke(r#"{"rate_hz":48000,"fft_size":1000,"noise_dbfs":-50}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "invalid_size", Some("fft_size")));
    }

    #[test]
    fn every_fir_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = FirDesign.descriptor();
        let taps: Vec<Value> = d
            .examples
            .iter()
            .map(|ex| FirDesign.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name))["taps"].clone())
            .collect();
        // 72.05 / (14.36 · 46/400) = 43.6 → 45; 42.05 / (14.36 · 400/8000) = 58.6 → 61 (made odd)
        assert_eq!(taps, [45, 61]);
        assert_eq!(d.limits["max_taps"], fd::MAX_TAPS);
        assert_eq!(d.errors.as_array().unwrap().len(), fd::Reason::ALL.len());
        assert!(d.summary.contains(&fd::MAX_TAPS.to_string()), "the summary names the kernel's own limit");
        let e = FirDesign.invoke(r#"{"rate_hz":48000,"pass_hz":5000,"stop_hz":4000,"atten_db":60}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "invalid_band", Some("stop_hz")));
    }
}
