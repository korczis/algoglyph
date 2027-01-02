//! The workflow capabilities (`algoglyph.workflow.search`, `.interpret`, `.plan`, `.run`) and
//! one capability per declared step that reads a single input (`algoglyph.graph.*`). The
//! computation, validation, limits and refusals are the kernel's
//! (`algoglyph_kernels::workflow`); the step capabilities are derived from the kernel's
//! catalogue, so a step declared there is served here with no change to this file.
use algoglyph_kernels::contract::Refusal;
use algoglyph_kernels::workflow::{self as wf, catalogue::StepDecl, planner, runner};
use serde_json::{json, Value};

use crate::{schema_of, word, Capability, Descriptor, Example, InvokeError, Registry};

/// The reference requests: the sample map, one search and the comparison.
pub const PATH_REQUEST: &str = include_str!("../../algoglyph-kernels/fixtures/workflow/path.request.json");
pub const COMPARE_REQUEST: &str = include_str!("../../algoglyph-kernels/fixtures/workflow/compare.request.json");

/// Register every workflow capability: the four tools, then each step that runs alone.
pub fn register(r: &mut Registry) {
    for kind in [Kind::Search, Kind::Interpret, Kind::Plan, Kind::Run] {
        r.register(Box::new(Workflow(kind)));
    }
    for s in wf::catalogue().steps.iter().filter(|s| alone(s)) {
        r.register(Box::new(Step(s.id.clone())));
    }
}

/// The catalogue entry each step computes. The kernel's catalogue names the plate that shows a step
/// (A* is shown by the comparison of searches), which is another thing. A step that computes no
/// entry, like the import of a CSV, has its reason in config/tool-entry-reasons.txt.
const ENTRIES: &[(&str, &str)] = &[("algoglyph.graph.dijkstra", "dijkstra"), ("algoglyph.graph.astar", "a-star-search")];

/// A step is a capability of its own when it reads one value that one input source provides.
fn alone(s: &StepDecl) -> bool {
    s.inputs.len() == 1 && !s.inputs[0].many && !planner::source_kinds(&s.inputs[0].type_id).is_empty()
}

/// A step's request schema: the shared `StepRequest`, its `input` narrowed to the source kinds
/// that provide the type the step's port reads, so a request the schema allows is one the step
/// accepts (#60: Dijkstra's schema offered `csv`, an EdgeTable, and refused it).
pub fn step_schema(type_id: &str) -> Value {
    let kinds = planner::source_kinds(type_id);
    let mut v = schema_of::<runner::StepRequest>();
    let src = &mut v["$defs"]["InputSource"];
    let variants = src["oneOf"].as_array_mut().expect("InputSource is a oneOf of its kinds");
    variants.retain(|x| x["properties"]["kind"]["const"].as_str().is_some_and(|k| kinds.contains(&k)));
    assert_eq!(variants.len(), kinds.len(), "every source kind is a variant of InputSource");
    let offered = kinds.iter().map(|k| format!("`{k}`")).collect::<Vec<_>>().join(" or ");
    src["description"] = json!(format!("Where the input comes from: {offered}, the kinds that provide {}.", runner::article(type_id)));
    v["properties"]["input"]["description"] = json!(format!("The source of the step's input ({}): {offered}.", runner::article(type_id)));
    v
}

#[derive(Clone, Copy)]
pub enum Kind {
    Search,
    Interpret,
    Plan,
    Run,
}

pub struct Workflow(pub Kind);

fn limits() -> Value {
    json!({
        "max_edges": wf::MAX_EDGES,
        "max_name_chars": wf::MAX_NAME_CHARS,
        "max_intent_chars": wf::MAX_INTENT_CHARS,
        "max_request_bytes": wf::MAX_REQUEST_BYTES,
        "cost_tolerance": wf::COST_TOLERANCE,
    })
}

fn rules() -> Value {
    let mut m: serde_json::Map<String, Value> = wf::RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect();
    m.insert("rules_version".into(), json!(wf::RULES_VERSION));
    m.insert("plan_schema".into(), json!(wf::PLAN_SCHEMA));
    m.insert("catalogue_revision".into(), json!(wf::revision()));
    let metric = &wf::catalogue().metrics[0];
    m.insert(metric.id.clone(), json!(metric.definition));
    Value::Object(m)
}

fn errors() -> Value {
    wf::Reason::ALL.iter().map(|r| json!({ "code": word(r.code()), "reason": word(*r) })).collect()
}

fn json_of(text: &str) -> Value {
    serde_json::from_str(text).expect("a committed request is JSON")
}

fn run_example() -> Value {
    let req = json_of(COMPARE_REQUEST);
    let plan = serde_json::to_value(wf::handle_plan(COMPARE_REQUEST).expect("the reference plans")).expect("serialises");
    json!({ "plan": plan, "input": req["input"] })
}

impl Capability for Workflow {
    fn descriptor(&self) -> Descriptor {
        let (id, title, summary, input, output, examples) = match self.0 {
            Kind::Search => (
                wf::SEARCH_ID,
                "Search the workflow catalogue",
                "List the declared steps (ports, parameters, preconditions, guarantees), goals, result types, \
                 the expansion metric, fixtures and examples, ranked by the query's words.",
                schema_of::<wf::SearchRequest>(),
                schema_of::<wf::SearchResult>(),
                vec![Example { name: "all".into(), input: json!({}) }, Example { name: "heuristic".into(), input: json!({ "query": "heuristic" }) }],
            ),
            Kind::Interpret => (
                wf::INTERPRET_ID,
                "Read an intent",
                "Read a Czech or English sentence (or an explicit mode) as the normalised intent the planner takes: \
                 goal, start, target, whether to compare expansions, the heuristic asked for. Deterministic; no model.",
                schema_of::<wf::InterpretRequest>(),
                schema_of::<wf::Interpretation>(),
                wf::catalogue().examples.iter().map(|x| Example { name: x.id.clone(), input: json!({ "text": x.text }) }).collect(),
            ),
            Kind::Plan => (
                wf::PLAN_ID,
                "Plan a workflow",
                "From a normalised intent and an input (a fixture, a CSV whose every row is a directed edge, or a typed \
                 graph), derive the validated DAG of declared steps, each choice with its reason and the facts behind \
                 it, and the plan's identity.",
                schema_of::<wf::PlanRequest>(),
                schema_of::<wf::Plan>(),
                vec![
                    Example { name: "compare".into(), input: json_of(COMPARE_REQUEST) },
                    Example { name: "path".into(), input: json_of(PATH_REQUEST) },
                ],
            ),
            Kind::Run => (
                wf::RUN_ID,
                "Run a workflow plan",
                "Validate a plan again, check the input is the one it was made for, and run its nodes in order, each \
                 precondition checked right before its node; return every node's output and the typed result.",
                schema_of::<wf::RunRequest>(),
                schema_of::<wf::RunResult>(),
                vec![Example { name: "compare".into(), input: run_example() }],
            ),
        };
        Descriptor {
            id: id.into(),
            contract_version: wf::CONTRACT_VERSION,
            title: title.into(),
            summary: summary.into(),
            catalogue: vec![],
            input_schema: input,
            output_schema: output,
            error_schema: schema_of::<wf::ContractError>(),
            limits: limits(),
            rules: rules(),
            errors: errors(),
            examples,
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let v = match self.0 {
            Kind::Search => serde_json::to_value(wf::handle_search(input)?),
            Kind::Interpret => serde_json::to_value(wf::handle_interpret(input)?),
            Kind::Plan => serde_json::to_value(wf::handle_plan(input)?),
            Kind::Run => serde_json::to_value(wf::handle_run(input)?),
        };
        Ok(v.expect("the result types always serialise"))
    }
}

/// A declared step as a capability of its own: its id, version and label are the catalogue's.
pub struct Step(pub String);

impl Step {
    fn decl(&self) -> &'static StepDecl {
        wf::catalogue().step(&self.0).expect("registered from the catalogue")
    }
}

/// The schema of a declared type's value.
pub fn type_schema(id: &str) -> Value {
    match id {
        "WeightedDigraph" => schema_of::<wf::Digraph>(),
        "PathResult" => schema_of::<runner::PathResult>(),
        _ => schema_of::<runner::Comparison>(),
    }
}

impl Capability for Step {
    fn descriptor(&self) -> Descriptor {
        let s = self.decl();
        let params: Vec<String> = s.params.iter().map(|p| p.id.clone()).collect();
        let mut example = json!({ "input": { "kind": "fixture", "id": "sample-map" } });
        if s.inputs[0].type_id != "EdgeTable" {
            let edges: Vec<Value> = wf::catalogue::FIXTURES[0]
                .1
                .lines()
                .skip(1)
                .map(|l| {
                    let f: Vec<&str> = l.split(',').collect();
                    json!({ "from": f[0], "to": f[1], "cost": f[2].parse::<f64>().expect("a cost") })
                })
                .collect();
            example = json!({ "input": { "kind": "graph", "graph": { "edges": edges } } });
        }
        if !params.is_empty() {
            let f = &wf::catalogue().fixtures[0];
            example["params"] = json!({ "start": f.start, "target": f.target });
        }
        Descriptor {
            id: s.id.clone(),
            contract_version: s.version,
            title: s.label.clone(),
            summary: format!(
                "{} Reads {} ({}), answers {}. Preconditions: {}. Guarantees: {}.",
                s.summary,
                runner::article(&s.inputs[0].type_id),
                if params.is_empty() { "no parameters".to_string() } else { format!("parameters {}", params.join(", ")) },
                runner::article(&s.outputs[0].type_id),
                if s.preconditions.is_empty() { "none".to_string() } else { s.preconditions.join(", ") },
                s.guarantees.join(", ")
            ),
            catalogue: ENTRIES.iter().filter(|(step, _)| *step == s.id).map(|(_, entry)| entry.to_string()).collect(),
            input_schema: step_schema(&s.inputs[0].type_id),
            output_schema: type_schema(&s.outputs[0].type_id),
            error_schema: schema_of::<wf::ContractError>(),
            limits: limits(),
            rules: json!({ "step": serde_json::to_value(s).expect("serialises") }),
            errors: errors(),
            examples: vec![Example { name: "sample-map".into(), input: example }],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        Ok(wf::handle_step(&self.0, input)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_example_runs_and_the_steps_are_derived_from_the_catalogue() {
        let r = Registry::builtin();
        for d in r.descriptors().into_iter().filter(|d| d.id.starts_with("algoglyph.workflow.") || d.id.starts_with("algoglyph.graph.")) {
            for ex in &d.examples {
                r.invoke(&d.id, &ex.input.to_string()).unwrap_or_else(|e| panic!("{} {}: {e}", d.id, ex.name));
            }
        }
        let steps: Vec<String> = wf::catalogue().steps.iter().filter(|s| alone(s)).map(|s| s.id.clone()).collect();
        for id in &steps {
            let d = r.get(id).unwrap().descriptor();
            assert_eq!(d.title, wf::catalogue().step(id).unwrap().label, "the title is the catalogue's label");
        }
        assert!(r.get("algoglyph.graph.compare-expansions").is_none(), "a join runs only inside a plan");
        let out = r.invoke(wf::RUN_ID, &run_example().to_string()).unwrap();
        assert_eq!(out["result"]["runs"][0]["cost"], 10.0);
        let e = r.invoke(wf::PLAN_ID, r#"{"intent":{"goal":"shortest_path","start":"A","target":"Z"},"input":{"kind":"fixture","id":"sample-map"}}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("invalid_input", "unknown_vertex"));
        assert_eq!(type_schema("ExpansionComparison"), schema_of::<runner::Comparison>());
    }

    #[test]
    fn a_step_names_the_entry_it_computes_and_every_named_entry_is_in_the_catalogue() {
        let r = Registry::builtin();
        let of = |id: &str| r.get(id).unwrap().descriptor().catalogue;
        assert_eq!(of("algoglyph.graph.dijkstra"), ["dijkstra"]);
        assert_eq!(of("algoglyph.graph.astar"), ["a-star-search"]);
        assert!(of("algoglyph.graph.import-csv").is_empty());
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
        for (step, entry) in ENTRIES {
            assert!(r.get(step).is_some(), "{step} is served");
            let files = [format!("algorithms/{entry}/README.md"), format!("catalogue/entries/{entry}.md")];
            assert!(files.iter().any(|f| root.join(f).is_file()), "{entry} is an entry");
        }
    }

    /// One valid input of each source kind, the sample map's edges every time.
    fn source(kind: &str) -> Value {
        let csv = wf::catalogue::FIXTURES[0].1;
        match kind {
            "fixture" => json!({ "kind": "fixture", "id": "sample-map" }),
            "csv" => json!({ "kind": "csv", "text": csv }),
            _ => {
                let edges: Vec<Value> = csv
                    .lines()
                    .skip(1)
                    .map(|l| {
                        let f: Vec<&str> = l.split(',').collect();
                        json!({ "from": f[0], "to": f[1], "cost": f[2].parse::<f64>().expect("a cost") })
                    })
                    .collect();
                json!({ "kind": "graph", "graph": { "edges": edges } })
            }
        }
    }

    /// #60: every `input.kind` a step's schema offers is accepted, called exactly as the schema
    /// allows; every kind it does not offer is refused as a port type mismatch.
    #[test]
    fn a_step_schema_offers_exactly_the_input_kinds_the_step_accepts() {
        let r = Registry::builtin();
        let f = &wf::catalogue().fixtures[0];
        let all: Vec<&str> = planner::SOURCE_TYPES.iter().map(|(k, _)| *k).collect();
        let mut steps = 0;
        for d in r.descriptors().into_iter().filter(|d| d.id.starts_with("algoglyph.graph.")) {
            steps += 1;
            let offered: Vec<&str> = d.input_schema["$defs"]["InputSource"]["oneOf"]
                .as_array()
                .unwrap()
                .iter()
                .map(|x| x["properties"]["kind"]["const"].as_str().unwrap())
                .collect();
            assert!(!offered.is_empty(), "{} offers no input kind", d.id);
            let params = if d.rules["step"]["params"].as_array().is_some_and(|p| !p.is_empty()) {
                json!({ "start": f.start, "target": f.target })
            } else {
                json!({})
            };
            for kind in &all {
                let req = json!({ "input": source(kind), "params": params }).to_string();
                match (offered.contains(kind), r.invoke(&d.id, &req)) {
                    (true, Ok(_)) => {}
                    (true, Err(e)) => panic!("{} offers input.kind {kind} and refuses it: {e}", d.id),
                    (false, Ok(_)) => panic!("{} accepts input.kind {kind} and does not offer it", d.id),
                    (false, Err(e)) => assert_eq!(e.reason, "port_type_mismatch", "{} {kind}: {e}", d.id),
                }
            }
        }
        assert_eq!(steps, 3, "import-csv, dijkstra and astar run alone");
        let dijkstra = r.get("algoglyph.graph.dijkstra").unwrap().descriptor();
        assert!(dijkstra.summary.contains("Reads a WeightedDigraph"), "{}", dijkstra.summary);
        let csv = json!({ "input": source("csv"), "params": { "start": f.start, "target": f.target } });
        let e = r.invoke("algoglyph.graph.dijkstra", &csv.to_string()).unwrap_err();
        assert_eq!(e.message, "Dijkstra reads a WeightedDigraph, which input.kind \"graph\" provides; this input is an EdgeTable");
        let import = r.get("algoglyph.graph.import-csv").unwrap().descriptor();
        assert!(import.summary.contains("Reads an EdgeTable"), "{}", import.summary);
    }
}
