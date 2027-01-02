//! `algoglyph.contract`: the compiled Algorithm Contract of an algorithm (ADR 0031), read-only.
//! `algorithms/<id>/contract.json` is written by `scripts/contract.mjs` from the catalogue entry
//! and the package's files, content-addressed and versioned; the build embeds every one that
//! exists, so this capability answers exactly what the IDE shows and the gate checked. Without an
//! `id` it lists the algorithms that have one.
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::{schema_of, Capability, Descriptor, Example, InvokeError, MAX_REQUEST_BYTES};

/// Every `(algorithm, contract.json text)` the build found, sorted by algorithm.
const CONTRACTS: &[(&str, &str)] = include!(concat!(env!("OUT_DIR"), "/algorithm_contracts.rs"));

pub const CAPABILITY_ID: &str = "algoglyph.contract";

/// The request: the algorithm's id, or none to list them.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct ContractRequest {
    /// The algorithm (an `algorithms/<id>` folder with a compiled contract); omitted, the answer lists them.
    pub id: Option<String>,
}

/// The answer: the ids that have a contract and, when one was asked for, its compiled contract.
#[derive(Debug, Serialize, JsonSchema)]
pub struct ContractResult {
    pub algorithms: Vec<String>,
    /// The compiled contract.json of the asked algorithm: declarations, source digests, registry
    /// ids, epistemic status and the version history.
    pub contract: Option<Value>,
}

pub struct Contracts;

/// The compiled contract of an algorithm, as its file has it.
pub(crate) fn text(id: &str) -> Option<&'static str> {
    CONTRACTS.iter().find(|(n, _)| *n == id).map(|(_, t)| *t)
}

fn ids() -> Vec<String> {
    CONTRACTS.iter().map(|(n, _)| (*n).to_string()).collect()
}

impl Capability for Contracts {
    fn descriptor(&self) -> Descriptor {
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: 1,
            title: "The compiled contract of an algorithm".into(),
            summary: "Read an algorithm's compiled contract: its preconditions, independent oracle, properties, \
                      trace adapter, formal status (Lean proves a model, not the Rhai, unless bridged), \
                      pedagogy and the digests of every source, versioned and content-addressed."
                .into(),
            catalogue: vec![],
            input_schema: schema_of::<ContractRequest>(),
            output_schema: schema_of::<ContractResult>(),
            error_schema: schema_of::<crate::InvokeError>(),
            limits: json!({ "max_request_bytes": MAX_REQUEST_BYTES }),
            rules: json!({
                "read_only": "the capability reads the contracts embedded at build time and changes nothing",
                "unknown_id": "an id with no compiled contract is refused with reason unknown_algorithm",
            }),
            errors: json!([
                { "code": "invalid_input", "reason": "malformed_request" },
                { "code": "invalid_input", "reason": "unknown_algorithm" },
            ]),
            examples: vec![
                Example { name: "binary-search".into(), input: json!({ "id": "binary-search" }) },
                Example { name: "list".into(), input: json!({}) },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        if input.len() > MAX_REQUEST_BYTES {
            return Err(InvokeError::malformed(format!("the request is over {MAX_REQUEST_BYTES} bytes")));
        }
        let req: ContractRequest = serde_json::from_str(if input.trim().is_empty() { "{}" } else { input })
            .map_err(|e| InvokeError::malformed(e.to_string()))?;
        let contract = match &req.id {
            None => None,
            Some(id) => {
                let found = text(id).ok_or_else(|| InvokeError {
                    code: "invalid_input".into(),
                    reason: "unknown_algorithm".into(),
                    field: Some("id".into()),
                    message: format!("no compiled contract for '{id}'; known: {}", ids().join(", ")),
                })?;
                Some(serde_json::from_str(found).expect("a compiled contract is JSON (scripts/contract.mjs wrote it)"))
            }
        };
        Ok(serde_json::to_value(ContractResult { algorithms: ids(), contract }).expect("the result serialises"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_the_contracts_and_answers_one_by_id() {
        let all = Contracts.invoke("{}").unwrap();
        assert!(all["algorithms"].as_array().unwrap().iter().any(|v| v == "binary-search"));
        assert!(all["contract"].is_null());
        let one = Contracts.invoke(r#"{"id":"binary-search"}"#).unwrap();
        let c = &one["contract"];
        assert_eq!(c["id"], "binary-search");
        assert_eq!(c["schema"], "algoglyph.contract/v1");
        assert_eq!(c["epistemics"]["relation_to_rhai"], "model-only");
        assert!(c["digest"].as_str().unwrap().starts_with("sha256:"));
    }

    #[test]
    fn refuses_an_unknown_algorithm_a_bad_field_and_an_oversized_request() {
        let e = Contracts.invoke(r#"{"id":"nope"}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "unknown_algorithm", Some("id")));
        assert_eq!(Contracts.invoke(r#"{"other":1}"#).unwrap_err().reason, "malformed_request");
        assert_eq!(Contracts.invoke(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err().reason, "malformed_request");
    }

    #[test]
    fn every_example_runs() {
        for ex in Contracts.descriptor().examples {
            Contracts.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name));
        }
    }
}
