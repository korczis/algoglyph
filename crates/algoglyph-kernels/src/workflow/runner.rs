//! The one validator of a plan, the executor registry, and the run. A run calls only executors
//! registered here, for steps the catalogue declares; a step's data preconditions are checked
//! right before its node, and a node whose precondition fails does not run.
use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::catalogue::{Catalogue, StepDecl};
use super::digraph::{Digraph, EdgeIn};
use super::planner::{self, Binding, InputSource, Plan, PlanNode, PortRef, INPUT_NODE, INPUT_PORT};
use super::search::{euclidean, search};
use super::{
    check_version, refuse, revision, ContractError, Reason, CONTRACT_VERSION, COST_TOLERANCE,
    PLAN_SCHEMA, RULES_VERSION, RUN_ID,
};

/// A value on an edge of the plan.
#[derive(Clone, Debug, PartialEq)]
pub enum Datum {
    /// An edge table: its text, kept only in memory, and its digest.
    Table {
        text: String,
        sha256: String,
        rows: u32,
    },
    Graph(Digraph),
    Path(PathResult),
    Comparison(Comparison),
}

impl Datum {
    pub fn type_id(&self) -> &'static str {
        match self {
            Datum::Table { .. } => "EdgeTable",
            Datum::Graph(_) => "WeightedDigraph",
            Datum::Path(_) => "PathResult",
            Datum::Comparison(_) => "ExpansionComparison",
        }
    }

    /// What a run reports of a node's value: a table or a graph by its digest and counts, never
    /// its rows or vertex names, so a run's record (and a page's export of it) carries no reader
    /// data beyond the answer; a result in full.
    pub fn report(&self) -> Value {
        match self {
            Datum::Graph(g) => {
                json!({ "sha256": g.source, "vertices": g.vertices.len(), "edges": g.edges.len(), "facts": g.facts })
            }
            other => other.to_json(),
        }
    }

    /// The value in full; a table's text is not repeated, its digest is.
    pub fn to_json(&self) -> Value {
        match self {
            Datum::Table { sha256, rows, text } => {
                json!({ "sha256": sha256, "rows": rows, "bytes": text.len() })
            }
            Datum::Graph(g) => serde_json::to_value(g).expect("serialises"),
            Datum::Path(p) => serde_json::to_value(p).expect("serialises"),
            Datum::Comparison(c) => serde_json::to_value(c).expect("serialises"),
        }
    }
}

/// One search's answer.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PathResult {
    /// The step that produced it, and its display label.
    pub step: String,
    pub label: String,
    /// `found` or `no_path`; not finding a path is a result, not an error.
    pub status: String,
    pub start: String,
    pub target: String,
    /// The vertices from the start to the target; empty when there is no path.
    pub path: Vec<String>,
    /// The sum of the path's edge costs; null when there is no path.
    pub cost: Option<f64>,
    /// Vertices expanded (the catalogue's metric `expansions`).
    pub expansions: u32,
    pub stale_skipped: u32,
    pub pushed: u32,
    /// The estimate used, for a search that takes one (`zero` is h = 0).
    pub heuristic: Option<String>,
    /// The digest of the input the graph was read from.
    pub graph: String,
}

/// One search in a comparison.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Compared {
    pub node: String,
    pub step: String,
    pub label: String,
    pub status: String,
    pub path: Vec<String>,
    pub cost: Option<f64>,
    pub expansions: u32,
    pub heuristic: Option<String>,
    /// Every edge of the path is an edge of the graph and the costs sum to `cost`.
    pub valid: bool,
}

/// Searches of one graph, start and target, side by side.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Comparison {
    /// The metric compared, the catalogue's `expansions`.
    pub metric: String,
    pub start: String,
    pub target: String,
    pub runs: Vec<Compared>,
    /// Every search ran on the same graph, start and target.
    pub same_input: bool,
    /// Every path is valid.
    pub all_valid: bool,
    /// Every search found a path of the same cost (within COST_TOLERANCE); null when none found one.
    pub same_cost: Option<bool>,
    /// The nodes with the fewest expansions.
    pub fewest_expansions: Vec<String>,
    /// Most expansions minus fewest.
    pub expansion_spread: u32,
}

/// The input of `algoglyph.workflow.run`: a plan and the input it was made for.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RunRequest {
    #[serde(default = "super::default_version")]
    pub contract_version: u32,
    pub plan: Plan,
    pub input: InputSource,
}

/// What one node did.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct NodeRun {
    pub id: String,
    pub step: String,
    /// `done`.
    pub status: String,
    /// Its output, by port; the type of each is the port's declared type.
    pub outputs: BTreeMap<String, Value>,
}

/// The output of `algoglyph.workflow.run`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RunResult {
    pub capability: String,
    pub contract_version: u32,
    pub plan_identity: String,
    /// The input as the run read it (digest and size, never the data).
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Map<String, Value>"))]
    pub input: Value,
    /// In execution order.
    pub nodes: Vec<NodeRun>,
    /// The type of `result`, which names its renderer in the catalogue.
    pub result_type: String,
    /// The result node's output, a value of `result_type`.
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Map<String, Value>"))]
    pub result: Value,
}

#[cfg(test)]
thread_local! {
    /// Executor calls, counted for the tests that prove a refused node never runs.
    pub static CALLS: std::cell::Cell<u32> = const { std::cell::Cell::new(0) };
}

pub(super) type Inputs = BTreeMap<String, Vec<(String, Datum)>>;
type Executor = fn(&StepDecl, &PlanNode, &Inputs) -> Result<Datum, ContractError>;

/// Every executor this build registers, by the name a step declares.
pub const EXECUTORS: [(&str, Executor); 4] = [
    ("graph.import_csv", exec_import),
    ("graph.dijkstra", exec_dijkstra),
    ("graph.astar", exec_astar),
    ("graph.compare_expansions", exec_compare),
];

pub fn executor_names() -> Vec<&'static str> {
    EXECUTORS.iter().map(|(n, _)| *n).collect()
}

fn executor(name: &str) -> Executor {
    EXECUTORS
        .iter()
        .find(|(n, _)| *n == name)
        .map(|(_, f)| *f)
        .expect("the catalogue's gate checked every executor")
}

fn one<'a>(inputs: &'a Inputs, port: &str) -> &'a Datum {
    &inputs[port][0].1
}

fn exec_import(_: &StepDecl, _: &PlanNode, inputs: &Inputs) -> Result<Datum, ContractError> {
    match one(inputs, "table") {
        Datum::Table { text, .. } => Ok(Datum::Graph(Digraph::from_csv(text)?)),
        _ => unreachable!("the validator bound an EdgeTable"),
    }
}

fn graph_of<'a>(inputs: &'a Inputs) -> &'a Digraph {
    match one(inputs, "graph") {
        Datum::Graph(g) => g,
        _ => unreachable!("the validator bound a WeightedDigraph"),
    }
}

fn endpoints(g: &Digraph, node: &PlanNode) -> Result<(usize, usize), ContractError> {
    let mut out = [0; 2];
    for (k, p) in ["start", "target"].iter().enumerate() {
        let v = &node.params[*p];
        out[k] = g.index(v).ok_or_else(|| {
            ContractError::new(
                Reason::UnknownVertex,
                Some(&format!("nodes.{}.params.{p}", node.id)),
                format!("the graph has no vertex '{v}'"),
            )
        })?;
    }
    Ok((out[0], out[1]))
}

fn path_result(
    step: &StepDecl,
    node: &PlanNode,
    g: &Digraph,
    start: usize,
    goal: usize,
    h: &dyn Fn(usize) -> f64,
    heuristic: Option<String>,
) -> Datum {
    let r = search(g, start, goal, h);
    Datum::Path(PathResult {
        step: step.id.clone(),
        label: node.label.clone(),
        status: if r.cost.is_some() { "found" } else { "no_path" }.into(),
        start: g.vertices[start].clone(),
        target: g.vertices[goal].clone(),
        path: r.path.iter().map(|&i| g.vertices[i].clone()).collect(),
        cost: r.cost,
        expansions: r.expansions,
        stale_skipped: r.stale_skipped,
        pushed: r.pushed,
        heuristic,
        graph: g.source.clone(),
    })
}

fn exec_dijkstra(
    step: &StepDecl,
    node: &PlanNode,
    inputs: &Inputs,
) -> Result<Datum, ContractError> {
    let g = graph_of(inputs);
    let (s, t) = endpoints(g, node)?;
    Ok(path_result(step, node, g, s, t, &|_| 0.0, None))
}

pub(super) fn exec_astar(
    step: &StepDecl,
    node: &PlanNode,
    inputs: &Inputs,
) -> Result<Datum, ContractError> {
    let g = graph_of(inputs);
    let (s, t) = endpoints(g, node)?;
    let h = node.params["heuristic"].clone();
    match h.as_str() {
        "euclidean" => {
            let est = euclidean(g, t);
            Ok(path_result(step, node, g, s, t, &est, Some(h)))
        }
        "zero" => Ok(path_result(step, node, g, s, t, &|_| 0.0, Some(h))),
        other => refuse(
            Reason::InvalidParam,
            &format!("nodes.{}.params.heuristic", node.id),
            format!(
                "{} (node {}) has no estimate '{other}'; it did not run",
                step.label, node.id
            ),
        ),
    }
}

/// Whether `path` walks edges of `g` whose costs sum to `cost`, taking the cheapest of
/// parallel edges.
pub fn path_is_valid(g: &Digraph, path: &[String], cost: Option<f64>) -> bool {
    let Some(cost) = cost else {
        return path.is_empty();
    };
    if path.is_empty() {
        return false;
    }
    let mut sum = 0.0;
    for w in path.windows(2) {
        let best = g
            .edges
            .iter()
            .filter(|e| e.from == w[0] && e.to == w[1])
            .map(|e| e.cost)
            .fold(f64::INFINITY, f64::min);
        if !best.is_finite() {
            return false;
        }
        sum += best;
    }
    same(sum, cost)
}

fn same(a: f64, b: f64) -> bool {
    (a - b).abs() <= COST_TOLERANCE * a.abs().max(b.abs()).max(1.0)
}

fn exec_compare(_: &StepDecl, _: &PlanNode, inputs: &Inputs) -> Result<Datum, ContractError> {
    let g = graph_of(inputs);
    let runs: Vec<(String, PathResult)> = inputs["runs"]
        .iter()
        .map(|(n, d)| match d {
            Datum::Path(p) => (n.clone(), p.clone()),
            _ => unreachable!("the validator bound PathResults"),
        })
        .collect();
    let first = &runs[0].1;
    let same_input = runs
        .iter()
        .all(|(_, p)| p.start == first.start && p.target == first.target && p.graph == g.source);
    let compared: Vec<Compared> = runs
        .iter()
        .map(|(n, p)| Compared {
            node: n.clone(),
            step: p.step.clone(),
            label: p.label.clone(),
            status: p.status.clone(),
            path: p.path.clone(),
            cost: p.cost,
            expansions: p.expansions,
            heuristic: p.heuristic.clone(),
            valid: path_is_valid(g, &p.path, p.cost),
        })
        .collect();
    let costs: Vec<Option<f64>> = compared.iter().map(|c| c.cost).collect();
    let same_cost = if costs.iter().all(Option::is_none) {
        None
    } else {
        Some(
            costs
                .iter()
                .all(|c| matches!((c, costs[0]), (Some(a), Some(b)) if same(*a, b))),
        )
    };
    let min = compared.iter().map(|c| c.expansions).min().unwrap_or(0);
    let max = compared.iter().map(|c| c.expansions).max().unwrap_or(0);
    Ok(Datum::Comparison(Comparison {
        metric: "expansions".into(),
        start: first.start.clone(),
        target: first.target.clone(),
        all_valid: compared.iter().all(|c| c.valid),
        same_input,
        same_cost,
        fewest_expansions: compared
            .iter()
            .filter(|c| c.expansions == min)
            .map(|c| c.node.clone())
            .collect(),
        expansion_spread: max - min,
        runs: compared,
    }))
}

/// What validation proves: the order the plan runs in.
pub struct Validated {
    pub order: Vec<String>,
}

/// The one validator of a plan: schema and versions, known steps and versions, unique node ids,
/// parameters, bindings (ports exist, types equal, one binding per input unless it takes many,
/// none missing), no cycle, the result port, and the identity.
pub fn validate(cat: &Catalogue, plan: &Plan) -> Result<Validated, ContractError> {
    if plan.schema != PLAN_SCHEMA {
        return refuse(
            Reason::UnsupportedVersion,
            "plan.schema",
            format!("'{}' is not {PLAN_SCHEMA}", plan.schema),
        );
    }
    if plan.rules_version != RULES_VERSION {
        return refuse(
            Reason::UnsupportedVersion,
            "plan.rules_version",
            format!(
                "rules version {} is not {RULES_VERSION}, this build's",
                plan.rules_version
            ),
        );
    }
    if plan.catalogue_revision != revision() {
        return refuse(
            Reason::CatalogueRevision,
            "plan.catalogue_revision",
            format!(
                "the plan was made with catalogue {}; this build has {}: plan again",
                short(&plan.catalogue_revision),
                short(revision())
            ),
        );
    }
    let mut steps: BTreeMap<&str, &StepDecl> = BTreeMap::new();
    for (k, n) in plan.nodes.iter().enumerate() {
        let at = format!("plan.nodes[{k}]");
        if n.id == INPUT_NODE || steps.contains_key(n.id.as_str()) {
            return refuse(
                Reason::DuplicateNode,
                &at,
                format!(
                    "two nodes are called '{}', or a node is called '{INPUT_NODE}'",
                    n.id
                ),
            );
        }
        let Some(s) = cat.step(&n.step) else {
            return refuse(
                Reason::UnknownStep,
                &at,
                format!("node {}: the catalogue declares no step {}", n.id, n.step),
            );
        };
        if s.version != n.version {
            return refuse(
                Reason::StepVersion,
                &at,
                format!(
                    "node {}: {} is version {} here, not {}",
                    n.id, s.id, s.version, n.version
                ),
            );
        }
        for p in &s.params {
            let Some(v) = n.params.get(&p.id) else {
                return refuse(
                    Reason::InvalidParam,
                    &at,
                    format!("node {}: parameter {} is missing", n.id, p.id),
                );
            };
            if (p.options.is_empty() && v.is_empty())
                || (!p.options.is_empty() && !p.options.iter().any(|o| &o.id == v))
            {
                return refuse(
                    Reason::InvalidParam,
                    &at,
                    format!("node {}: '{v}' is not a value of {}", n.id, p.id),
                );
            }
        }
        if let Some(extra) = n
            .params
            .keys()
            .find(|k| !s.params.iter().any(|p| &p.id == *k))
        {
            return refuse(
                Reason::InvalidParam,
                &at,
                format!("node {}: {} has no parameter {extra}", n.id, s.label),
            );
        }
        if n.label != planner::label(s, &n.params) {
            return refuse(
                Reason::InvalidParam,
                &at,
                format!("node {}: its label is not the catalogue's", n.id),
            );
        }
        steps.insert(n.id.as_str(), s);
    }
    let port_type = |r: &PortRef, output: bool| -> Option<String> {
        if r.node == INPUT_NODE {
            return (output && r.port == INPUT_PORT).then(|| plan.input.type_id.clone());
        }
        let s = steps.get(r.node.as_str())?;
        let ports = if output { &s.outputs } else { &s.inputs };
        ports
            .iter()
            .find(|p| p.id == r.port)
            .map(|p| p.type_id.clone())
    };
    let mut bound: BTreeMap<(String, String), u32> = BTreeMap::new();
    for (k, e) in plan.edges.iter().enumerate() {
        let at = format!("plan.edges[{k}]");
        let edge = format!(
            "{}.{} → {}.{}",
            e.from.node, e.from.port, e.to.node, e.to.port
        );
        let Some(from) = port_type(&e.from, true) else {
            return refuse(
                Reason::UnknownPort,
                &at,
                format!("{edge}: {}.{} is not an output", e.from.node, e.from.port),
            );
        };
        let Some(to) = port_type(&e.to, false) else {
            return refuse(
                Reason::UnknownPort,
                &at,
                format!("{edge}: {}.{} is not an input", e.to.node, e.to.port),
            );
        };
        if from != to || e.type_id != to {
            let s = steps[e.to.node.as_str()];
            return refuse(
                Reason::PortTypeMismatch,
                &at,
                format!(
                    "{edge}: {} (node {}) reads {} on {}, and {from} cannot feed it",
                    s.label,
                    e.to.node,
                    article(&to),
                    e.to.port
                ),
            );
        }
        let n = bound
            .entry((e.to.node.clone(), e.to.port.clone()))
            .or_default();
        *n += 1;
        let many = steps[e.to.node.as_str()]
            .inputs
            .iter()
            .any(|p| p.id == e.to.port && p.many);
        if *n > 1 && !many {
            return refuse(
                Reason::InputTaken,
                &at,
                format!(
                    "{edge}: input {}.{} already has a binding",
                    e.to.node, e.to.port
                ),
            );
        }
    }
    for n in &plan.nodes {
        for p in &steps[n.id.as_str()].inputs {
            let got = bound
                .get(&(n.id.clone(), p.id.clone()))
                .copied()
                .unwrap_or(0);
            if got < p.min {
                return refuse(
                    Reason::MissingBinding,
                    &format!("nodes.{}", n.id),
                    format!(
                        "node {}: input {} has {got} binding(s); it needs {}",
                        n.id, p.id, p.min
                    ),
                );
            }
        }
    }
    let ids: Vec<String> = plan.nodes.iter().map(|n| n.id.clone()).collect();
    let order = match planner::topo_order(&ids, &plan.edges) {
        Ok(o) => o,
        Err(rest) => {
            return refuse(
                Reason::Cycle,
                "plan.edges",
                cycle_sentence(&rest, &plan.edges),
            )
        }
    };
    let goal = if plan.intent.compare_expansions {
        "compare_expansions"
    } else {
        plan.intent.goal.as_str()
    };
    let want = cat.goal(goal).map(|g| g.result.clone()).unwrap_or_default();
    if plan.result.node == INPUT_NODE
        || port_type(&plan.result, true).as_deref() != Some(want.as_str())
    {
        return refuse(
            Reason::UnknownPort,
            "plan.result",
            format!(
                "{}.{} is not an output of type {want}",
                plan.result.node, plan.result.port
            ),
        );
    }
    if plan.identity != plan.content_identity() {
        return refuse(Reason::IdentityMismatch, "plan.identity", "the identity is not the hash of the plan's content: the plan was changed after it was made");
    }
    // a plan whose identity was redone after an edit is still held to what it says it runs
    if order != plan.order {
        return refuse(
            Reason::InvalidPlan,
            "plan.order",
            format!(
                "the order {} is not {}, the one its bindings give",
                plan.order.join(", "),
                order.join(", ")
            ),
        );
    }
    for n in &plan.nodes {
        for (p, want) in [
            ("start", &plan.intent.start),
            ("target", &plan.intent.target),
        ] {
            if n.params.get(p).is_some_and(|v| v != want) {
                return refuse(
                    Reason::InvalidPlan,
                    &format!("nodes.{}.params.{p}", n.id),
                    format!(
                        "node {} searches with {p} '{}', but the intent's {p} is '{want}'",
                        n.id, n.params[p]
                    ),
                );
            }
        }
    }
    Ok(Validated { order })
}

fn short(s: &str) -> &str {
    &s[..s.len().min(12)]
}

/// A cycle among the nodes Kahn could not order, as a path that returns to its start.
fn cycle_sentence(rest: &[String], edges: &[Binding]) -> String {
    let next = |n: &str| -> Option<String> {
        let mut t: Vec<&String> = edges
            .iter()
            .filter(|e| e.from.node == n && rest.contains(&e.to.node))
            .map(|e| &e.to.node)
            .collect();
        t.sort();
        t.first().map(|s| s.to_string())
    };
    let mut path = vec![rest[0].clone()];
    while let Some(n) = next(path.last().expect("not empty")) {
        if let Some(i) = path.iter().position(|p| *p == n) {
            path.push(n);
            path.drain(..i);
            break;
        }
        path.push(n);
    }
    format!(
        "a cycle {}: a step cannot depend on its own result",
        path.join(" → ")
    )
}

/// Execute a validated plan on its input, node by node in order.
pub fn execute(
    cat: &Catalogue,
    plan: &Plan,
    order: &[String],
    input: Datum,
) -> Result<(Vec<NodeRun>, Datum), ContractError> {
    let mut values: BTreeMap<PortRef, Datum> = BTreeMap::new();
    values.insert(
        PortRef {
            node: INPUT_NODE.into(),
            port: INPUT_PORT.into(),
        },
        input,
    );
    let mut runs = Vec::new();
    for id in order {
        let node = plan.node(id).expect("validated");
        let step = cat.step(&node.step).expect("validated");
        let mut inputs: Inputs = BTreeMap::new();
        for e in plan.edges.iter().filter(|e| &e.to.node == id) {
            inputs
                .entry(e.to.port.clone())
                .or_default()
                .push((e.from.node.clone(), values[&e.from].clone()));
        }
        // right before the node: its preconditions, and the requirements of its chosen options,
        // against the facts of the graph it reads
        let facts: Vec<String> = inputs
            .values()
            .flatten()
            .filter_map(|(_, d)| {
                if let Datum::Graph(g) = d {
                    Some(g.facts.clone())
                } else {
                    None
                }
            })
            .flatten()
            .collect();
        let graph = inputs.values().flatten().find_map(|(_, d)| {
            if let Datum::Graph(g) = d {
                Some(g)
            } else {
                None
            }
        });
        let mut needs: Vec<&String> = step.preconditions.iter().collect();
        for p in &step.params {
            if let Some(o) = node
                .params
                .get(&p.id)
                .and_then(|v| p.options.iter().find(|o| &o.id == v))
            {
                needs.extend(&o.requires);
            }
        }
        if let Some(missing) = needs
            .into_iter()
            .find(|f| graph.is_some() && !facts.contains(f))
        {
            let why = graph.map_or(String::new(), |g| g.evidence(missing));
            return refuse(
                Reason::MissingPrecondition,
                &format!("nodes.{id}"),
                format!(
                    "{} (node {id}) needs {missing}, but {why}; it did not run",
                    node.label
                ),
            );
        }
        #[cfg(test)]
        CALLS.with(|c| c.set(c.get() + 1));
        let out = executor(&step.executor)(step, node, &inputs)?;
        assert_eq!(
            out.type_id(),
            step.outputs[0].type_id,
            "executor {} answered a {}",
            step.executor,
            out.type_id()
        );
        runs.push(NodeRun {
            id: id.clone(),
            step: step.id.clone(),
            status: "done".into(),
            outputs: [(step.outputs[0].id.clone(), out.report())]
                .into_iter()
                .collect(),
        });
        values.insert(
            PortRef {
                node: id.clone(),
                port: step.outputs[0].id.clone(),
            },
            out,
        );
    }
    let result = values.remove(&plan.result).expect("validated");
    Ok((runs, result))
}

fn input_datum(r: &planner::Resolved) -> Datum {
    match &r.table {
        Some(text) => Datum::Table {
            text: text.clone(),
            sha256: r.summary.sha256.clone(),
            rows: r.summary.edges,
        },
        None => Datum::Graph(r.graph.clone()),
    }
}

/// Run a plan: validate it, read the input, check it is the input the plan was made for, and
/// execute.
pub fn run(cat: &Catalogue, req: &RunRequest) -> Result<RunResult, ContractError> {
    check_version(req.contract_version)?;
    let v = validate(cat, &req.plan)?;
    let resolved = planner::resolve(cat, &req.input)?;
    let (have, said) = (&resolved.summary, &req.plan.input);
    if (&have.sha256, &have.type_id) == (&said.sha256, &said.type_id)
        && (&have.facts, have.vertices, have.edges) != (&said.facts, said.vertices, said.edges)
    {
        return refuse(
            Reason::InvalidPlan,
            "plan.input",
            format!(
                "the plan says its input has {} vertices, {} edges and facts {}; it has {}, {} and {}",
                said.vertices,
                said.edges,
                said.facts.join(", "),
                have.vertices,
                have.edges,
                have.facts.join(", ")
            ),
        );
    }
    if (&resolved.summary.sha256, &resolved.summary.type_id)
        != (&req.plan.input.sha256, &req.plan.input.type_id)
    {
        return refuse(
            Reason::InputMismatch,
            "input",
            format!(
                "the plan was made for input {} ({} edges); this is {} ({} edges): plan again",
                short(&req.plan.input.sha256),
                req.plan.input.edges,
                short(&resolved.summary.sha256),
                resolved.summary.edges
            ),
        );
    }
    let input = input_datum(&resolved);
    let input_json = json!({ "kind": resolved.summary.kind, "sha256": resolved.summary.sha256, "type": resolved.summary.type_id, "edges": resolved.summary.edges });
    let (nodes, result) = execute(cat, &req.plan, &v.order, input)?;
    Ok(RunResult {
        capability: RUN_ID.into(),
        contract_version: CONTRACT_VERSION,
        plan_identity: req.plan.identity.clone(),
        input: input_json,
        nodes,
        result_type: result.type_id().into(),
        result: result.report(),
    })
}

/// The input of one declared step run alone: its inputs by port and its parameters.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StepRequest {
    #[serde(default = "super::default_version")]
    pub contract_version: u32,
    /// The source of the step's first input: a fixture, a CSV, or a typed graph.
    pub input: InputSource,
    #[serde(default)]
    pub params: BTreeMap<String, String>,
}

/// Run one step on an input: the same validation and preconditions as inside a plan. A step
/// whose input is a list of results (a comparison) runs only inside a plan.
pub fn run_step(cat: &Catalogue, id: &str, req: &StepRequest) -> Result<Value, ContractError> {
    check_version(req.contract_version)?;
    let Some(step) = cat.step(id) else {
        return refuse(
            Reason::UnknownStep,
            "step",
            format!("the catalogue declares no step {id}"),
        );
    };
    if step.inputs.len() != 1 {
        return refuse(
            Reason::MissingBinding,
            "input",
            format!(
                "{} reads {} inputs; run it inside a plan",
                step.label,
                step.inputs.len()
            ),
        );
    }
    let resolved = planner::resolve(cat, &req.input)?;
    let datum = input_datum(&resolved);
    if datum.type_id() != step.inputs[0].type_id {
        return refuse(
            Reason::PortTypeMismatch,
            "input",
            format!(
                "{} reads {}, which input.kind {} provides; this input is {}",
                step.label,
                article(&step.inputs[0].type_id),
                planner::source_kinds(&step.inputs[0].type_id)
                    .iter()
                    .map(|k| format!("\"{k}\""))
                    .collect::<Vec<_>>()
                    .join(" or "),
                article(datum.type_id())
            ),
        );
    }
    let mut params = req.params.clone();
    for p in &step.params {
        if !params.contains_key(&p.id) {
            if let Some(o) = p.options.iter().find(|o| !o.informed) {
                params.insert(p.id.clone(), o.id.clone());
            }
        }
    }
    let node = PlanNode {
        id: "step".into(),
        step: step.id.clone(),
        version: step.version,
        label: planner::label(step, &params),
        params,
    };
    let plan = Plan {
        schema: PLAN_SCHEMA.into(),
        rules_version: RULES_VERSION,
        catalogue_revision: revision().into(),
        intent: super::intent::Intent {
            goal: "shortest_path".into(),
            start: String::new(),
            target: String::new(),
            compare_expansions: false,
            heuristic: Default::default(),
        },
        input: resolved.summary.clone(),
        nodes: vec![node.clone()],
        edges: vec![Binding {
            from: PortRef {
                node: INPUT_NODE.into(),
                port: INPUT_PORT.into(),
            },
            to: PortRef {
                node: "step".into(),
                port: step.inputs[0].id.clone(),
            },
            type_id: step.inputs[0].type_id.clone(),
        }],
        order: vec!["step".into()],
        result: PortRef {
            node: "step".into(),
            port: step.outputs[0].id.clone(),
        },
        decisions: vec![],
        identity: String::new(),
    };
    // a step's own checks: its parameters as a plan node, then its preconditions and its run
    for p in &step.params {
        let v = &node.params.get(&p.id).cloned().unwrap_or_default();
        if (p.options.is_empty() && v.is_empty())
            || (!p.options.is_empty() && !p.options.iter().any(|o| &o.id == v))
        {
            return refuse(
                Reason::InvalidParam,
                &format!("params.{}", p.id),
                format!("'{v}' is not a value of {}", p.id),
            );
        }
    }
    if let Some(extra) = node
        .params
        .keys()
        .find(|k| !step.params.iter().any(|p| &p.id == *k))
    {
        return refuse(
            Reason::InvalidParam,
            &format!("params.{extra}"),
            format!("{} has no parameter {extra}", step.label),
        );
    }
    let (_, out) = execute(cat, &plan, &plan.order, datum)?;
    Ok(out.to_json())
}

/// A type's name with its indefinite article: "an EdgeTable", "a WeightedDigraph".
pub fn article(type_id: &str) -> String {
    let an = type_id.starts_with(|c: char| "AEIOUaeiou".contains(c));
    format!("{} {type_id}", if an { "an" } else { "a" })
}

/// An edge, for tests and callers that build typed graphs.
pub fn edge(from: &str, to: &str, cost: f64) -> EdgeIn {
    EdgeIn {
        from: from.into(),
        to: to.into(),
        cost,
    }
}
