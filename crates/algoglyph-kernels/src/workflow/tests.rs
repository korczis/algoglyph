//! The workflow's regression tests. Reference values come from outside the code under test: a
//! brute-force enumeration of every simple path written here, and the fixture's declared optimum
//! (which test/workflow.test.ts checks again with Floyd–Warshall).
use std::collections::BTreeMap;

use super::catalogue::{catalogue, Catalogue, FIXTURES};
use super::digraph::{Digraph, TypedGraph};
use super::intent::{HeuristicChoice, Intent};
use super::planner::{plan, InputSource, Plan, PlanRequest, PortRef};
use super::runner::{edge, execute, run, run_step, validate, Datum, RunRequest, StepRequest};
use super::*;

const FIX: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/fixtures/workflow");

fn intent(compare: bool) -> Intent {
    Intent {
        goal: "shortest_path".into(),
        start: "A".into(),
        target: "B".into(),
        compare_expansions: compare,
        heuristic: HeuristicChoice::Auto,
    }
}

fn fixture() -> InputSource {
    InputSource::Fixture {
        id: "sample-map".into(),
    }
}

fn planned(intent: Intent, input: InputSource) -> Plan {
    plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent,
            input,
        },
    )
    .unwrap()
}

fn ran(p: &Plan, input: InputSource) -> RunResult {
    run(
        catalogue(),
        &RunRequest {
            contract_version: 1,
            plan: p.clone(),
            input,
        },
    )
    .unwrap()
}

fn steps(p: &Plan) -> Vec<&str> {
    p.nodes.iter().map(|n| n.step.as_str()).collect()
}

fn bindings(p: &Plan) -> Vec<String> {
    p.edges
        .iter()
        .map(|e| {
            format!(
                "{}.{}>{}.{}",
                e.from.node, e.from.port, e.to.node, e.to.port
            )
        })
        .collect()
}

/// The cheapest simple path by enumerating every one: exponential, and independent of the heap.
fn brute_force(rows: &[(&str, &str, f64)], from: &str, to: &str) -> Option<f64> {
    fn go(
        rows: &[(&str, &str, f64)],
        at: &str,
        to: &str,
        seen: &mut Vec<String>,
        cost: f64,
        best: &mut Option<f64>,
    ) {
        if at == to {
            *best = Some(best.map_or(cost, |b: f64| b.min(cost)));
            return;
        }
        for (a, b, c) in rows {
            if *a == at && !seen.iter().any(|s| s == b) {
                seen.push(b.to_string());
                go(rows, b, to, seen, cost + c, best);
                seen.pop();
            }
        }
    }
    let mut best = None;
    go(rows, from, to, &mut vec![from.to_string()], 0.0, &mut best);
    best
}

fn fixture_rows() -> Vec<(&'static str, &'static str, f64)> {
    FIXTURES[0]
        .1
        .lines()
        .skip(1)
        .map(|l| {
            let f: Vec<&str> = l.split(',').collect();
            (f[0], f[1], f[2].parse().unwrap())
        })
        .collect()
}

fn typed(rows: &[(&str, &str, f64)]) -> TypedGraph {
    TypedGraph {
        edges: rows.iter().map(|(a, b, c)| edge(a, b, *c)).collect(),
        coordinates: BTreeMap::new(),
    }
}

#[test]
fn the_catalogue_passes_its_gate_and_the_gate_refuses_either_side_alone() {
    let cat = catalogue();
    assert!(cat.check(&runner::executor_names(), &FIXTURES).is_ok());
    let mut names = runner::executor_names();
    names.retain(|n| *n != "graph.astar");
    assert!(cat
        .check(&names, &FIXTURES)
        .unwrap_err()
        .contains("does not register"));
    let mut names = runner::executor_names();
    names.push("graph.orphan");
    assert!(cat
        .check(&names, &FIXTURES)
        .unwrap_err()
        .contains("no step declares it"));
    let mut bad = cat.clone();
    bad.fixtures[0].sha256 = "0".repeat(64);
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("do not hash"));
    assert!(cat
        .check(&runner::executor_names(), &[])
        .unwrap_err()
        .contains("no bytes"));
    assert!(cat
        .check(&runner::executor_names(), &[FIXTURES[0], ("stray", "")])
        .unwrap_err()
        .contains("no declaration"));
    let mut bad = cat.clone();
    let twice = bad.steps[0].clone();
    bad.steps.push(twice);
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("twice"));
    let mut bad = cat.clone();
    bad.steps[0].outputs[0].type_id = "Nothing".into();
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("undeclared type"));
    let mut bad = cat.clone();
    let out = bad.steps[0].outputs[0].clone();
    bad.steps[0].outputs.push(out);
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("exactly one"));
    let mut bad = cat.clone();
    bad.steps[0].inputs[0].min = 0;
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("min 0"));
    let mut bad = cat.clone();
    bad.steps[1].params[0].kind = "colour".into();
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("not supported"));
    let mut bad = cat.clone();
    bad.goals[0].result = "Nothing".into();
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("goal"));
    let mut bad = cat.clone();
    bad.examples[0].fixture = "none".into();
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("example"));
    let mut bad = cat.clone();
    bad.schema = "x".into();
    assert!(bad
        .check(&runner::executor_names(), &FIXTURES)
        .unwrap_err()
        .contains("schema"));
    assert_eq!(
        revision(),
        sha256::hex(catalogue::CATALOGUE_JSON.as_bytes())
    );
}

#[test]
fn direct_choice_a_typed_graph_and_one_search_is_one_node_with_the_optimal_cost() {
    // (1): a ready typed graph and the cheapest path: one node, no adapter
    let rows = fixture_rows();
    let p = planned(
        intent(false),
        InputSource::Graph {
            graph: typed(&rows),
        },
    );
    assert_eq!(steps(&p), ["algoglyph.graph.dijkstra"]);
    assert_eq!(bindings(&p), ["input.data>dijkstra.graph"]);
    let r = ran(
        &p,
        InputSource::Graph {
            graph: typed(&rows),
        },
    );
    assert_eq!(r.result_type, "PathResult");
    let want = brute_force(&rows, "A", "B").unwrap();
    assert_eq!(r.result["cost"].as_f64(), Some(want));
    assert_eq!(
        want,
        catalogue().fixture("sample-map").unwrap().optimal_cost
    );
    assert_eq!(
        r.result["path"],
        serde_json::json!(["A", "C", "D", "E", "B"])
    );
    assert_eq!(p.decisions.last().unwrap().code, "baseline_search");
}

#[test]
fn an_adapter_csv_and_the_same_intent_adds_the_import() {
    // (2): the same intent over CSV gains the adapter in front
    let p = planned(intent(false), fixture());
    assert_eq!(
        steps(&p),
        ["algoglyph.graph.import-csv", "algoglyph.graph.dijkstra"]
    );
    assert_eq!(
        bindings(&p),
        [
            "input.data>import-csv.table",
            "import-csv.graph>dijkstra.graph"
        ]
    );
    assert!(p.decisions.iter().any(|d| d.code == "adapter"));
    assert!(p.decisions[0]
        .text
        .starts_with("Every row of the table is a directed edge"));
    let r = ran(&p, fixture());
    assert_eq!(r.nodes.len(), 2);
    assert_eq!(r.result["cost"], 10.0);
}

#[test]
fn composition_compare_shares_one_import_and_two_real_runs() {
    // (3): compare over CSV: one import, two branches, the join; the same graph to both
    let p = planned(intent(true), fixture());
    assert_eq!(
        steps(&p),
        [
            "algoglyph.graph.import-csv",
            "algoglyph.graph.astar",
            "algoglyph.graph.dijkstra",
            "algoglyph.graph.compare-expansions"
        ]
    );
    assert_eq!(
        bindings(&p),
        [
            "input.data>import-csv.table",
            "import-csv.graph>astar.graph",
            "import-csv.graph>dijkstra.graph",
            "import-csv.graph>compare-expansions.graph",
            "dijkstra.path>compare-expansions.runs",
            "astar.path>compare-expansions.runs",
        ]
    );
    assert_eq!(p.node("astar").unwrap().label, "A* · h = 0");
    assert_eq!(p.node("astar").unwrap().params["heuristic"], "zero");
    let h = p
        .decisions
        .iter()
        .find(|d| d.node.as_deref() == Some("astar"))
        .unwrap();
    assert_eq!(h.code, "no_admissible_heuristic");
    assert!(
        h.text.starts_with("The input carries no coordinates"),
        "{}",
        h.text
    );
    let r = ran(&p, fixture());
    let c = &r.result;
    assert_eq!(r.result_type, "ExpansionComparison");
    assert_eq!(
        (
            c["same_input"].as_bool(),
            c["all_valid"].as_bool(),
            c["same_cost"].as_bool()
        ),
        (Some(true), Some(true), Some(true))
    );
    let want = brute_force(&fixture_rows(), "A", "B").unwrap();
    for run in c["runs"].as_array().unwrap() {
        assert_eq!(run["cost"].as_f64(), Some(want));
    }
    // h = 0 orders the queue by g alone, exactly as Dijkstra: the same expansions, measured
    let e: Vec<u64> = c["runs"]
        .as_array()
        .unwrap()
        .iter()
        .map(|r| r["expansions"].as_u64().unwrap())
        .collect();
    assert_eq!(e[0], e[1]);
    assert_eq!(c["expansion_spread"], 0);
    // each node's output is the value its successors read
    assert_eq!(
        r.nodes.iter().map(|n| n.id.as_str()).collect::<Vec<_>>(),
        p.order
    );
}

#[test]
fn the_same_intent_and_input_plan_to_the_same_identity() {
    // (3 of the brief's list): stable on re-planning, and changed by what it depends on
    let a = planned(intent(true), fixture());
    let b = planned(
        intent(true),
        InputSource::Csv {
            text: FIXTURES[0].1.into(),
        },
    );
    assert_eq!(a.identity, planned(intent(true), fixture()).identity);
    assert_eq!(a.identity, a.content_identity());
    assert_ne!(
        a.identity, b.identity,
        "the input's kind is part of the plan"
    );
    assert_eq!(
        b.identity,
        planned(
            intent(true),
            InputSource::Csv {
                text: FIXTURES[0].1.into()
            }
        )
        .identity
    );
    assert_ne!(a.identity, planned(intent(false), fixture()).identity);
    let mut other = intent(true);
    other.target = "F".into();
    assert_ne!(a.identity, planned(other, fixture()).identity);
    // a run of the fixture's plan on the same bytes given as CSV text is the same input
    assert!(run(
        catalogue(),
        &RunRequest {
            contract_version: 1,
            plan: a.clone(),
            input: InputSource::Csv {
                text: FIXTURES[0].1.into()
            }
        }
    )
    .is_ok());
}

fn refused(p: &Plan) -> (Reason, String, String) {
    let e = validate(catalogue(), p).err().expect("refused");
    (e.reason, e.field.unwrap_or_default(), e.message)
}

fn resealed(mut p: Plan) -> Plan {
    p.identity = p.content_identity();
    p
}

#[test]
fn a_cycle_and_an_incompatible_port_are_refused_by_name() {
    // (4): a cycle, through a step that reads a path and gives a graph (declared only here)
    let p = planned(intent(true), fixture());
    let mut cat = catalogue().clone();
    // a step whose output feeds back is declared only in a test catalogue: path → graph
    let mut back = cat.step("algoglyph.graph.import-csv").unwrap().clone();
    back.id = "algoglyph.test.back".into();
    back.inputs[0].type_id = "PathResult".into();
    back.inputs[0].id = "path".into();
    cat.steps.push(back);
    let mut cyc = p.clone();
    cyc.nodes.push(super::planner::PlanNode {
        id: "back".into(),
        step: "algoglyph.test.back".into(),
        version: 1,
        label: "CSV → graph".into(),
        params: BTreeMap::new(),
    });
    cyc.edges.push(super::planner::Binding {
        from: PortRef {
            node: "dijkstra".into(),
            port: "path".into(),
        },
        to: PortRef {
            node: "back".into(),
            port: "path".into(),
        },
        type_id: "PathResult".into(),
    });
    let at = cyc
        .edges
        .iter()
        .position(|e| e.to.node == "dijkstra")
        .unwrap();
    cyc.edges[at].from = PortRef {
        node: "back".into(),
        port: "graph".into(),
    };
    let e = validate(&cat, &resealed(cyc)).err().unwrap();
    assert_eq!(e.reason, Reason::Cycle);
    assert_eq!(
        e.message,
        "a cycle dijkstra → back → dijkstra: a step cannot depend on its own result"
    );

    // an incompatible port: the CSV bound straight into a search
    let mut wrong = p.clone();
    let at = wrong
        .edges
        .iter()
        .position(|e| e.to.node == "dijkstra")
        .unwrap();
    wrong.edges[at].from = PortRef {
        node: "input".into(),
        port: "data".into(),
    };
    wrong.edges[at].type_id = "EdgeTable".into();
    let (reason, field, msg) = refused(&resealed(wrong));
    assert_eq!(
        (reason, field.as_str()),
        (
            Reason::PortTypeMismatch,
            format!("plan.edges[{at}]").as_str()
        )
    );
    assert_eq!(msg, "input.data → dijkstra.graph: Dijkstra (node dijkstra) reads a WeightedDigraph on graph, and EdgeTable cannot feed it");
}

#[test]
fn a_negative_weight_is_refused_before_dijkstra_runs() {
    // (4): at planning, from the data; and again right before the node
    let csv = "from,to,cost\nA,C,2\nC,B,-3\nA,B,9\n";
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: intent(false),
            input: InputSource::Csv { text: csv.into() },
        },
    )
    .unwrap_err();
    assert_eq!(
        (e.code, e.reason, e.field.as_deref()),
        (
            ErrorCode::InvalidInput,
            Reason::MissingPrecondition,
            Some("input")
        )
    );
    assert!(
        e.message.contains(
            "Dijkstra (node dijkstra) needs nonnegative_weights, but line 3 (C → B) costs -3"
        ),
        "{}",
        e.message
    );
    assert!(e.message.ends_with("Nothing ran."));
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: intent(true),
            input: InputSource::Csv { text: csv.into() },
        },
    )
    .unwrap_err();
    assert!(
        e.message
            .starts_with("Comparing needs two applicable searches"),
        "{}",
        e.message
    );

    // a valid plan executed on a graph with a negative edge: the check before the node refuses,
    // and no executor runs (none counted)
    let p = planned(intent(false), fixture());
    let v = validate(catalogue(), &p).unwrap();
    let before = runner::CALLS.with(|c| c.get());
    let e = execute(
        catalogue(),
        &p,
        &v.order,
        Datum::Table {
            text: csv.into(),
            sha256: String::new(),
            rows: 3,
        },
    )
    .unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::MissingPrecondition, Some("nodes.dijkstra"))
    );
    assert_eq!(e.message, "Dijkstra (node dijkstra) needs nonnegative_weights, but line 3 (C → B) costs -3; it did not run");
    assert_eq!(
        runner::CALLS.with(|c| c.get()) - before,
        1,
        "only the import ran"
    );
}

#[test]
fn an_informed_heuristic_only_when_the_input_proves_it() {
    // on CSV, asking for one is refused with the data it needs
    let mut ask = intent(true);
    ask.heuristic = HeuristicChoice::Informed;
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: ask.clone(),
            input: fixture(),
        },
    )
    .unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::MissingPrecondition, Some("intent.heuristic"))
    );
    assert!(
        e.message
            .contains("needs euclidean_admissible: coordinates [x, y] for every vertex"),
        "{}",
        e.message
    );
    assert!(e.message.contains("the input carries no coordinates"));

    // a typed graph whose costs are at least the distances: auto chooses the estimate
    let mut g = typed(&[
        ("S", "M", 1.0),
        ("M", "G", 1.0),
        ("S", "X", 1.0),
        ("X", "Y", 1.0),
    ]);
    g.coordinates = [
        ("S", [0.0, 0.0]),
        ("M", [1.0, 0.0]),
        ("G", [2.0, 0.0]),
        ("X", [-1.0, 0.0]),
        ("Y", [-1.0, 1.0]),
    ]
    .iter()
    .map(|(k, v)| (k.to_string(), *v))
    .collect();
    let mut i = Intent {
        goal: "shortest_path".into(),
        start: "S".into(),
        target: "G".into(),
        compare_expansions: false,
        heuristic: HeuristicChoice::Auto,
    };
    let p = planned(i.clone(), InputSource::Graph { graph: g.clone() });
    assert_eq!(steps(&p), ["algoglyph.graph.astar"]);
    assert_eq!(p.nodes[0].label, "A* · Euclidean distance");
    assert_eq!(p.decisions.last().unwrap().code, "informed_search");
    i.compare_expansions = true;
    let p = planned(i.clone(), InputSource::Graph { graph: g.clone() });
    let r = ran(&p, InputSource::Graph { graph: g.clone() });
    let runs = r.result["runs"].as_array().unwrap();
    assert_eq!(runs[0]["step"], "algoglyph.graph.dijkstra");
    assert!(runs[1]["expansions"].as_u64() < runs[0]["expansions"].as_u64());
    assert_eq!(r.result["fewest_expansions"], serde_json::json!(["astar"]));
    i.compare_expansions = false;
    i.heuristic = HeuristicChoice::Informed;
    assert_eq!(
        steps(&planned(i.clone(), InputSource::Graph { graph: g.clone() })),
        ["algoglyph.graph.astar"]
    );
    // h = 0 asked explicitly: A* with h = 0, the request named as the reason
    i.heuristic = HeuristicChoice::Zero;
    let p = planned(i, InputSource::Graph { graph: g });
    assert_eq!(
        (
            p.nodes[0].label.as_str(),
            p.decisions.last().unwrap().code.as_str()
        ),
        ("A* · h = 0", "heuristic_requested")
    );
}

#[test]
fn a_third_search_joins_through_the_catalogue_alone() {
    // the extensibility proof: a step with the same ports and a known result type is planned and
    // compared with no change to the planner, the runner or the page
    let mut cat: Catalogue = catalogue().clone();
    let mut third = cat.step("algoglyph.graph.astar").unwrap().clone();
    third.id = "algoglyph.graph.zz-third".into();
    third.label = "Third".into();
    cat.steps.push(third);
    let p = plan(
        &cat,
        &PlanRequest {
            contract_version: 1,
            intent: intent(true),
            input: fixture(),
        },
    )
    .unwrap();
    let runs: Vec<&str> = p
        .edges
        .iter()
        .filter(|e| e.to.port == "runs")
        .map(|e| e.from.node.as_str())
        .collect();
    assert_eq!(runs, ["dijkstra", "astar", "zz-third"]);
    let resolved = super::planner::resolve(&cat, &fixture()).unwrap();
    let order = super::planner::topo_order(&p.order, &p.edges).unwrap();
    let (_, out) = execute(
        &cat,
        &p,
        &order,
        Datum::Table {
            text: resolved.table.unwrap(),
            sha256: String::new(),
            rows: 0,
        },
    )
    .unwrap();
    let Datum::Comparison(c) = out else {
        panic!("a comparison")
    };
    assert_eq!(c.runs.len(), 3);
    assert_eq!(c.runs[2].label, "Third · h = 0");
}

#[test]
fn every_refusal_of_a_plan_names_its_field() {
    let p = planned(intent(true), fixture());
    let is = |p: Plan, reason: Reason| assert_eq!(refused(&p).0, reason, "{}", refused(&p).2);
    let mut x = p.clone();
    x.schema = "x/v9".into();
    is(x, Reason::UnsupportedVersion);
    let mut x = p.clone();
    x.rules_version = 9;
    is(x, Reason::UnsupportedVersion);
    let mut x = p.clone();
    x.catalogue_revision = "0".repeat(64);
    is(x, Reason::CatalogueRevision);
    let mut x = p.clone();
    x.nodes[1].id = "import-csv".into();
    is(resealed(x), Reason::DuplicateNode);
    let mut x = p.clone();
    x.nodes[1].id = "input".into();
    is(resealed(x), Reason::DuplicateNode);
    let mut x = p.clone();
    x.nodes[1].step = "algoglyph.graph.nothing".into();
    is(resealed(x), Reason::UnknownStep);
    let mut x = p.clone();
    x.nodes[1].version = 2;
    is(resealed(x), Reason::StepVersion);
    let mut x = p.clone();
    x.nodes[1].params.remove("start");
    is(resealed(x), Reason::InvalidParam);
    let mut x = p.clone();
    x.nodes[1].params.insert("heuristic".into(), "magic".into());
    is(resealed(x), Reason::InvalidParam);
    let mut x = p.clone();
    x.nodes[1].params.insert("colour".into(), "red".into());
    is(resealed(x), Reason::InvalidParam);
    let mut x = p.clone();
    x.nodes[1].params.insert("start".into(), String::new());
    is(resealed(x), Reason::InvalidParam);
    let mut x = p.clone();
    x.nodes[1].label = "Something else".into();
    is(resealed(x), Reason::InvalidParam);
    let mut x = p.clone();
    x.edges[1].from.port = "nope".into();
    is(resealed(x), Reason::UnknownPort);
    let mut x = p.clone();
    x.edges[1].to.port = "nope".into();
    is(resealed(x), Reason::UnknownPort);
    let mut x = p.clone();
    x.edges[1].type_id = "EdgeTable".into();
    is(resealed(x), Reason::PortTypeMismatch);
    let mut x = p.clone();
    let dup = x.edges[1].clone();
    x.edges.push(dup);
    is(resealed(x), Reason::InputTaken);
    let mut x = p.clone();
    x.edges
        .retain(|e| !(e.to.node == "compare-expansions" && e.from.node == "astar"));
    is(resealed(x), Reason::MissingBinding);
    let mut x = p.clone();
    x.result = PortRef {
        node: "dijkstra".into(),
        port: "path".into(),
    };
    is(resealed(x), Reason::UnknownPort);
    let mut x = p.clone();
    x.result = PortRef {
        node: "input".into(),
        port: "data".into(),
    };
    is(resealed(x), Reason::UnknownPort);
    let mut x = p.clone();
    x.order.reverse();
    is(x, Reason::IdentityMismatch);
}

#[test]
fn run_rechecks_the_input_and_reports_what_has_no_answer() {
    let p = planned(intent(false), fixture());
    let other = InputSource::Csv {
        text: "from,to,cost\nA,B,1\n".into(),
    };
    let e = run(
        catalogue(),
        &RunRequest {
            contract_version: 1,
            plan: p.clone(),
            input: other,
        },
    )
    .unwrap_err();
    assert_eq!(e.reason, Reason::InputMismatch);
    assert!(e.message.contains("plan again"));
    // an unreachable target is a result: no path, cost null; compared, no cost is the same
    let mut to_g = intent(true);
    to_g.target = "G".into();
    let r = ran(&planned(to_g, fixture()), fixture());
    assert_eq!(r.result["same_cost"], serde_json::Value::Null);
    assert_eq!(r.result["runs"][0]["status"], "no_path");
    assert_eq!(r.result["runs"][0]["valid"], true);
    // a vertex the input does not have, and a goal the catalogue does not declare
    let mut z = intent(false);
    z.start = "Z".into();
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: z,
            input: fixture(),
        },
    )
    .unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::UnknownVertex, Some("intent.start"))
    );
    assert!(e.message.contains("it has A, B, C, D, E, F, G"));
    let many: String = (0..20).map(|k| format!("v{k},v{},1\n", k + 1)).collect();
    let mut z = intent(false);
    z.target = "nowhere".into();
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: z,
            input: InputSource::Csv {
                text: format!("from,to,cost\n{many}"),
            },
        },
    )
    .unwrap_err();
    assert!(e.message.ends_with("…"));
    let mut g = intent(false);
    g.goal = "compare_expansions".into();
    assert_eq!(
        plan(
            catalogue(),
            &PlanRequest {
                contract_version: 1,
                intent: g,
                input: fixture()
            }
        )
        .unwrap_err()
        .reason,
        Reason::UnsupportedGoal
    );
    let e = plan(
        catalogue(),
        &PlanRequest {
            contract_version: 1,
            intent: intent(false),
            input: InputSource::Fixture { id: "x".into() },
        },
    )
    .unwrap_err();
    assert_eq!(e.reason, Reason::UnknownFixture);
    assert_eq!(
        plan(
            catalogue(),
            &PlanRequest {
                contract_version: 2,
                intent: intent(false),
                input: fixture()
            }
        )
        .unwrap_err()
        .reason,
        Reason::UnsupportedVersion
    );
}

#[test]
fn a_path_is_valid_only_on_the_graph_it_claims() {
    let g = Digraph::from_csv("from,to,cost\nA,B,2\nA,B,1\nB,C,3\n").unwrap();
    let p = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    assert!(runner::path_is_valid(&g, &p(&["A", "B", "C"]), Some(4.0)));
    assert!(!runner::path_is_valid(&g, &p(&["A", "B", "C"]), Some(5.0)));
    assert!(!runner::path_is_valid(&g, &p(&["A", "C"]), Some(4.0)));
    assert!(!runner::path_is_valid(&g, &[], Some(0.0)));
    assert!(runner::path_is_valid(&g, &[], None));
}

#[test]
fn every_step_runs_alone_through_the_same_checks() {
    let cat = catalogue();
    let req = |input: InputSource, params: &[(&str, &str)]| StepRequest {
        contract_version: 1,
        input,
        params: params
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect(),
    };
    let g = run_step(cat, "algoglyph.graph.import-csv", &req(fixture(), &[])).unwrap();
    assert_eq!(
        g["facts"],
        serde_json::json!([
            "directed",
            "finite_weights",
            "no_geometry",
            "nonnegative_weights"
        ])
    );
    let graph = InputSource::Graph {
        graph: typed(&fixture_rows()),
    };
    let d = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(graph.clone(), &[("start", "A"), ("target", "B")]),
    )
    .unwrap();
    let a = run_step(
        cat,
        "algoglyph.graph.astar",
        &req(graph.clone(), &[("start", "A"), ("target", "B")]),
    )
    .unwrap();
    assert_eq!(
        (
            d["cost"].as_f64(),
            a["cost"].as_f64(),
            a["heuristic"].as_str()
        ),
        (Some(10.0), Some(10.0), Some("zero"))
    );
    assert_eq!(d["expansions"], a["expansions"]);
    let e = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(fixture(), &[("start", "A"), ("target", "B")]),
    )
    .unwrap_err();
    assert_eq!(e.reason, Reason::PortTypeMismatch);
    let e = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(graph.clone(), &[("start", "A")]),
    )
    .unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidParam, Some("params.target"))
    );
    let e = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(graph.clone(), &[("start", "A"), ("target", "Q")]),
    )
    .unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::UnknownVertex, Some("nodes.step.params.target"))
    );
    let e = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(
            graph.clone(),
            &[("start", "A"), ("target", "B"), ("x", "1")],
        ),
    )
    .unwrap_err();
    assert_eq!(e.reason, Reason::InvalidParam);
    let e = run_step(
        cat,
        "algoglyph.graph.astar",
        &req(
            graph.clone(),
            &[("start", "A"), ("target", "B"), ("heuristic", "euclidean")],
        ),
    )
    .unwrap_err();
    assert_eq!(
        e.reason,
        Reason::MissingPrecondition,
        "the informed option needs its fact, alone too"
    );
    let neg = InputSource::Graph {
        graph: typed(&[("A", "B", -1.0)]),
    };
    let e = run_step(
        cat,
        "algoglyph.graph.dijkstra",
        &req(neg, &[("start", "A"), ("target", "B")]),
    )
    .unwrap_err();
    assert_eq!(e.message, "Dijkstra (node step) needs nonnegative_weights, but edges[0] (A → B) costs -1; it did not run");
    assert_eq!(
        run_step(
            cat,
            "algoglyph.graph.compare-expansions",
            &req(graph.clone(), &[])
        )
        .unwrap_err()
        .reason,
        Reason::MissingBinding
    );
    assert_eq!(
        run_step(cat, "nope", &req(graph.clone(), &[]))
            .unwrap_err()
            .reason,
        Reason::UnknownStep
    );
    assert_eq!(
        run_step(
            cat,
            "nope",
            &StepRequest {
                contract_version: 3,
                ..req(graph, &[])
            }
        )
        .unwrap_err()
        .reason,
        Reason::UnsupportedVersion
    );
}

#[test]
fn search_ranks_steps_and_every_entry_point_answers_an_envelope() {
    let all = search(&SearchRequest {
        contract_version: 1,
        query: String::new(),
    })
    .unwrap();
    assert_eq!(all.hits.len(), catalogue().steps.len());
    assert_eq!(all.catalogue_revision, revision());
    let q = search(&SearchRequest {
        contract_version: 1,
        query: "heuristic A*".into(),
    })
    .unwrap();
    assert_eq!(q.hits[0].id, "algoglyph.graph.astar");
    assert!(search(&SearchRequest {
        contract_version: 7,
        query: String::new()
    })
    .is_err());
    assert!(respond("search", "{}").starts_with(r#"{"ok":true"#));
    assert!(respond("interpret", r#"{"text":"z A do B"}"#).contains("\"ambiguous\""));
    assert!(respond("plan", "nope").contains("malformed_request"));
    assert!(respond("run", "{}").contains("malformed_request"));
    assert!(respond_search(&[0xFF], 1).contains("malformed_request"));
    assert!(respond_interpret(b"{}", 2).contains("malformed_request"));
    assert!(respond_plan(&[], MAX_REQUEST_BYTES + 1).contains("request_too_large"));
    assert!(respond_run(b"{}", 2).contains("malformed_request"));
    assert!(handle_step(
        "algoglyph.graph.import-csv",
        r#"{"input":{"kind":"fixture","id":"sample-map"}}"#
    )
    .is_ok());
    for r in Reason::ALL {
        assert_eq!(ContractError::new(r, None, "").code, r.code());
    }
}

/// Review of #19: a run's record (what the page exports) carries no reader rows and no vertex
/// name beyond the answer's path and endpoints.
#[test]
fn a_run_reports_the_graph_by_digest_and_counts_never_its_rows() {
    let csv = "from,to,cost\nPraha,Jihlava,130\nJihlava,Brno,90\nOstrava,Olomouc,95\n";
    let input = InputSource::Csv { text: csv.into() };
    let p = planned(
        Intent {
            start: "Praha".into(),
            target: "Brno".into(),
            ..intent(true)
        },
        input.clone(),
    );
    let r = ran(&p, input);
    let text = serde_json::to_string(&r).unwrap() + &serde_json::to_string(&p).unwrap();
    for leak in ["Ostrava", "Olomouc", "Praha,Jihlava", "\"from\":\"Praha\""] {
        assert!(!text.contains(leak), "the run or plan carries {leak}");
    }
    fn numbers(v: &serde_json::Value, out: &mut Vec<f64>) {
        match v {
            serde_json::Value::Number(n) => out.push(n.as_f64().unwrap()),
            serde_json::Value::Array(a) => a.iter().for_each(|x| numbers(x, out)),
            serde_json::Value::Object(o) => o.values().for_each(|x| numbers(x, out)),
            _ => {}
        }
    }
    let mut seen = Vec::new();
    numbers(&serde_json::to_value(&r).unwrap(), &mut seen);
    assert!(
        !seen.contains(&95.0) && !seen.contains(&130.0),
        "a row's cost is in the run: {seen:?}"
    );
    let g = &r.nodes[0].outputs["graph"];
    assert_eq!(
        (g["vertices"].as_u64(), g["edges"].as_u64()),
        (Some(5), Some(3))
    );
    assert_eq!(g["sha256"], serde_json::json!(p.input.sha256));
    assert_eq!(
        r.result["runs"][0]["path"],
        serde_json::json!(["Praha", "Jihlava", "Brno"])
    );
}

/// Review of #19: costs whose sum is not finite gave a silent "no path"; they are refused at
/// import, naming the line.
#[test]
fn a_cost_past_the_bound_is_refused_where_it_is_read() {
    let e = Digraph::from_csv("from,to,cost\nA,B,1e308\nB,C,1e308\n").unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidCsv, Some("line 2, cost"))
    );
    assert!(
        e.message
            .starts_with("line 2 (A → B) costs 1e308; a cost is at most 1e15"),
        "{}",
        e.message
    );
    assert!(Digraph::from_csv("from,to,cost\nA,B,-1e15\n").is_ok());
    let e = Digraph::from_typed(&typed(&[("A", "B", 2e15)])).unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidGraph, Some("graph.edges[0]"))
    );
}

/// Review of #19: the digest is of the text after a leading BOM is dropped and CRLF becomes LF,
/// so a file saved anywhere reproduces its plan; a BOM before a comment no longer hides the header.
#[test]
fn an_edge_table_is_named_by_its_normalised_text() {
    let plain = Digraph::from_csv("from,to,cost\nA,B,1\n").unwrap();
    let saved = Digraph::from_csv("\u{feff}from,to,cost\r\nA,B,1\r\n").unwrap();
    assert_eq!(plain.source, saved.source);
    assert_eq!(plain.source, sha256::hex(b"from,to,cost\nA,B,1\n"));
    assert!(Digraph::from_csv("\u{feff}# a map\nfrom,to,cost\nA,B,1\n").is_ok());
}

/// Review of #19: an estimate the executor does not know is refused, never run as h = 0.
#[test]
fn a_star_refuses_an_estimate_it_does_not_know() {
    let cat = catalogue();
    let step = cat.step("algoglyph.graph.astar").unwrap();
    let g = Digraph::from_typed(&typed(&fixture_rows())).unwrap();
    let mut node = planned(intent(true), fixture())
        .node("astar")
        .unwrap()
        .clone();
    let inputs: runner::Inputs = [(
        "graph".to_string(),
        vec![("import-csv".to_string(), Datum::Graph(g))],
    )]
    .into_iter()
    .collect();
    assert!(runner::exec_astar(step, &node, &inputs).is_ok());
    node.params.insert("heuristic".into(), "manhattan".into());
    let e = runner::exec_astar(step, &node, &inputs).unwrap_err();
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidParam, Some("nodes.astar.params.heuristic"))
    );
}

/// Review of #19: a shared plan cannot misstate what it runs, even with its identity redone.
#[test]
fn a_plan_that_misstates_what_it_runs_is_refused() {
    let base = planned(intent(true), fixture());
    let refused = |mut p: Plan| {
        p.identity = p.content_identity();
        run(
            catalogue(),
            &RunRequest {
                contract_version: 1,
                plan: p,
                input: fixture(),
            },
        )
        .unwrap_err()
    };
    let mut p = base.clone();
    p.order.swap(1, 2);
    let e = refused(p);
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidPlan, Some("plan.order"))
    );
    let mut p = base.clone();
    p.nodes
        .iter_mut()
        .find(|n| n.id == "dijkstra")
        .unwrap()
        .params
        .insert("target".into(), "F".into());
    let e = refused(p);
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidPlan, Some("nodes.dijkstra.params.target"))
    );
    assert_eq!(
        e.message,
        "node dijkstra searches with target 'F', but the intent's target is 'B'"
    );
    let mut p = base.clone();
    p.input.facts.push("euclidean_admissible".into());
    let e = refused(p);
    assert_eq!(
        (e.reason, e.field.as_deref()),
        (Reason::InvalidPlan, Some("plan.input"))
    );
    let mut p = base;
    p.input.vertices += 1;
    assert_eq!(refused(p).reason, Reason::InvalidPlan);
}

fn reference(name: &str) -> String {
    std::fs::read_to_string(format!("{FIX}/{name}")).unwrap()
}

/// The run request of a planned reference: the plan answered, with the request's input.
fn run_request(plan_request: &str) -> String {
    let req: serde_json::Value = serde_json::from_str(plan_request).unwrap();
    let plan: serde_json::Value =
        serde_json::from_str::<serde_json::Value>(&respond("plan", plan_request)).unwrap()
            ["result"]
            .clone();
    serde_json::json!({ "plan": plan, "input": req["input"] }).to_string()
}

#[test]
fn the_reference_outputs_are_the_committed_ones() {
    for name in ["path", "compare"] {
        let req = reference(&format!("{name}.request.json"));
        assert_eq!(
            respond("plan", &req) + "\n",
            reference(&format!("{name}.plan.json")),
            "{name}: plan"
        );
        assert_eq!(
            respond("run", &run_request(&req)) + "\n",
            reference(&format!("{name}.run.json")),
            "{name}: run"
        );
    }
}

#[test]
#[ignore = "writes the fixtures; run with --ignored after changing the workflow (just workflow-fixtures)"]
fn write_fixtures() {
    for name in ["path", "compare"] {
        let req = reference(&format!("{name}.request.json"));
        std::fs::write(
            format!("{FIX}/{name}.plan.json"),
            respond("plan", &req) + "\n",
        )
        .unwrap();
        std::fs::write(
            format!("{FIX}/{name}.run.json"),
            respond("run", &run_request(&req)) + "\n",
        )
        .unwrap();
    }
}
