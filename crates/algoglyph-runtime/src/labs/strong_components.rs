//! `algoglyph.lab.strong-components`: Tarjan's one search and Kosaraju's two on the same directed
//! graph. Both are the entries' own algorithm packages, run unedited through the registry; they read
//! the same request, and each looks at the edges it needs.
use std::sync::Arc;

use serde::Serialize;
use serde_json::{json, Value};

use super::{answer, lab, origin, LabResult, Member, Run, Status, CONTRACT_VERSION};
use crate::{schema_of, Capability, Descriptor, InvokeError, Registry};

pub const CAPABILITY_ID: &str = "algoglyph.lab.strong-components";
const LAB: &str = "strong-components";
const TARJAN: &str = "tarjan-scc";
const KOSARAJU: &str = "kosaraju-scc";
const WORK: &str = "edges looked at, each time one is followed or skipped";

const RULES: &[(&str, &str)] = &[
    ("graph", "one directed graph; both packages read its edges in the given order"),
    ("kernels", "each entry's own algorithm package runs unedited"),
    ("work", WORK),
    ("components", "listed by their least vertex, so that the two answers can be compared; each package numbers them in the order it finds them"),
];

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "Digraph")]
struct Input {
    vertices: u64,
    edges: u64,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "ComponentMeasures")]
struct Measures {
    /// How many strong components there are.
    count: u64,
    /// The vertices of each, ascending; the components by their least vertex.
    components: Vec<Vec<u64>>,
    /// How many times the graph is searched from end to end.
    passes: u64,
}

pub struct StrongComponents {
    tarjan: Arc<dyn Capability>,
    kosaraju: Arc<dyn Capability>,
}

fn member(entry: &str) -> &'static Member {
    lab(LAB).members.iter().find(|m| m.entry == entry).unwrap_or_else(|| panic!("the lab has no entry '{entry}'"))
}

fn run(entry: &str, passes: u64, work: &Value, components: &Value) -> Run<Measures> {
    let mut components: Vec<Vec<u64>> =
        serde_json::from_value(components.clone()).expect("the package lists the vertices of each component");
    components.sort();
    let work = work.as_u64().expect("the package counts the edges it looks at");
    let measures = Measures { count: components.len() as u64, components, passes };
    Run::of(member(entry), Status::Finished, work, measures)
}

impl StrongComponents {
    /// The lab over the two packages `r` already holds.
    pub fn new(r: &Registry) -> Self {
        let package = |name: &str| {
            let id = format!("{}{name}", crate::script::BUILTIN_PREFIX);
            r.shared(&id).unwrap_or_else(|| panic!("no package '{id}'")).clone()
        };
        StrongComponents { tarjan: package(TARJAN), kosaraju: package(KOSARAJU) }
    }
}

impl Capability for StrongComponents {
    fn descriptor(&self) -> Descriptor {
        let kosaraju = self.kosaraju.descriptor();
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: lab(LAB).title.clone(),
            summary: "Split one directed graph into its strong components by Kosaraju's two searches and by Tarjan's one; \
                      return the components each finds and how many edges it looked at."
                .into(),
            catalogue: vec![],
            input_schema: kosaraju.input_schema,
            output_schema: schema_of::<LabResult<Input, Measures>>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({ "kosaraju-scc": kosaraju.limits, "tarjan-scc": self.tarjan.descriptor().limits }),
            rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: kosaraju.errors,
            examples: kosaraju.examples,
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        // the first package reads and refuses the request; the second has the same bounds
        let kosaraju = self.kosaraju.invoke(input)?;
        let tarjan = self.tarjan.invoke(input)?;
        let mut done = vec![
            run(KOSARAJU, 2, &kosaraju["edge_checks"], &kosaraju["components"]),
            run(TARJAN, 1, &tarjan["edges_examined"], &tarjan["components"]),
        ];
        done.sort_by_key(|r| lab(LAB).members.iter().position(|m| m.entry == r.entry));
        let count = |k: &str| tarjan[k].as_u64().expect("the package counts its graph");
        Ok(answer(lab(LAB), WORK, Input { vertices: count("vertices"), edges: count("edges") }, done))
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

    #[test]
    fn both_find_the_same_components_and_tarjan_looks_at_half_the_edges() {
        let out = ask(json!({ "vertices": 4, "edges": [[0, 1], [1, 0], [1, 2], [3, 3]] })).unwrap();
        assert_eq!(out["input"], json!({ "vertices": 4, "edges": 4 }));
        assert_eq!(out["runs"].as_array().unwrap().len(), lab(LAB).members.len());
        for r in out["runs"].as_array().unwrap() {
            assert_eq!(r["measures"]["components"], json!([[0, 1], [2], [3]]), "{}", r["entry"]);
            assert_eq!((&r["measures"]["count"], &r["status"]), (&json!(3), &json!("finished")));
            assert_eq!(r["work"], json!(4 * r["measures"]["passes"].as_u64().unwrap()));
        }
        assert_eq!(out["ranking"], json!([TARJAN, KOSARAJU]));
    }

    #[test]
    fn a_refusal_is_the_packages_own() {
        assert_eq!(ask(json!({ "vertices": 2, "edges": [[0, 2]] })).unwrap_err().reason, "refused_by_algorithm");
        assert_eq!(ask(json!({ "vertices": 301, "edges": [] })).unwrap_err().field.as_deref(), Some("vertices"));
    }
}
