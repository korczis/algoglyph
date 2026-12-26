//! `algoglyph.lab.shortest-paths`: Dijkstra, Bellman–Ford, one pass over a directed acyclic graph and
//! Floyd–Warshall on the same graph. All are the entries' own algorithm packages, run unedited through
//! the registry. The input is that of the package for acyclic graphs, the pickiest of them about the
//! graph; Dijkstra's reads named vertices and ends at a target, so it gets a target nothing reaches
//! and settles every vertex it can.
use std::sync::Arc;

use serde::Serialize;
use serde_json::{json, Value};

use super::{answer, lab, origin, refuse, LabResult, Member, Run, Status, CONTRACT_VERSION};
use crate::{schema_of, Capability, Descriptor, Example, InvokeError, Registry};

pub const CAPABILITY_ID: &str = "algoglyph.lab.shortest-paths";
const LAB: &str = "shortest-paths";
const ACYCLIC: &str = "dag-shortest-paths";
const DIJKSTRA: &str = "dijkstra";
const BELLMAN_FORD: &str = "bellman-ford";
const FLOYD_WARSHALL: &str = "floyd-warshall";
/// The target of Dijkstra's run: the tail of one more edge, into the source, so nothing reaches it.
const NOWHERE: &str = "nowhere";
const WORK: &str = "distances written: each one set for the first time or lowered, the source's own 0 not counted";

const RULES: &[(&str, &str)] = &[
    ("graph", "one directed graph without a cycle; every package reads its edges in the given order"),
    ("kernels", "each entry's own algorithm package runs unedited; Dijkstra's gets a target nothing reaches, so that it settles every vertex the source reaches"),
    ("work", WORK),
    ("all_pairs", "Floyd-Warshall answers for every source at once, so its work counts the distances of all pairs; the distances shown are its row of the source"),
    ("negative_weights", "Dijkstra's method needs weights from 0 up; with a negative weight its run is unsupported and not ranked"),
];

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "WeightedGraph")]
struct Input {
    vertices: u64,
    edges: u64,
    /// The vertices the source reaches, itself included.
    reached: u64,
    /// The least weight of an edge; null without edges.
    least_weight: Option<i64>,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "PathMeasures")]
struct Measures {
    /// The distance of each vertex from the source, null where there is no path; empty when the run
    /// is unsupported.
    distances: Vec<Option<i64>>,
    /// Whether the work covers every source, not only the one asked for.
    all_pairs: bool,
}

pub struct ShortestPaths {
    acyclic: Arc<dyn Capability>,
    dijkstra: Arc<dyn Capability>,
    bellman_ford: Arc<dyn Capability>,
    floyd_warshall: Arc<dyn Capability>,
}

/// A request the package for acyclic graphs has accepted.
#[derive(serde::Deserialize)]
struct Graph {
    vertices: usize,
    source: usize,
    edges: Vec<(usize, usize, i64)>,
}

fn count(v: &Value) -> u64 {
    v.as_u64().expect("the package answers a count")
}

fn distances(v: &Value) -> Vec<Option<i64>> {
    serde_json::from_value(v.clone()).expect("the package answers a distance or null per vertex")
}

fn run(entry: &str, work: u64, distances: Vec<Option<i64>>) -> Run<Measures> {
    let m = member(entry);
    Run::of(m, Status::Finished, work, Measures { distances, all_pairs: entry == FLOYD_WARSHALL })
}

fn member(entry: &str) -> &'static Member {
    lab(LAB).members.iter().find(|m| m.entry == entry).unwrap_or_else(|| panic!("the lab has no entry '{entry}'"))
}

impl ShortestPaths {
    /// The lab over the four packages `r` already holds.
    pub fn new(r: &Registry) -> Self {
        let package = |name: &str| {
            let id = format!("{}{name}", crate::script::BUILTIN_PREFIX);
            r.shared(&id).unwrap_or_else(|| panic!("no package '{id}'")).clone()
        };
        ShortestPaths {
            acyclic: package(ACYCLIC),
            dijkstra: package(DIJKSTRA),
            bellman_ford: package(BELLMAN_FORD),
            floyd_warshall: package(FLOYD_WARSHALL),
        }
    }

    /// The most vertices and edges, those of the package that takes the fewest: the matrix's own schema.
    fn most(&self) -> (usize, usize) {
        let schema = self.floyd_warshall.descriptor().input_schema;
        let of = |field: &str, bound: &str| {
            schema["properties"][field][bound].as_u64().expect("the package bounds its graph") as usize
        };
        (of("vertices", "maximum"), of("edges", "maxItems"))
    }

    fn dijkstra(&self, g: &Graph, least: Option<i64>) -> Result<Run<Measures>, InvokeError> {
        if let Some(w) = least.filter(|w| *w < 0) {
            let mut r = run(DIJKSTRA, 0, Vec::new());
            r.status = Status::Unsupported;
            r.note = Some(format!("an edge has the weight {w}; Dijkstra's method needs weights from 0 up"));
            return Ok(r);
        }
        let name = |v: usize| v.to_string();
        let mut edges: Vec<Value> =
            g.edges.iter().map(|(u, v, w)| json!({ "from": name(*u), "to": name(*v), "cost": w })).collect();
        edges.push(json!({ "from": NOWHERE, "to": name(g.source), "cost": 0 }));
        let out = self.dijkstra.invoke(&json!({ "edges": edges, "start": name(g.source), "target": NOWHERE }).to_string())?;
        let mut at = vec![None; g.vertices];
        for s in out["settled"].as_array().expect("the package lists what it settled") {
            let v: usize = s["vertex"].as_str().and_then(|v| v.parse().ok()).expect("a vertex keeps its name");
            // sums of whole weights: exact in a float
            at[v] = s["cost"].as_f64().map(|c| c as i64);
        }
        Ok(run(DIJKSTRA, count(&out["pushed"]) - 1, at))
    }

    fn floyd_warshall(&self, g: &Graph) -> Result<Run<Measures>, InvokeError> {
        let out = self.floyd_warshall.invoke(&json!({ "vertices": g.vertices, "edges": g.edges }).to_string())?;
        // its first round enters the edges
        let written: u64 = out["improved_by_round"].as_array().expect("a count per round").iter().map(count).sum();
        Ok(run(FLOYD_WARSHALL, written, distances(&out["dist"][g.source])))
    }
}

impl Capability for ShortestPaths {
    fn descriptor(&self) -> Descriptor {
        let acyclic = self.acyclic.descriptor();
        let (vertices, edges) = self.most();
        let reference = json!({
            "vertices": 7,
            "source": 0,
            "edges": [[0, 1, 7], [0, 2, 2], [2, 1, 3], [1, 3, 1], [2, 3, 8], [3, 4, 2], [2, 4, 9], [4, 5, 1], [6, 5, 1]],
        });
        let mut errors = acyclic.errors.clone();
        errors.as_array_mut().expect("a list of refusals").push(json!({ "code": "limit_exceeded", "reason": "graph_too_large" }));
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: lab(LAB).title.clone(),
            summary: "Run Dijkstra, Bellman-Ford, the single pass over an acyclic graph and Floyd-Warshall on one directed \
                      acyclic graph; return the distances each finds and how many it had to write."
                .into(),
            catalogue: vec![],
            input_schema: acyclic.input_schema,
            output_schema: schema_of::<LabResult<Input, Measures>>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({ "max_vertices": vertices, "max_edges": edges, "dag-shortest-paths": acyclic.limits }),
            rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors,
            examples: vec![
                Example { name: "reference".into(), input: reference },
                // the package's own example has negative weights, which Dijkstra's method does not take
                Example { name: "negative-weights".into(), input: acyclic.examples[0].input.clone() },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        // the package for acyclic graphs reads and refuses the request: one validation, its own
        let acyclic = self.acyclic.invoke(input)?;
        let g: Graph = serde_json::from_str(input).expect("the package read it");
        let (vertices, edges) = self.most();
        if g.vertices > vertices || g.edges.len() > edges {
            return Err(refuse(
                "limit_exceeded",
                "graph_too_large",
                if g.vertices > vertices { "vertices" } else { "edges" },
                format!("{} vertices and {} edges; the matrix takes at most {vertices} and {edges}", g.vertices, g.edges.len()),
            ));
        }
        let least = g.edges.iter().map(|e| e.2).min();
        let bellman_ford = self.bellman_ford.invoke(input)?;
        let mut done = vec![
            run(ACYCLIC, count(&acyclic["relaxations"]), distances(&acyclic["dist"])),
            self.dijkstra(&g, least)?,
            run(BELLMAN_FORD, count(&bellman_ford["relaxations"]), distances(&bellman_ford["dist"])),
            self.floyd_warshall(&g)?,
        ];
        let place = |r: &Run<Measures>| lab(LAB).members.iter().position(|m| m.entry == r.entry);
        done.sort_by_key(place);
        let input = Input {
            vertices: g.vertices as u64,
            edges: g.edges.len() as u64,
            reached: count(&acyclic["reached"]),
            least_weight: least,
        };
        Ok(answer(lab(LAB), WORK, input, done))
    }

    fn origin(&self) -> Value {
        origin(LAB)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(v: Value) -> Result<Value, InvokeError> {
        Registry::builtin().invoke(CAPABILITY_ID, &v.to_string())
    }

    fn of<'a>(out: &'a Value, entry: &str) -> &'a Value {
        out["runs"].as_array().unwrap().iter().find(|r| r["entry"] == entry).unwrap()
    }

    #[test]
    fn every_member_runs_and_all_find_the_same_distances() {
        // the way over 2 is found after the direct edge, except by Dijkstra, who settles 2 first
        let out = ask(json!({ "vertices": 4, "source": 0, "edges": [[0, 1, 9], [0, 2, 1], [2, 1, 1]] })).unwrap();
        assert_eq!(out["runs"].as_array().unwrap().len(), lab(LAB).members.len());
        for r in out["runs"].as_array().unwrap() {
            assert_eq!(r["measures"]["distances"], json!([0, 2, 1, null]), "{}", r["entry"]);
            assert_eq!((&r["status"], &r["note"], &r["work"]), (&json!("finished"), &Value::Null, &json!(if r["entry"] == FLOYD_WARSHALL { 4 } else { 3 })));
        }
        assert_eq!(out["input"], json!({ "vertices": 4, "edges": 3, "reached": 3, "least_weight": 1 }));
        assert_eq!(out["ranking"][3], json!(FLOYD_WARSHALL));
    }

    #[test]
    fn a_negative_weight_leaves_dijkstra_out_of_the_ranking() {
        let out = ask(json!({ "vertices": 3, "source": 0, "edges": [[0, 1, 4], [0, 2, 5], [2, 1, -3]] })).unwrap();
        let d = of(&out, DIJKSTRA);
        assert_eq!((&d["status"], &d["measures"]["distances"]), (&json!("unsupported"), &json!([])));
        assert!(d["note"].as_str().unwrap().contains("-3"));
        assert_eq!(of(&out, BELLMAN_FORD)["measures"]["distances"], json!([0, 2, 5]));
        assert!(!out["ranking"].as_array().unwrap().contains(&json!(DIJKSTRA)));
        let alone = ask(json!({ "vertices": 1, "source": 0, "edges": [] })).unwrap();
        assert_eq!(alone["input"]["least_weight"], Value::Null);
        assert_eq!(of(&alone, DIJKSTRA)["measures"]["distances"], json!([0]));
    }

    #[test]
    fn a_refusal_is_the_packages_own_and_a_larger_graph_is_refused_by_the_lab() {
        assert_eq!(ask(json!({ "vertices": 2, "source": 0, "edges": [[0, 1, 1], [1, 0, 1]] })).unwrap_err().reason, "refused_by_algorithm");
        assert!(ask(json!({ "vertices": 40, "source": 0, "edges": [] })).is_ok());
        let e = ask(json!({ "vertices": 41, "source": 0, "edges": [] })).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("limit_exceeded", "graph_too_large", Some("vertices")));
        let many = vec![[0, 1, 1]; 1601];
        assert_eq!(ask(json!({ "vertices": 2, "source": 0, "edges": many })).unwrap_err().field.as_deref(), Some("edges"));
    }
}
