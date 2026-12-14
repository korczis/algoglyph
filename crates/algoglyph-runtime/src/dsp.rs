//! The radio's signal processing as capabilities: `algoglyph.dsp.fm-receive`, a broadcast FM
//! station received and measured, and `algoglyph.dsp.fir-design`, a Kaiser-window low-pass and
//! its response. The computation, validation, limits and refusals are the kernel's
//! (`algoglyph_kernels::dsp::capability`); this file only describes them to the registry.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::dsp::capability::{fir_design as fd, fm_receive as fm};
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, InvokeError, Registry};

/// The reference station: the fixture every interface runs.
pub const FM_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-fm-receive/reference.json");
/// The reference design: the receiver's own audio filter (400 kS/s, 15 kHz to 61 kHz, 80 dB).
pub const FIR_REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/dsp-fir-design/reference.json");

/// Register both capabilities.
pub fn register(r: &mut Registry) {
    r.register(Box::new(FmReceive));
    r.register(Box::new(FirDesign));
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

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn the_published_manifest_holds_both_as_the_registry_derives_them() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../public/capabilities.json");
        let file: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let derived = Registry::builtin().manifest();
        for id in [fm::CAPABILITY_ID, fd::CAPABILITY_ID] {
            let find = |m: &Value| m["capabilities"].as_array().unwrap().iter().find(|c| c["id"] == id).cloned();
            let ours = find(&derived).unwrap();
            // the entry in full on a mismatch, as `just capabilities` writes it
            let text = serde_json::to_string_pretty(&ours).unwrap();
            assert!(find(&file) == Some(ours), "public/capabilities.json does not hold {id} as derived; run `just capabilities`:\n{text}");
        }
    }
}
