//! The Rhai host: scripts call the registry in-process, with no server.
//!
//! - `invoke(id, input)` runs any registered capability on a map and returns its result map;
//!   a refusal throws the refusal map (`try { … } catch (e) { e.code }`).
//! - every capability is also a function of its own, named by its id without the `algoglyph.`
//!   prefix and with dots and hyphens made underscores: `pathfinding_compare(input)`.
//! - `capabilities()` lists the registered ids.
//!
//! The script runs inside bounds (operations, call depth, string, array and map sizes, and a
//! number of capability calls) and cannot import other scripts.
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Arc;

use rhai::{Dynamic, Engine, EvalAltResult, Map, Position};

use crate::Registry;

/// The engine's limits: generous for a script that builds a map and reads two results, and
/// still bounded, so a runaway loop ends with an error rather than a hung process.
pub const MAX_OPERATIONS: u64 = 5_000_000;

/// Capability calls one script may make. The operation count does not see the time a call
/// spends in the kernel, so a loop of calls is bounded by number: a largest trace request takes
/// tens of milliseconds natively, and this many stay within seconds.
pub const MAX_CALLS: u32 = 256;

/// The largest collection a capability result holds, derived from the kernel's bounds: Rhai
/// checks a native function's result against the array and map limits, so a limit below this
/// would refuse a valid trace with an error outside the contract. Each run of a largest grid
/// has at most `max_trace_events(MAX_SIDE²)` events and a path of at most MAX_SIDE² cells; a
/// filtered recording has at most MAX_VALUES values in MAX_CHANNELS lists; a maze's links, its largest answer, are two
/// a passage, each a list of two coordinate pairs (7 items with its own place); a FIR design has at
/// most MAX_TAPS coefficients and POINTS.1 response points.
pub fn result_items() -> usize {
    use algoglyph_kernels::dsp::capability::fir_design::{MAX_TAPS, POINTS};
    use algoglyph_kernels::filter::capability::{MAX_CHANNELS, MAX_VALUES};
    use algoglyph_kernels::maze::capability::MAX_CELLS;
    use algoglyph_kernels::pathfinding::{max_trace_events, MAX_SIDE};
    let cells = MAX_SIDE * MAX_SIDE;
    let paths = 2 * (max_trace_events(cells) as usize + cells as usize);
    let links = 2 * 7 * MAX_CELLS as usize;
    paths.max(MAX_VALUES + MAX_CHANNELS).max(links).max(MAX_TAPS).max(POINTS.1 as usize) + 64
}

fn run(reg: &Registry, calls: &AtomicU32, id: &str, input: Dynamic) -> Result<Dynamic, Box<EvalAltResult>> {
    if calls.fetch_add(1, Ordering::Relaxed) >= MAX_CALLS {
        return Err(format!("more than {MAX_CALLS} capability calls in one script").into());
    }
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
    crate::portable::register(&mut engine);
    engine.set_max_operations(MAX_OPERATIONS);
    engine.set_max_call_levels(32);
    engine.set_max_expr_depths(64, 32);
    engine.set_max_string_size(1 << 22);
    let items = result_items().max(1 << 16);
    engine.set_max_array_size(items);
    engine.set_max_map_size(items);
    engine.set_module_resolver(rhai::module_resolvers::DummyModuleResolver::new());
    let calls = Arc::new(AtomicU32::new(0));
    {
        let (reg, calls) = (reg.clone(), calls.clone());
        engine.register_fn("invoke", move |id: &str, input: Dynamic| run(&reg, &calls, id, input));
    }
    {
        let reg = reg.clone();
        engine.register_fn("capabilities", move || -> rhai::Array {
            reg.ids().map(|id| Dynamic::from(id.to_string())).collect()
        });
    }
    for id in reg.ids() {
        let name = crate::tool_name(id.strip_prefix("algoglyph.").unwrap_or(id)).replace('-', "_");
        let (reg, id, calls) = (reg.clone(), id.to_string(), calls.clone());
        engine.register_fn(name, move |input: Dynamic| run(&reg, &calls, &id, input));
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
    fn the_largest_trace_a_request_may_ask_for_reaches_the_script_whole() {
        // 64 x 64, open, corner to corner: the most events the contract allows a run
        let input = serde_json::json!({
            "grid": { "width": 64, "height": 64, "walls": [] },
            "start": [0, 0], "goal": [63, 63], "detail": "trace",
        });
        let direct = Registry::builtin().invoke("algoglyph.pathfinding.compare", &input.to_string()).unwrap();
        let out = eval(Arc::new(Registry::builtin()), "let r = pathfinding_compare(input); r.dijkstra.trace.len()", Some(input)).unwrap();
        assert_eq!(out, direct["dijkstra"]["trace"].as_array().unwrap().len());
        assert!(result_items() >= 2 * direct["dijkstra"]["trace"].as_array().unwrap().len());
    }

    #[test]
    fn a_filtered_recording_reaches_the_script_bit_for_bit() {
        let input: serde_json::Value = serde_json::from_str(crate::one_euro::REFERENCE).unwrap();
        let direct = Registry::builtin().invoke("algoglyph.filter.one-euro", &input.to_string()).unwrap();
        let out = eval(Arc::new(Registry::builtin()), "filter_one_euro(input)", Some(input)).unwrap();
        assert_eq!(out, direct);
    }

    #[test]
    fn the_largest_maze_reaches_the_script_whole_in_every_form() {
        for format in ["ascii", "cells", "links", "png"] {
            let input = serde_json::json!({
                "width": 256, "height": 256, "algorithm": "binary", "format": format, "cell_size": 3, "wall_size": 1,
            });
            let direct = Registry::builtin().invoke("algoglyph.maze.generate", &input.to_string()).unwrap();
            let out = eval(Arc::new(Registry::builtin()), "maze_generate(input)", Some(input)).unwrap();
            assert!(out == direct, "{format}");
        }
    }

    #[test]
    fn a_loop_of_capability_calls_is_bounded_by_number() {
        let script = "let n = 0; loop { pathfinding_compare(input); n += 1; }";
        let e = eval(Arc::new(Registry::builtin()), script, Some(reference())).unwrap_err();
        assert!(e.contains(&format!("more than {MAX_CALLS} capability calls")), "{e}");
        // the bound is per script: a fresh evaluation calls again
        assert!(eval(Arc::new(Registry::builtin()), "pathfinding_compare(input).heuristic", Some(reference())).is_ok());
    }

    #[test]
    fn a_runaway_script_hits_the_operation_limit() {
        let e = eval(Arc::new(Registry::builtin()), "loop {}", None).unwrap_err();
        assert!(e.to_lowercase().contains("operations"), "{e}");
    }
}
