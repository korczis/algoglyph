//! `algoglyph.maze.generate`: one seeded maze, its solution and the maze as text, cells, links or a
//! PNG. The carving, validation, limits and refusals are the kernel's
//! (`algoglyph_kernels::maze::capability`); this file only describes it to the registry.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::maze::capability as mz;
pub use algoglyph_kernels::maze::capability as kernel;
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, InvokeError};

/// The reference maze: the fixture every interface runs.
pub const REFERENCE: &str = include_str!("../../algoglyph-kernels/fixtures/maze/reference.json");

pub struct Generate;

impl Capability for Generate {
    fn descriptor(&self) -> Descriptor {
        let reference: Value = serde_json::from_str(REFERENCE).expect("the fixture is JSON");
        let with = |format: &str| {
            let mut v = reference.clone();
            v["format"] = json!(format);
            Example { name: format!("reference-{format}"), input: v }
        };
        Descriptor {
            id: mz::CAPABILITY_ID.into(),
            contract_version: mz::CONTRACT_VERSION,
            title: "A perfect maze and its solution".into(),
            summary: "Carve a seeded maze with the binary tree, sidewinder, Aldous-Broder or Wilson \
                      generator, solve it from a start to a goal, and answer it as text, cells, links or a PNG."
                .into(),
            catalogue: vec!["maze-runner".into()],
            input_schema: schema_of::<mz::MazeRequest>(),
            output_schema: schema_of::<mz::MazeResult>(),
            error_schema: schema_of::<mz::ContractError>(),
            limits: json!({
                "max_side": mz::MAX_SIDE,
                "max_cells": mz::MAX_CELLS,
                "max_pixels": mz::MAX_PIXELS,
                "max_seed": mz::MAX_SEED,
                "max_request_bytes": mz::MAX_REQUEST_BYTES,
            }),
            rules: mz::RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: mz::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect(),
            examples: [Example { name: "reference".into(), input: reference.clone() }]
                .into_iter()
                .chain(["cells", "links", "png"].map(with))
                .collect(),
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let result = mz::handle(input)?;
        Ok(serde_json::to_value(result).expect("the result types always serialise"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_example_runs_and_the_descriptor_is_read_from_the_kernel() {
        let d = Generate.descriptor();
        let formats: Vec<Value> = d
            .examples
            .iter()
            .map(|ex| Generate.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name))["output"]["format"].clone())
            .collect();
        assert_eq!(formats, ["ascii", "cells", "links", "png"]);
        assert_eq!(d.limits["max_cells"], mz::MAX_CELLS);
        assert_eq!(d.errors.as_array().unwrap().len(), mz::Reason::ALL.len());
        let e = Generate.invoke(r#"{"width":0}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("invalid_input", "empty_maze"));
    }
}
