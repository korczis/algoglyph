//! The Rhai host: scripts call the registry in-process, with no server.
//!
//! - `invoke(id, input)` runs any registered capability on a map and returns its result map;
//!   a refusal throws the refusal map (`try { … } catch (e) { e.code }`).
//! - every capability is also a function of its own, named by its id without the `algoglyph.`
//!   prefix and with dots made underscores: `pathfinding_compare(input)`.
//! - `capabilities()` lists the registered ids.
//!
//! The script runs inside the same limits as the facts gate's checks (operations, call depth,
//! string, array and map sizes) and cannot import other scripts.
use std::sync::Arc;

use rhai::{Dynamic, Engine, EvalAltResult, Map, Position};

use crate::Registry;

/// The engine's limits: generous for a script that builds a map and reads two results, and
/// still bounded, so a runaway loop ends with an error rather than a hung process.
pub const MAX_OPERATIONS: u64 = 5_000_000;

fn run(reg: &Registry, id: &str, input: Dynamic) -> Result<Dynamic, Box<EvalAltResult>> {
    let json: serde_json::Value = rhai::serde::from_dynamic(&input)?;
    match reg.invoke(id, &json.to_string()) {
        Ok(v) => rhai::serde::to_dynamic(v),
        Err(e) => {
            let thrown = rhai::serde::to_dynamic(&e)?;
            Err(Box::new(EvalAltResult::ErrorRuntime(thrown, Position::NONE)))
        }
    }
}

/// An engine with the registry's functions.
pub fn engine(reg: Arc<Registry>) -> Engine {
    let mut engine = Engine::new();
    engine.set_max_operations(MAX_OPERATIONS);
    engine.set_max_call_levels(32);
    engine.set_max_expr_depths(64, 32);
    engine.set_max_string_size(1 << 22);
    engine.set_max_array_size(1 << 20);
    engine.set_max_map_size(1 << 16);
    engine.set_module_resolver(rhai::module_resolvers::DummyModuleResolver::new());
    {
        let reg = reg.clone();
        engine.register_fn("invoke", move |id: &str, input: Dynamic| run(&reg, id, input));
    }
    {
        let reg = reg.clone();
        engine.register_fn("capabilities", move || -> rhai::Array {
            reg.descriptors().into_iter().map(|d| Dynamic::from(d.id)).collect()
        });
    }
    for d in reg.descriptors() {
        let name = crate::tool_name(d.id.strip_prefix("algoglyph.").unwrap_or(&d.id));
        let (reg, id) = (reg.clone(), d.id.clone());
        engine.register_fn(name, move |input: Dynamic| run(&reg, &id, input));
    }
    engine
}

/// Run a script with `input` bound (a map from JSON, or `()`), returning its value as JSON.
pub fn eval(reg: Arc<Registry>, script: &str, input: Option<serde_json::Value>) -> Result<serde_json::Value, String> {
    let engine = engine(reg);
    let mut scope = rhai::Scope::new();
    let bound = match input {
        Some(v) => rhai::serde::to_dynamic(v).map_err(|e| e.to_string())?,
        None => Dynamic::UNIT,
    };
    scope.push_dynamic("input", bound);
    let out: Dynamic = engine.eval_with_scope(&mut scope, script).map_err(|e| match *e {
        EvalAltResult::ErrorRuntime(v, _) if v.is_map() => {
            let m: Map = v.cast();
            let j: serde_json::Value = rhai::serde::from_dynamic(&Dynamic::from_map(m)).unwrap_or_default();
            format!("refused: {j}")
        }
        other => other.to_string(),
    })?;
    rhai::serde::from_dynamic(&out).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reference() -> serde_json::Value {
        serde_json::from_str(crate::pathfinding::REFERENCE).unwrap()
    }

    #[test]
    fn a_script_runs_both_heuristics_and_reads_the_metrics() {
        let script = include_str!("../../../examples/pathfinding/compare-heuristics.rhai");
        let out = eval(Arc::new(Registry::builtin()), script, Some(reference())).unwrap();
        assert_eq!(out["same_cost"], true);
        assert_eq!(out["manhattan"]["processed"], 125);
        assert_eq!(out["zero"]["processed"], 219);
        assert_eq!(out["cells_saved_by_manhattan"], 94);
    }

    #[test]
    fn the_named_function_and_invoke_agree_and_refusals_are_catchable() {
        let reg = Arc::new(Registry::builtin());
        let out = eval(reg.clone(), r#"
            let a = pathfinding_compare(input);
            let b = invoke("algoglyph.pathfinding.compare", input);
            let code = "";
            try { pathfinding_compare(#{ grid: #{ width: 99, height: 1 }, start: [0, 0], goal: [0, 0] }); }
            catch (e) { code = e.code + "/" + e.reason; }
            #{ same: a == b, code: code, ids: capabilities() }
        "#, Some(reference())).unwrap();
        assert_eq!(out["same"], true);
        assert_eq!(out["code"], "limit_exceeded/grid_too_large");
        assert_eq!(out["ids"][0], "algoglyph.pathfinding.compare");
        let e = eval(reg, "invoke(\"x.y\", #{})", None).unwrap_err();
        assert!(e.contains("unknown_capability"), "{e}");
    }

    #[test]
    fn a_runaway_script_hits_the_operation_limit() {
        let e = eval(Arc::new(Registry::builtin()), "loop {}", None).unwrap_err();
        assert!(e.to_lowercase().contains("operations"), "{e}");
    }
}
