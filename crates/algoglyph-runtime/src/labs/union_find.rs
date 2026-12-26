//! `algoglyph.lab.union-find`: the five ways of keeping track of connected sites, from quick-find to
//! path compression, over the same connections. All five are the entries' own algorithm packages, run
//! unedited through the registry; they read the same request and count the same thing.
use std::collections::BTreeMap;
use std::sync::Arc;

use serde::Serialize;
use serde_json::{json, Value};

use super::{answer, lab, origin, LabResult, Run, Status, CONTRACT_VERSION};
use crate::{schema_of, Capability, Descriptor, InvokeError, Registry};

pub const CAPABILITY_ID: &str = "algoglyph.lab.union-find";
const LAB: &str = "union-find";
const WORK: &str = "array accesses: every read and write, those that fill the arrays included";

const RULES: &[(&str, &str)] = &[
    ("connections", "one list of connections; every package makes them in the given order"),
    ("kernels", "each entry's own algorithm package runs unedited"),
    ("work", WORK),
    ("sets", "listed by their least site, so that the five answers can be compared; each package names a set by a site of its own choice"),
];

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "Connections")]
struct Input {
    sites: u64,
    pairs: u64,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "UnionFindMeasures")]
struct Measures {
    /// How many sets are left.
    components: u64,
    /// The sites of each, ascending; the sets by their least site.
    sets: Vec<Vec<u64>>,
    /// The links from the deepest site up to its root in the end; quick-find keeps ids, one look away.
    deepest: Option<u64>,
    /// The accesses of the connection that cost most, 0 without one.
    dearest: u64,
}

pub struct UnionFind {
    packages: Vec<Arc<dyn Capability>>,
}

/// The site at the end of the way up from `v`.
fn root(up: &[usize], mut v: usize) -> usize {
    while up[v] != v {
        v = up[v];
    }
    v
}

/// What the lab reports of one package's answer: its work and its measures.
fn measure(out: &Value) -> (u64, Measures) {
    let count = |v: &Value| v.as_u64().expect("the package counts");
    let deepest = out.get("deepest").map(count);
    let up: Vec<usize> = serde_json::from_value(out[if deepest.is_some() { "parent" } else { "id" }].clone())
        .expect("the package keeps one entry for each site");
    let mut sets: BTreeMap<usize, Vec<u64>> = BTreeMap::new();
    for v in 0..up.len() {
        sets.entry(root(&up, v)).or_default().push(v as u64);
    }
    let mut sets: Vec<Vec<u64>> = sets.into_values().collect();
    sets.sort();
    let steps = out["steps"].as_array().expect("the package tells each connection");
    let dearest = steps.iter().map(|s| count(&s["accesses"])).max().unwrap_or(0);
    (count(&out["accesses"]), Measures { components: count(&out["components"]), sets, deepest, dearest })
}

impl UnionFind {
    /// The lab over the packages `r` already holds, one for each entry of the lab.
    pub fn new(r: &Registry) -> Self {
        let package = |name: &str| {
            let id = format!("{}{name}", crate::script::BUILTIN_PREFIX);
            r.shared(&id).unwrap_or_else(|| panic!("no package '{id}'")).clone()
        };
        UnionFind { packages: lab(LAB).members.iter().map(|m| package(&m.kernel)).collect() }
    }
}

impl Capability for UnionFind {
    fn descriptor(&self) -> Descriptor {
        let first = self.packages[0].descriptor();
        let limits: serde_json::Map<String, Value> =
            lab(LAB).members.iter().zip(&self.packages).map(|(m, p)| (m.entry.clone(), p.descriptor().limits)).collect();
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: lab(LAB).title.clone(),
            summary: "Make one list of connections with quick-find, quick-union, its weighted forms and path compression; \
                      return the sets each leaves, how deep its forest is and how many array accesses it made."
                .into(),
            catalogue: vec![],
            input_schema: first.input_schema,
            output_schema: schema_of::<LabResult<Input, Measures>>(),
            error_schema: schema_of::<InvokeError>(),
            limits: Value::Object(limits),
            rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: first.errors,
            examples: first.examples,
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        // the first package reads and refuses the request; the others have the same bounds
        let answers = self.packages.iter().map(|p| p.invoke(input)).collect::<Result<Vec<Value>, _>>()?;
        let runs = lab(LAB).members.iter().zip(&answers).map(|(m, out)| {
            let (work, measures) = measure(out);
            Run::of(m, Status::Finished, work, measures)
        });
        let sites = answers[0]["sites"].as_u64().expect("the package counts its sites");
        let pairs = answers[0]["steps"].as_array().expect("the package tells each connection").len() as u64;
        Ok(answer(lab(LAB), WORK, Input { sites, pairs }, runs.collect()))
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
    fn all_five_leave_the_same_sets_and_only_quick_union_builds_the_chain() {
        let chain: Vec<[u32; 2]> = (0..15).map(|v| [v, v + 1]).collect();
        let out = ask(json!({ "sites": 17, "pairs": chain })).unwrap();
        assert_eq!(out["input"], json!({ "sites": 17, "pairs": 15 }));
        let runs = out["runs"].as_array().unwrap();
        assert_eq!(runs.len(), 5);
        let sets = json!([(0..16).collect::<Vec<u32>>(), [16]]);
        for r in runs {
            assert_eq!((&r["measures"]["sets"], &r["measures"]["components"]), (&sets, &json!(2)), "{}", r["entry"]);
            assert_eq!((&r["status"], &r["counts_as_plate"]), (&json!("finished"), &json!(true)));
            let deepest = match r["entry"].as_str().unwrap() {
                "quick-find" => Value::Null,
                "quick-union" => json!(15),
                _ => json!(1),
            };
            assert_eq!(r["measures"]["deepest"], deepest, "{}", r["entry"]);
        }
        // the dearest connection of quick-find reads every site and moves the 15 joined so far
        let quick_find = runs.iter().find(|r| r["entry"] == "quick-find").unwrap();
        assert_eq!(quick_find["measures"]["dearest"], json!(2 + 17 + 15));
    }

    #[test]
    fn without_a_connection_only_the_arrays_are_filled() {
        let out = ask(json!({ "sites": 3, "pairs": [] })).unwrap();
        for r in out["runs"].as_array().unwrap() {
            assert_eq!(r["measures"]["dearest"], json!(0));
            assert!([3, 6].contains(&r["work"].as_u64().unwrap()));
        }
    }

    #[test]
    fn a_refusal_is_the_packages_own() {
        assert_eq!(ask(json!({ "sites": 2, "pairs": [[0, 2]] })).unwrap_err().reason, "refused_by_algorithm");
        assert_eq!(ask(json!({ "sites": 301, "pairs": [] })).unwrap_err().field.as_deref(), Some("sites"));
    }
}
