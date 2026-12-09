//! `algoglyph.filter.one-euro`: a recording through the One Euro filter. The computation,
//! validation, limits and refusals are the kernel's (`algoglyph_kernels::filter::capability`);
//! this file only describes it to the registry.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::filter::capability as oe;
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, Fixture, InvokeError, WasmBinding};

/// The reference recording: the fixture every interface runs.
pub const REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/one-euro/reference.json");

pub struct OneEuro;

impl Capability for OneEuro {
    fn descriptor(&self) -> Descriptor {
        let reference: Value = serde_json::from_str(REFERENCE).expect("the fixture is JSON");
        let mut plain = reference.clone();
        plain["beta"] = json!(0);
        Descriptor {
            id: oe::CAPABILITY_ID.into(),
            contract_version: oe::CONTRACT_VERSION,
            title: "The One Euro filter over a recording".into(),
            summary: "Smooth a recording of up to 256 channels with the One Euro filter, a low-pass \
                      whose cutoff rises with speed: steady at rest, quick in motion."
                .into(),
            catalogue: vec!["one-euro-filter".into()],
            input_schema: schema_of::<oe::FilterRequest>(),
            output_schema: schema_of::<oe::FilterResult>(),
            error_schema: schema_of::<oe::ContractError>(),
            limits: json!({
                "max_channels": oe::MAX_CHANNELS,
                "max_samples": oe::MAX_SAMPLES,
                "max_values": oe::MAX_VALUES,
                "cutoff_hz": [oe::CUTOFF_HZ.0, oe::CUTOFF_HZ.1],
                "max_beta": oe::MAX_BETA,
                "max_abs_t_ms": oe::MAX_ABS_T_MS,
                "min_step_ms": oe::MIN_STEP_MS,
                "max_request_bytes": oe::MAX_REQUEST_BYTES,
            }),
            rules: oe::RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: oe::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: vec![
                Example { name: "reference".into(), input: reference },
                Example { name: "reference-beta-zero".into(), input: plain },
            ],
        }
    }

    fn wasm(&self) -> Option<WasmBinding> {
        Some(WasmBinding {
            feature: "one-euro-capability",
            prefix: oe::ABI_PREFIX,
            artifact: "one-euro",
            output_modes: &["result"],
            fixtures: vec![Fixture {
                name: "reference",
                input: "one-euro/reference.json",
                expected: vec![("result", "one-euro/reference.result.json", json!({}))],
            }],
        })
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = oe::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = OneEuro.descriptor();
        for ex in &d.examples {
            let out = OneEuro.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name));
            assert_eq!(out["samples"], 48);
        }
        assert_eq!(d.limits["max_values"], oe::MAX_VALUES);
        assert_eq!(d.errors.as_array().unwrap().len(), oe::Reason::ALL.len());
        assert!(d.summary.contains(&oe::MAX_CHANNELS.to_string()), "the summary names the kernel's own limit");
        let e = OneEuro.invoke(r#"{"t_ms":[],"channels":[[]]}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("invalid_input", "empty_recording"));
    }
}
