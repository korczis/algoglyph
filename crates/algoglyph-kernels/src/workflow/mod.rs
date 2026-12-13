//! Intent → plan → run over weighted directed graphs: the capabilities
//! `algoglyph.workflow.search`, `.interpret`, `.plan` and `.run`, contract version 1, and the
//! steps a plan is built from (`algoglyph.graph.*`).
//!
//! Every client runs this code: the page through the wasm32 C ABI in `abi.rs` (in a Web
//! Worker), the command line, Rhai, HTTP and the MCP server through `algoglyph-runtime`.
//!
//! ```text
//!   catalogue.json      declared: steps (ports, params, preconditions, guarantees, executor,
//!                       plate), types and their renderers, the expansion metric, goals,
//!                       fixtures, examples and the phrases the interpreter knows
//!   catalogue.rs        loaded once; the gate: every declared step has a registered executor
//!                       and every executor a declaration, every fixture its bytes
//!   intent.rs           text (+ explicit mode) → the normalised intent, deterministic
//!   digraph.rs          CSV or a typed graph → a digraph and its facts (inferred from data)
//!   search.rs           Dijkstra and A* under one definition of an expansion
//!   planner.rs          intent + input facts + declarations → the canonical plan
//!   runner.rs           the one plan validator, the executor registry, the run
//! ```
//!
//! # The contract of version 1
//!
//! - A CSV row is one directed edge `from → to` with a finite cost; the header is `from,to,cost`.
//! - The plan is a document (`algoglyph.workflow-plan/v1`) whose identity is the SHA-256 of its
//!   own JSON with `identity` empty: the intent, the input's digest and facts, the catalogue
//!   revision, the rules version, the nodes with their step versions and params, the bindings,
//!   the order and the decisions. No time and no run id enter it.
//! - The same normalised intent, input, catalogue revision and rules version give the same plan;
//!   ties between steps are broken by capability id; the order is Kahn's with ties by node id.
//! - A data precondition is checked when the data is read (planning) and again right before
//!   the node that needs it (running); a step whose precondition fails never runs.

use serde::{Deserialize, Serialize};

use crate::contract::{self, Refusal};
pub use crate::contract::{ErrorCode, MAX_REQUEST_BYTES};

#[cfg(target_arch = "wasm32")]
pub mod abi;
pub mod catalogue;
pub mod digraph;
pub mod intent;
pub mod planner;
pub mod runner;
pub mod search;
pub mod sha256;
#[cfg(test)]
mod tests;

pub use catalogue::{catalogue, revision, Catalogue};
pub use digraph::{Digraph, TypedGraph};
pub use intent::{InterpretRequest, Interpretation, Mode};
pub use planner::{Plan, PlanRequest};
pub use runner::{RunRequest, RunResult};

/// The version of every request and result shape of this module and of the rules above.
pub const CONTRACT_VERSION: u32 = 1;
/// The plan document's schema.
pub const PLAN_SCHEMA: &str = "algoglyph.workflow-plan/v1";
/// The version of the planner's rules (`RULES`); a plan names the version it was made by.
pub const RULES_VERSION: u32 = 1;
/// The most edges (CSV rows) one input may carry.
pub const MAX_EDGES: usize = 10_000;
/// The longest vertex name, in characters.
pub const MAX_NAME_CHARS: usize = 64;
/// The longest intent text the interpreter reads, in characters.
pub const MAX_INTENT_CHARS: usize = 2_000;
/// The largest edge cost accepted, in absolute value. Past 2^53 a float no longer holds every
/// integer, and a bound keeps every path sum finite: `MAX_EDGES * MAX_COST` is far below
/// `f64::MAX`, so a search never adds up to infinity and reports a wrong "no path".
pub const MAX_COST: f64 = 1e15;
const _: () = assert!(MAX_EDGES as f64 * MAX_COST < f64::MAX / 2.0);
/// Two path costs compare equal when they differ by at most this much relative to the larger.
pub const COST_TOLERANCE: f64 = 1e-9;

/// The capabilities this module implements.
pub const SEARCH_ID: &str = "algoglyph.workflow.search";
pub const INTERPRET_ID: &str = "algoglyph.workflow.interpret";
pub const PLAN_ID: &str = "algoglyph.workflow.plan";
pub const RUN_ID: &str = "algoglyph.workflow.run";

/// The planner's rules of version 1 in words, for the descriptors; the tests hold the code to
/// each of them.
pub const RULES: [(&str, &str); 8] = [
    ("edge", "a CSV row is one directed edge from → to with a finite cost; the header is from,to,cost"),
    ("facts", "facts are read from the data: directed, finite_weights, nonnegative_weights, no_geometry, has_coordinates, euclidean_admissible"),
    ("adapter", "when the input's type is not the type a search reads, the adapter from one to the other is inserted (ties by capability id)"),
    ("preconditions", "a step whose preconditions the facts do not prove is not planned; a data precondition is checked again right before its node"),
    ("heuristic", "auto: an informed estimate only when a fact proves it admissible, else h = 0; informed without that fact is refused with the data it needs"),
    ("choice", "one search: an informed search if one applies, else the search without a heuristic (A* with h = 0 expands exactly what Dijkstra does); ties by capability id"),
    ("compare", "every applicable search on the same graph, start and target, joined by the comparison; the searches without a heuristic first, then by capability id"),
    ("identity", "SHA-256 of the plan's JSON with identity empty; the order is Kahn's with ties by node id; no time or run id"),
];

/// Why a request is refused: stable, like its class.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Reason {
    /// Not JSON, or JSON of the wrong shape.
    MalformedRequest,
    /// The request is larger than `MAX_REQUEST_BYTES`.
    RequestTooLarge,
    /// `contract_version`, the plan's schema or its rules version is not one this build implements.
    UnsupportedVersion,
    /// The CSV is not an edge table: header, field count, a name or a cost, with its line.
    InvalidCsv,
    /// More than `MAX_EDGES` edges, or an intent past `MAX_INTENT_CHARS`.
    TooManyEdges,
    /// A typed graph's edge or coordinate is not valid.
    InvalidGraph,
    /// The start or the target is not a vertex of the input.
    UnknownVertex,
    /// No fixture has this id.
    UnknownFixture,
    /// The intent's goal is not one the catalogue declares.
    UnsupportedGoal,
    /// A step's precondition does not hold on this input; the step did not run.
    MissingPrecondition,
    /// A plan names a step the catalogue does not declare.
    UnknownStep,
    /// A plan names a step version the catalogue does not declare.
    StepVersion,
    /// A plan was made against another revision of the catalogue.
    CatalogueRevision,
    /// Two nodes share an id, or a node is called `input`.
    DuplicateNode,
    /// A binding names a node or port that does not exist.
    UnknownPort,
    /// A binding joins ports of different types.
    PortTypeMismatch,
    /// A second binding into an input that takes one.
    InputTaken,
    /// An input has fewer bindings than it needs.
    MissingBinding,
    /// The bindings form a cycle.
    Cycle,
    /// A node's parameter is missing, unknown or not one of its options.
    InvalidParam,
    /// The input given to a run is not the input the plan was made for.
    InputMismatch,
    /// The plan's identity is not the hash of its content.
    IdentityMismatch,
    /// The plan misstates what it runs: a node's endpoints are not the intent's, its order is not
    /// the one its bindings give, or its input summary is not the input's.
    InvalidPlan,
}

impl Reason {
    /// Every reason, in declaration order (the capabilities' descriptors list them).
    pub const ALL: [Reason; 23] = [
        Reason::MalformedRequest,
        Reason::RequestTooLarge,
        Reason::UnsupportedVersion,
        Reason::InvalidCsv,
        Reason::TooManyEdges,
        Reason::InvalidGraph,
        Reason::UnknownVertex,
        Reason::UnknownFixture,
        Reason::UnsupportedGoal,
        Reason::MissingPrecondition,
        Reason::UnknownStep,
        Reason::StepVersion,
        Reason::CatalogueRevision,
        Reason::DuplicateNode,
        Reason::UnknownPort,
        Reason::PortTypeMismatch,
        Reason::InputTaken,
        Reason::MissingBinding,
        Reason::Cycle,
        Reason::InvalidParam,
        Reason::InputMismatch,
        Reason::IdentityMismatch,
        Reason::InvalidPlan,
    ];
}

impl Refusal for Reason {
    const MALFORMED: Self = Reason::MalformedRequest;
    const TOO_LARGE: Self = Reason::RequestTooLarge;
    const UNSUPPORTED: Self = Reason::UnsupportedVersion;

    fn code(self) -> ErrorCode {
        match self {
            Reason::RequestTooLarge | Reason::TooManyEdges => ErrorCode::LimitExceeded,
            Reason::UnsupportedVersion | Reason::StepVersion | Reason::CatalogueRevision => {
                ErrorCode::UnsupportedVersion
            }
            _ => ErrorCode::InvalidInput,
        }
    }
}

/// A refusal of this contract.
pub type ContractError = contract::ContractError<Reason>;

pub(crate) fn refuse<T>(
    reason: Reason,
    field: &str,
    message: impl Into<String>,
) -> Result<T, ContractError> {
    Err(ContractError::new(reason, Some(field), message))
}

pub(crate) fn default_version() -> u32 {
    CONTRACT_VERSION
}

pub(crate) fn check_version(v: u32) -> Result<(), ContractError> {
    if v == CONTRACT_VERSION {
        Ok(())
    } else {
        Err(ContractError::unsupported(v, CONTRACT_VERSION))
    }
}

/// The input of `algoglyph.workflow.search`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SearchRequest {
    /// The contract version the caller speaks; 1 when absent.
    #[serde(default = "default_version")]
    pub contract_version: u32,
    /// Words to rank the steps by (id, label, summary, tags); empty lists every step.
    #[serde(default)]
    pub query: String,
}

/// One step and how well it matches the query.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct StepHit {
    pub id: String,
    pub label: String,
    /// Query words found in the step's id, label, summary or tags.
    pub score: u32,
}

/// A fixture as the search returns it: its declaration and its bytes.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FixtureText {
    pub id: String,
    pub csv: String,
}

/// The output of `algoglyph.workflow.search`: the catalogue, what matches, and the fixtures.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SearchResult {
    pub capability: String,
    pub contract_version: u32,
    pub catalogue_revision: String,
    pub rules_version: u32,
    pub rules: Vec<[String; 2]>,
    /// Steps by descending score, then by id; every step when the query is empty.
    pub hits: Vec<StepHit>,
    pub catalogue: Catalogue,
    pub fixtures: Vec<FixtureText>,
}

/// Rank the catalogue's steps by the query's words.
pub fn search(req: &SearchRequest) -> Result<SearchResult, ContractError> {
    check_version(req.contract_version)?;
    let cat = catalogue();
    let words: Vec<String> = intent::tokens(&req.query)
        .into_iter()
        .map(|t| t.norm)
        .collect();
    let mut hits: Vec<StepHit> = cat
        .steps
        .iter()
        .map(|s| {
            let hay = intent::fold(&format!(
                "{} {} {} {}",
                s.id,
                s.label,
                s.summary,
                s.tags.join(" ")
            ));
            let score = words.iter().filter(|w| hay.contains(w.as_str())).count() as u32;
            StepHit {
                id: s.id.clone(),
                label: s.label.clone(),
                score,
            }
        })
        .filter(|h| words.is_empty() || h.score > 0)
        .collect();
    hits.sort_by(|a, b| b.score.cmp(&a.score).then(a.id.cmp(&b.id)));
    Ok(SearchResult {
        capability: SEARCH_ID.into(),
        contract_version: CONTRACT_VERSION,
        catalogue_revision: revision().into(),
        rules_version: RULES_VERSION,
        rules: RULES
            .iter()
            .map(|(k, v)| [k.to_string(), v.to_string()])
            .collect(),
        hits,
        catalogue: cat.clone(),
        fixtures: catalogue::FIXTURES
            .iter()
            .map(|(id, csv)| FixtureText {
                id: id.to_string(),
                csv: csv.to_string(),
            })
            .collect(),
    })
}

/// The textual entry points: cap the size, parse, validate and answer.
pub fn handle_search(input: &str) -> Result<SearchResult, ContractError> {
    search(&contract::parse(input, CONTRACT_VERSION)?)
}

pub fn handle_interpret(input: &str) -> Result<Interpretation, ContractError> {
    intent::interpret(&contract::parse(input, CONTRACT_VERSION)?)
}

pub fn handle_plan(input: &str) -> Result<Plan, ContractError> {
    planner::plan(catalogue(), &contract::parse(input, CONTRACT_VERSION)?)
}

pub fn handle_run(input: &str) -> Result<RunResult, ContractError> {
    runner::run(catalogue(), &contract::parse(input, CONTRACT_VERSION)?)
}

/// One declared step run alone, as the registry serves it (`algoglyph.graph.*`).
pub fn handle_step(id: &str, input: &str) -> Result<serde_json::Value, ContractError> {
    runner::run_step(catalogue(), id, &contract::parse(input, CONTRACT_VERSION)?)
}

/// The envelopes the wasm module returns.
pub fn respond_search(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle_search)
}

pub fn respond_interpret(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle_interpret)
}

pub fn respond_plan(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle_plan)
}

pub fn respond_run(bytes: &[u8], len: usize) -> String {
    contract::respond_bytes(bytes, len, handle_run)
}

/// [`handle_plan`] or [`handle_run`] as envelope text: what the native fixture writer stores.
pub fn respond(kind: &str, input: &str) -> String {
    match kind {
        "search" => contract::envelope(handle_search(input)),
        "interpret" => contract::envelope(handle_interpret(input)),
        "plan" => contract::envelope(handle_plan(input)),
        _ => contract::envelope(handle_run(input)),
    }
}
