//! `algoglyph.pathfinding.compare`: Dijkstra and A* on one grid. The computation, validation,
//! limits and refusals are the kernel's (`algoglyph_kernels::pathfinding`); this file only
//! describes it to the registry, and every field of the description is read from the kernel.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::pathfinding as pf;
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, Fixture, InvokeError, WasmBinding};

/// The reference scenario: the web experiment's default map, the fixture every interface runs.
pub const REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/pathfinding/reference.json");

pub struct Compare;

impl Capability for Compare {
    fn descriptor(&self) -> Descriptor {
        let reasons: Vec<Value> = pf::Reason::ALL
            .iter()
            .map(|r| json!({ "code": word(r.code()), "reason": word(*r) }))
            .collect();
        let mut no_path: Value = serde_json::from_str(REFERENCE).expect("the fixture is JSON");
        // the same map with its passage closed: a valid request whose answer is no path
        no_path["grid"]["walls"].as_array_mut().expect("walls").push(json!([10, 2]));
        let mut zero: Value = serde_json::from_str(REFERENCE).expect("the fixture is JSON");
        zero["heuristic"] = "zero".into();
        Descriptor {
            id: pf::CAPABILITY_ID.into(),
            contract_version: pf::CONTRACT_VERSION,
            title: "Dijkstra and A* on one grid".into(),
            summary: "Run Dijkstra and A* (Manhattan or h = 0) on the same 4-connected grid with unit \
                      moves; return each one's status, path, cost and processed cells, the trace on \
                      request, and what follows from comparing them."
                .into(),
            catalogue: vec!["pathfinding-compare".into()],
            input_schema: schema_of::<pf::CompareRequest>(),
            output_schema: schema_of::<pf::CompareResult>(),
            error_schema: schema_of::<pf::ContractError>(),
            limits: json!({
                "max_side": pf::MAX_SIDE,
                "max_request_bytes": pf::MAX_REQUEST_BYTES,
                "max_trace_events_per_run": pf::max_trace_events(pf::MAX_SIDE * pf::MAX_SIDE),
                "trace": "complete: every queue event of the run, never truncated within these limits",
            }),
            rules: pf::RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: Value::Array(reasons),
            examples: vec![
                Example { name: "reference".into(), input: serde_json::from_str(REFERENCE).expect("JSON") },
                Example { name: "reference-h-zero".into(), input: zero },
                Example { name: "reference-no-path".into(), input: no_path },
            ],
        }
    }

    fn wasm(&self) -> Option<WasmBinding> {
        Some(WasmBinding {
            feature: "pathfinding",
            prefix: pf::ABI_PREFIX,
            artifact: "pathfinding",
            output_modes: &["summary", "trace"],
            fixtures: vec![Fixture {
                name: "reference",
                input: "pathfinding/reference.json",
                expected: vec![
                    ("summary", "pathfinding/reference.summary.json", json!({ "detail": "summary" })),
                    ("trace", "pathfinding/reference.trace.json", json!({ "detail": "trace" })),
                ],
            }],
        })
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = pf::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_example_runs_and_the_no_path_one_finds_none() {
        let d = Compare.descriptor();
        for ex in &d.examples {
            let out = Compare.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name));
            if ex.name.ends_with("no-path") {
                assert_eq!(out["dijkstra"]["status"], "no_path");
                assert!(out["astar"]["cost"].is_null());
            }
        }
    }

    #[test]
    fn the_descriptor_is_read_from_the_kernel() {
        let d = Compare.descriptor();
        assert_eq!(d.limits["max_side"], pf::MAX_SIDE);
        assert_eq!(d.errors.as_array().unwrap().len(), pf::Reason::ALL.len());
        assert_eq!(d.rules.as_object().unwrap().len(), pf::RULES.len());
        // the derived input schema knows the heuristic's two values
        let text = d.input_schema.to_string();
        assert!(text.contains("manhattan") && text.contains("zero"), "{text}");
    }
}
