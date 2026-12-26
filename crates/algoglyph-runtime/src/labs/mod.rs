//! `algoglyph.lab.<id>`: the comparison labs of the site an outside caller can run (ADR 0038).
//!
//! A lab holds no algorithm. It gives one input to every live entry of a lab of the catalogue,
//! through the kernel that stands for each, and answers each one's measured work and what follows
//! from comparing them, in one envelope ([`LabResult`]) whatever the lab. Which entries a lab has,
//! and which kernel runs each, is `data/labs.json`, derived from the catalogue by
//! `node scripts/labs.mjs` and held current by its `--check`; nothing here lists one. Each lab is
//! a capability of its own because each family reads another input.
use std::collections::BTreeMap;
use std::sync::{Arc, OnceLock};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::{InvokeError, Registry};

pub mod graph_search;
pub mod shortest_paths;
pub mod sorting;
pub mod strong_components;
pub mod union_find;

const DATA: &str = include_str!("../../data/labs.json");
pub const CONTRACT_VERSION: u32 = 1;

/// One lab as `data/labs.json` holds it.
#[derive(Deserialize)]
pub struct Lab {
    pub id: String,
    pub title: String,
    pub members: Vec<Member>,
}

/// One live entry of a lab, and what runs it.
#[derive(Deserialize)]
pub struct Member {
    /// The catalogue entry (`#/p/<entry>`).
    pub entry: String,
    pub title: String,
    /// The compiled kernel's id, or the algorithm package's name.
    pub kernel: String,
    /// The kernel's options, where the entry is not the kernel's default run.
    #[serde(default)]
    pub options: BTreeMap<String, u32>,
    /// Why this kernel counts unlike the entry's plate, when it does.
    pub differs: Option<String>,
}

#[derive(Deserialize)]
struct Data {
    labs: Vec<Lab>,
}

/// A callable lab by its catalogue id.
pub fn lab(id: &str) -> &'static Lab {
    static LABS: OnceLock<Data> = OnceLock::new();
    let data = LABS.get_or_init(|| serde_json::from_str(DATA).expect("data/labs.json is the derived lab data"));
    data.labs.iter().find(|l| l.id == id).unwrap_or_else(|| panic!("data/labs.json has no lab '{id}'"))
}

/// What a lab answers: `S` is what the input is and every run agrees on, `M` one run's measures.
#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "LabResult_{S}_{M}")]
pub struct LabResult<S, M> {
    pub contract_version: u32,
    /// The lab's id (`#/lab/<lab>`).
    pub lab: String,
    /// What one unit of `work` is.
    pub work_unit: String,
    pub input: S,
    /// One run per entry asked for, in the lab's order.
    pub runs: Vec<Run<M>>,
    /// The entries whose run finished, least work first; equal work keeps the lab's order.
    pub ranking: Vec<String>,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "LabRun_{M}")]
pub struct Run<M> {
    /// The catalogue entry (`#/p/<entry>`).
    pub entry: String,
    pub title: String,
    /// What ran: a compiled kernel's id, or an algorithm package's name.
    pub kernel: String,
    pub status: Status,
    /// Why the run did not finish, in the kernel's words.
    pub note: Option<String>,
    /// The work counted, in `work_unit`.
    pub work: u64,
    pub measures: M,
    /// Whether the entry's plate counts the same on the same input.
    pub counts_as_plate: bool,
    /// Why it does not.
    pub differs: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, schemars::JsonSchema)]
#[serde(rename_all = "snake_case")]
#[schemars(rename = "LabRunStatus")]
pub enum Status {
    /// It answered, and the lab checked the answer.
    Finished,
    /// It ended with a wrong answer: a defect of the kernel, never ranked.
    Unsorted,
    /// The step limit ended it first.
    Truncated,
    /// The input is outside the algorithm's domain.
    Unsupported,
}

impl<M> Run<M> {
    fn of(m: &Member, status: Status, work: u64, measures: M) -> Self {
        Run {
            entry: m.entry.clone(),
            title: m.title.clone(),
            kernel: m.kernel.clone(),
            status,
            note: None,
            work,
            measures,
            counts_as_plate: m.differs.is_none(),
            differs: m.differs.clone(),
        }
    }
}

/// The envelope of a lab's runs, with their ranking.
fn answer<S: Serialize, M: Serialize>(lab: &Lab, work_unit: &str, input: S, runs: Vec<Run<M>>) -> Value {
    let mut done: Vec<&Run<M>> = runs.iter().filter(|r| r.status == Status::Finished).collect();
    done.sort_by_key(|r| r.work);
    let ranking = done.into_iter().map(|r| r.entry.clone()).collect();
    let out = LabResult {
        contract_version: CONTRACT_VERSION,
        lab: lab.id.clone(),
        work_unit: work_unit.into(),
        input,
        runs,
        ranking,
    };
    serde_json::to_value(out).expect("the result types always serialise")
}

/// Where a lab's computation comes from: this crate, and the lab it is of. The site and the
/// coverage matrix read `lab` to link the capability to `#/lab/<lab>`.
fn origin(lab: &str) -> Value {
    json!({ "kind": "rust", "crate": "algoglyph-runtime", "version": env!("CARGO_PKG_VERSION"), "lab": lab })
}

fn refuse(code: &str, reason: &str, field: &str, message: String) -> InvokeError {
    let field = (!field.is_empty()).then(|| field.to_string());
    InvokeError { code: code.into(), reason: reason.into(), field, message }
}

fn errors(reasons: &[(&str, &str)]) -> Value {
    reasons.iter().map(|(code, reason)| json!({ "code": code, "reason": reason })).collect()
}

/// Registers the labs; after the algorithm packages, which one of them runs.
pub fn register(r: &mut Registry) {
    r.register(Box::new(sorting::Sorting));
    let search = graph_search::GraphSearch::new(r);
    let paths = shortest_paths::ShortestPaths::new(r);
    let strong = strong_components::StrongComponents::new(r);
    let sets = union_find::UnionFind::new(r);
    // by their ids: a descriptor reads those of its packages, which would load them here
    r.push(graph_search::CAPABILITY_ID.into(), Arc::new(search));
    r.push(shortest_paths::CAPABILITY_ID.into(), Arc::new(paths));
    r.push(strong_components::CAPABILITY_ID.into(), Arc::new(strong));
    r.push(union_find::CAPABILITY_ID.into(), Arc::new(sets));
}
