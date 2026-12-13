//! The planner: a normalised intent, the facts read from the input and the catalogue's
//! declarations → the canonical plan. Nothing in here names an algorithm: steps are chosen by
//! the types they read and write, their preconditions and their parameters' options, under the
//! rules of `RULES_VERSION` (see `RULES` in the module root), ties broken by capability id.
use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use super::catalogue::{Catalogue, StepDecl};
use super::digraph::{Digraph, TypedGraph};
use super::intent::{HeuristicChoice, Intent};
use super::{
    check_version, refuse, revision, sha256, ContractError, Reason, PLAN_SCHEMA, RULES_VERSION,
};

/// The node id a binding uses for the plan's input.
pub const INPUT_NODE: &str = "input";
/// The port of the plan's input.
pub const INPUT_PORT: &str = "data";

/// Where the input comes from: a fixture of the catalogue by id, a CSV's text, or a typed graph.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum InputSource {
    /// A fixture the catalogue declares: a reproducible reference, its bytes in every build.
    Fixture { id: String },
    /// An edge table's text; every row is a directed edge.
    Csv { text: String },
    /// A graph given as data.
    Graph { graph: TypedGraph },
}

/// The type of the value each input source provides, by its `kind`: a fixture and a CSV are an
/// edge table's text, a typed graph is already a graph. `resolve` reads it, and a step's own
/// capability offers only the kinds whose type its port reads (#60).
pub const SOURCE_TYPES: [(&str, &str); 3] = [
    ("fixture", "EdgeTable"),
    ("csv", "EdgeTable"),
    ("graph", "WeightedDigraph"),
];

/// The type an input source of this kind provides.
pub fn source_type(kind: &str) -> &'static str {
    SOURCE_TYPES
        .iter()
        .find(|(k, _)| *k == kind)
        .map(|(_, t)| *t)
        .expect("a declared input kind")
}

/// The input kinds that provide a value of this type.
pub fn source_kinds(type_id: &str) -> Vec<&'static str> {
    SOURCE_TYPES
        .iter()
        .filter(|(_, t)| *t == type_id)
        .map(|(k, _)| *k)
        .collect()
}

/// What the plan records of its input: enough to check it is the same data, never the data.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct InputSummary {
    /// `fixture`, `csv` or `graph`.
    pub kind: String,
    /// The fixture's id, for a fixture.
    pub fixture: Option<String>,
    /// The SHA-256 of the CSV's bytes, or of the typed graph's JSON.
    pub sha256: String,
    /// The type of the value the input provides (`EdgeTable` or `WeightedDigraph`).
    #[serde(rename = "type")]
    pub type_id: String,
    /// The facts read from the data.
    pub facts: Vec<String>,
    pub vertices: u32,
    pub edges: u32,
}

/// One end of a binding: a node's port, or the plan's input (`input.data`).
#[derive(Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PortRef {
    pub node: String,
    pub port: String,
}

/// An output bound to an input: the edges of the plan's graph.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Binding {
    pub from: PortRef,
    pub to: PortRef,
    #[serde(rename = "type")]
    pub type_id: String,
}

/// A step instance.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlanNode {
    pub id: String,
    pub step: String,
    pub version: u32,
    /// The step's label with the label of each chosen option, from the catalogue.
    pub label: String,
    pub params: BTreeMap<String, String>,
}

/// A decision of the planner: a stable code, a sentence, and the facts that support it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Decision {
    /// The node it concerns; null for the input.
    pub node: Option<String>,
    pub code: String,
    pub text: String,
    pub facts: Vec<String>,
}

/// The canonical plan (`algoglyph.workflow-plan/v1`).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub schema: String,
    pub rules_version: u32,
    pub catalogue_revision: String,
    pub intent: Intent,
    pub input: InputSummary,
    /// In execution order.
    pub nodes: Vec<PlanNode>,
    pub edges: Vec<Binding>,
    /// Kahn's order, ties by node id.
    pub order: Vec<String>,
    /// The output that answers the intent.
    pub result: PortRef,
    pub decisions: Vec<Decision>,
    /// SHA-256 of this plan's JSON with `identity` empty.
    pub identity: String,
}

impl Plan {
    /// The identity the plan's content hashes to.
    pub fn content_identity(&self) -> String {
        let mut bare = self.clone();
        bare.identity = String::new();
        sha256::hex(
            serde_json::to_string(&bare)
                .expect("a plan serialises")
                .as_bytes(),
        )
    }

    pub fn node(&self, id: &str) -> Option<&PlanNode> {
        self.nodes.iter().find(|n| n.id == id)
    }
}

/// The input of `algoglyph.workflow.plan`.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlanRequest {
    #[serde(default = "super::default_version")]
    pub contract_version: u32,
    pub intent: Intent,
    pub input: InputSource,
}

/// The input read and validated: its summary, the value it provides and its graph.
pub struct Resolved {
    pub summary: InputSummary,
    pub graph: Digraph,
    /// The CSV text, when the input is a table.
    pub table: Option<String>,
}

/// Read an input source: a fixture by id, a CSV or a typed graph, validated into a digraph.
pub fn resolve(cat: &Catalogue, src: &InputSource) -> Result<Resolved, ContractError> {
    let (kind, fixture, text, graph) = match src {
        InputSource::Fixture { id } => {
            let Some(text) = cat.fixture(id).and(super::catalogue::fixture_text(id)) else {
                let known: Vec<&str> = cat.fixtures.iter().map(|f| f.id.as_str()).collect();
                return refuse(
                    Reason::UnknownFixture,
                    "input.id",
                    format!("no fixture '{id}'; the catalogue has {}", known.join(", ")),
                );
            };
            (
                "fixture",
                Some(id.clone()),
                Some(text.to_string()),
                Digraph::from_csv(text)?,
            )
        }
        InputSource::Csv { text } => ("csv", None, Some(text.clone()), Digraph::from_csv(text)?),
        InputSource::Graph { graph } => ("graph", None, None, Digraph::from_typed(graph)?),
    };
    let type_id = source_type(kind);
    let summary = InputSummary {
        kind: kind.into(),
        fixture,
        sha256: graph.source.clone(),
        type_id: type_id.into(),
        facts: graph.facts.clone(),
        vertices: graph.vertices.len() as u32,
        edges: graph.edges.len() as u32,
    };
    Ok(Resolved {
        summary,
        graph,
        table: text,
    })
}

fn node_id(step: &str, taken: &[PlanNode]) -> String {
    let base = step.rsplit('.').next().unwrap_or(step).to_string();
    let mut id = base.clone();
    let mut k = 2;
    while id == INPUT_NODE || taken.iter().any(|n| n.id == id) {
        id = format!("{base}-{k}");
        k += 1;
    }
    id
}

/// The display label: the step's, then each chosen option's.
pub fn label(step: &StepDecl, params: &BTreeMap<String, String>) -> String {
    let mut l = step.label.clone();
    for p in step.params.iter().filter(|p| !p.options.is_empty()) {
        if let Some(o) = params
            .get(&p.id)
            .and_then(|v| p.options.iter().find(|o| &o.id == v))
        {
            l = format!("{l} · {}", o.label);
        }
    }
    l
}

/// A search candidate: a step, its params, and whether it estimates (an informed option).
struct Candidate<'a> {
    step: &'a StepDecl,
    params: BTreeMap<String, String>,
    has_heuristic: bool,
    informed: bool,
    reason: Decision,
}

struct Builder<'a> {
    cat: &'a Catalogue,
    graph: &'a Digraph,
    facts: Vec<String>,
    input_type: String,
    nodes: Vec<PlanNode>,
    edges: Vec<Binding>,
    decisions: Vec<Decision>,
    provided: BTreeMap<String, PortRef>,
}

impl<'a> Builder<'a> {
    fn holds(&self, fact: &str) -> bool {
        self.facts.iter().any(|f| f == fact)
    }

    fn add(&mut self, step: &StepDecl, params: BTreeMap<String, String>) -> String {
        let id = node_id(&step.id, &self.nodes);
        self.nodes.push(PlanNode {
            id: id.clone(),
            step: step.id.clone(),
            version: step.version,
            label: label(step, &params),
            params,
        });
        id
    }

    /// One output of type `ty`: the input itself, or an adapter chain from it (depth ≤ 3,
    /// adapters chosen by capability id), each adapter added once.
    fn provide(&mut self, ty: &str, depth: u32) -> Option<PortRef> {
        if ty == self.input_type {
            return Some(PortRef {
                node: INPUT_NODE.into(),
                port: super::planner::INPUT_PORT.into(),
            });
        }
        if let Some(p) = self.provided.get(ty) {
            return Some(p.clone());
        }
        if depth == 0 {
            return None;
        }
        let cat = self.cat;
        let mut adapters: Vec<&StepDecl> = cat
            .steps
            .iter()
            .filter(|s| {
                s.params.is_empty()
                    && s.inputs.len() == 1
                    && !s.inputs[0].many
                    && s.outputs[0].type_id == ty
            })
            .filter(|s| s.preconditions.iter().all(|p| self.holds(p)))
            .collect();
        adapters.sort_by(|a, b| a.id.cmp(&b.id));
        for a in adapters {
            let Some(from) = self.provide(&a.inputs[0].type_id, depth - 1) else {
                continue;
            };
            let id = self.add(a, BTreeMap::new());
            self.edges.push(Binding {
                from,
                to: PortRef {
                    node: id.clone(),
                    port: a.inputs[0].id.clone(),
                },
                type_id: a.inputs[0].type_id.clone(),
            });
            let out = PortRef {
                node: id.clone(),
                port: a.outputs[0].id.clone(),
            };
            self.decisions.push(Decision {
                node: Some(id),
                code: "adapter".into(),
                text: format!(
                    "The input is of type {} and the next steps read {}: {} converts it.",
                    self.type_label(&a.inputs[0].type_id),
                    self.type_label(ty),
                    a.label
                ),
                facts: a.guarantees.clone(),
            });
            self.provided.insert(ty.to_string(), out.clone());
            return Some(out);
        }
        None
    }

    fn type_label(&self, ty: &str) -> String {
        self.cat
            .types
            .iter()
            .find(|t| t.id == ty)
            .map_or(ty.to_string(), |t| t.label.clone())
    }

    /// Every step that answers with `ty` from what can be provided, with its params chosen, or
    /// the reason it does not apply.
    fn candidates(&mut self, ty: &str, intent: &Intent) -> (Vec<Candidate<'a>>, Vec<String>) {
        let cat = self.cat;
        let mut steps: Vec<&StepDecl> = cat
            .steps
            .iter()
            .filter(|s| s.outputs[0].type_id == ty && !s.inputs.iter().any(|p| p.many))
            .collect();
        steps.sort_by(|a, b| a.id.cmp(&b.id));
        let (mut ok, mut refused) = (Vec::new(), Vec::new());
        for s in steps {
            let would = node_id(&s.id, &self.nodes);
            let unmet: Vec<&String> = s.preconditions.iter().filter(|p| !self.holds(p)).collect();
            if let Some(p) = unmet.first() {
                refused.push(format!(
                    "{} (node {would}) needs {p}, but {}",
                    s.label,
                    self.evidence(p)
                ));
                continue;
            }
            let mut params = BTreeMap::new();
            let (mut has_heuristic, mut informed) = (false, false);
            let mut reason = Decision {
                node: None,
                code: "preconditions_hold".into(),
                text: format!(
                    "{}: the input proves {}.",
                    s.label,
                    s.preconditions.join(" and ")
                ),
                facts: s.preconditions.clone(),
            };
            let mut skip = None;
            for p in &s.params {
                match p.kind.as_str() {
                    "vertex" => {
                        let v = if p.id == "start" {
                            &intent.start
                        } else {
                            &intent.target
                        };
                        params.insert(p.id.clone(), v.clone());
                    }
                    _ => {
                        has_heuristic = true;
                        let holds = |o: &&super::catalogue::OptionDecl| {
                            o.requires.iter().all(|f| self.holds(f))
                        };
                        let first_informed = p.options.iter().find(|o| o.informed && holds(o));
                        let uninformed = p
                            .options
                            .iter()
                            .find(|o| !o.informed)
                            .expect("the gate requires one");
                        let chosen = match intent.heuristic {
                            HeuristicChoice::Zero => uninformed,
                            HeuristicChoice::Auto => first_informed.unwrap_or(uninformed),
                            HeuristicChoice::Informed => match first_informed {
                                Some(o) => o,
                                None => {
                                    let o = p
                                        .options
                                        .iter()
                                        .find(|o| o.informed)
                                        .expect("an informed option");
                                    skip = Some(format!(
                                        "an informed heuristic for {} (node {would}) needs {}: {}; but {}",
                                        s.label,
                                        o.requires.join(" and "),
                                        o.needs,
                                        self.evidence(&o.requires[0])
                                    ));
                                    uninformed
                                }
                            },
                        };
                        informed = chosen.informed;
                        params.insert(p.id.clone(), chosen.id.clone());
                        reason = if chosen.informed {
                            Decision {
                                node: None,
                                code: "admissible_heuristic".into(),
                                text: format!("{}: {} is admissible on this input, so A* may expand fewer vertices.", s.label, chosen.label),
                                facts: chosen.requires.clone(),
                            }
                        } else if intent.heuristic == HeuristicChoice::Zero {
                            Decision {
                                node: None,
                                code: "heuristic_requested".into(),
                                text: format!("{}: {} as the intent asks.", s.label, chosen.label),
                                facts: vec![],
                            }
                        } else {
                            let o = p.options.iter().find(|o| o.informed);
                            let why = if self.holds("no_geometry") {
                                "The input carries no coordinates".to_string()
                            } else {
                                format!(
                                    "The input does not prove {}",
                                    o.map_or("an estimate".into(), |o| o.requires.join(" and "))
                                )
                            };
                            Decision {
                                node: None,
                                code: "no_admissible_heuristic".into(),
                                text: format!("{why}, so no admissible estimate is known: {}. It then expands exactly what a search without an estimate expands.", chosen.label),
                                facts: self.facts.iter().filter(|f| *f == "no_geometry").cloned().collect(),
                            }
                        };
                    }
                }
            }
            if let Some(why) = skip {
                refused.push(why);
                continue;
            }
            ok.push(Candidate {
                step: s,
                params,
                has_heuristic,
                informed,
                reason,
            });
        }
        (ok, refused)
    }

    fn evidence(&self, fact: &str) -> String {
        self.graph.evidence(fact)
    }
}

/// Kahn's order over the plan's nodes, ready nodes taken in id order; `Err(rest)` on a cycle.
pub fn topo_order(ids: &[String], edges: &[Binding]) -> Result<Vec<String>, Vec<String>> {
    let mut indeg: BTreeMap<&str, usize> = ids.iter().map(|i| (i.as_str(), 0)).collect();
    let mut next: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for e in edges {
        if e.from.node == INPUT_NODE || !indeg.contains_key(e.from.node.as_str()) {
            continue;
        }
        *indeg
            .get_mut(e.to.node.as_str())
            .expect("bound nodes exist") += 1;
        next.entry(e.from.node.as_str())
            .or_default()
            .push(e.to.node.as_str());
    }
    let mut ready: std::collections::BTreeSet<&str> = indeg
        .iter()
        .filter(|(_, d)| **d == 0)
        .map(|(k, _)| *k)
        .collect();
    let mut order = Vec::new();
    while let Some(id) = ready.pop_first() {
        order.push(id.to_string());
        for t in next.get(id).cloned().unwrap_or_default() {
            let d = indeg.get_mut(t).expect("exists");
            *d -= 1;
            if *d == 0 {
                ready.insert(t);
            }
        }
    }
    if order.len() == ids.len() {
        Ok(order)
    } else {
        Err(ids.iter().filter(|i| !order.contains(i)).cloned().collect())
    }
}

/// Plan an intent over an input.
pub fn plan(cat: &Catalogue, req: &PlanRequest) -> Result<Plan, ContractError> {
    check_version(req.contract_version)?;
    let input = resolve(cat, &req.input)?;
    let intent = &req.intent;
    if cat.goal(&intent.goal).is_none() || intent.goal == "compare_expansions" {
        let known: Vec<&str> = cat
            .goals
            .iter()
            .filter(|g| g.id != "compare_expansions")
            .map(|g| g.id.as_str())
            .collect();
        return refuse(
            Reason::UnsupportedGoal,
            "intent.goal",
            format!(
                "'{}' is not a goal; the catalogue has {}",
                intent.goal,
                known.join(", ")
            ),
        );
    }
    for (field, v) in [
        ("intent.start", &intent.start),
        ("intent.target", &intent.target),
    ] {
        if input.graph.index(v).is_none() {
            let mut some: Vec<&str> = input
                .graph
                .vertices
                .iter()
                .map(String::as_str)
                .take(12)
                .collect();
            if input.graph.vertices.len() > 12 {
                some.push("…");
            }
            return refuse(
                Reason::UnknownVertex,
                field,
                format!("the input has no vertex '{v}'; it has {}", some.join(", ")),
            );
        }
    }
    let mut plan = build(cat, intent, &input)?;
    plan.identity = plan.content_identity();
    super::runner::validate(cat, &plan)?;
    Ok(plan)
}

fn build(cat: &Catalogue, intent: &Intent, input: &Resolved) -> Result<Plan, ContractError> {
    let mut b = Builder {
        cat,
        graph: &input.graph,
        facts: input.summary.facts.clone(),
        input_type: input.summary.type_id.clone(),
        nodes: Vec::new(),
        edges: Vec::new(),
        decisions: Vec::new(),
        provided: BTreeMap::new(),
    };
    let directed = if input.table.is_some() {
        "Every row of the table is a directed edge from → to. "
    } else {
        ""
    };
    b.decisions.push(Decision {
        node: None,
        code: "input_facts".into(),
        text: format!("{directed}Read from the data: {}.", b.facts.join(", ")),
        facts: b.facts.clone(),
    });
    let path_type = cat.goal(&intent.goal).expect("checked").result.clone();
    let (cands, refused) = b.candidates(&path_type, intent);
    if intent.heuristic == HeuristicChoice::Informed && !cands.iter().any(|c| c.informed) {
        let why: Vec<&String> = refused
            .iter()
            .filter(|r| r.starts_with("an informed"))
            .collect();
        let why = if why.is_empty() {
            "no step offers one".to_string()
        } else {
            why.iter()
                .map(|s| s.as_str())
                .collect::<Vec<_>>()
                .join("; ")
        };
        return refuse(
            Reason::MissingPrecondition,
            "intent.heuristic",
            format!("An informed heuristic was asked for, but {why}. Nothing ran."),
        );
    }
    let mut chosen: Vec<Candidate> = if intent.compare_expansions {
        let mut c = cands;
        c.sort_by(|x, y| {
            x.has_heuristic
                .cmp(&y.has_heuristic)
                .then(x.step.id.cmp(&y.step.id))
        });
        c
    } else {
        let explicit = intent.heuristic != HeuristicChoice::Auto;
        let pick = cands
            .iter()
            .position(|c| c.informed)
            .or_else(|| {
                if explicit {
                    cands.iter().position(|c| c.has_heuristic)
                } else {
                    None
                }
            })
            .or_else(|| cands.iter().position(|c| !c.has_heuristic))
            .or(if cands.is_empty() { None } else { Some(0) });
        let mut c = cands;
        match pick {
            Some(i) => vec![c.swap_remove(i)],
            None => Vec::new(),
        }
    };
    let needed = if intent.compare_expansions { 2 } else { 1 };
    if chosen.len() < needed {
        let mut why = refused.clone();
        if why.is_empty() {
            why.push(format!("only {} search applies", chosen.len()));
        }
        let what = if intent.compare_expansions {
            "Comparing needs two applicable searches"
        } else {
            "No search applies to this input"
        };
        return refuse(
            Reason::MissingPrecondition,
            "input",
            format!("{what}: {}. Nothing ran.", why.join("; ")),
        );
    }
    for r in &refused {
        b.decisions.push(Decision {
            node: None,
            code: "precondition_unmet".into(),
            text: format!("Not planned: {r}."),
            facts: vec![],
        });
    }
    let mut solvers = Vec::new();
    for c in chosen.iter_mut() {
        let port = c.step.inputs[0].clone();
        let from = b.provide(&port.type_id, 3).ok_or_else(|| {
            ContractError::new(
                Reason::MissingPrecondition,
                Some("input"),
                format!(
                    "nothing turns the input into a {} for {}",
                    port.type_id, c.step.label
                ),
            )
        })?;
        let id = b.add(c.step, c.params.clone());
        b.edges.push(Binding {
            from,
            to: PortRef {
                node: id.clone(),
                port: port.id.clone(),
            },
            type_id: port.type_id.clone(),
        });
        c.reason.node = Some(id.clone());
        solvers.push((id, c.step.outputs[0].id.clone()));
    }
    let single = chosen.len() == 1;
    for c in chosen {
        b.decisions.push(c.reason);
    }
    let result = if intent.compare_expansions {
        let compare_type = cat
            .goal("compare_expansions")
            .map(|g| g.result.clone())
            .unwrap_or_default();
        let mut joins: Vec<&StepDecl> = cat
            .steps
            .iter()
            .filter(|s| s.outputs[0].type_id == compare_type)
            .collect();
        joins.sort_by(|a, b| a.id.cmp(&b.id));
        let Some(join) = joins
            .into_iter()
            .find(|s| s.preconditions.iter().all(|p| b.holds(p)))
        else {
            return refuse(
                Reason::UnsupportedGoal,
                "intent.compare_expansions",
                "the catalogue declares no comparison that applies",
            );
        };
        let id = b.add(join, BTreeMap::new());
        for port in &join.inputs {
            if port.type_id == path_type {
                for (s, out) in &solvers {
                    b.edges.push(Binding {
                        from: PortRef {
                            node: s.clone(),
                            port: out.clone(),
                        },
                        to: PortRef {
                            node: id.clone(),
                            port: port.id.clone(),
                        },
                        type_id: port.type_id.clone(),
                    });
                }
            } else {
                let from = b.provide(&port.type_id, 3).ok_or_else(|| {
                    ContractError::new(
                        Reason::MissingPrecondition,
                        Some("input"),
                        format!("nothing provides a {} for {}", port.type_id, join.label),
                    )
                })?;
                b.edges.push(Binding {
                    from,
                    to: PortRef {
                        node: id.clone(),
                        port: port.id.clone(),
                    },
                    type_id: port.type_id.clone(),
                });
            }
        }
        let labels: Vec<String> = solvers
            .iter()
            .filter_map(|(s, _)| b.nodes.iter().find(|n| &n.id == s).map(|n| n.label.clone()))
            .collect();
        b.decisions.push(Decision {
            node: Some(id.clone()),
            code: "compare_all_applicable".into(),
            text: format!(
                "Compare asked: {} run on the same graph, start and target, joined by {}.",
                labels.join(" and "),
                join.label
            ),
            facts: vec![],
        });
        PortRef {
            node: id,
            port: join.outputs[0].id.clone(),
        }
    } else {
        let (id, port) = solvers[0].clone();
        let n = b.nodes.iter().find(|n| n.id == id).expect("added");
        let step = cat.step(&n.step).expect("declared");
        let informed = step.params.iter().any(|p| {
            p.options
                .iter()
                .any(|o| o.informed && n.params.get(&p.id) == Some(&o.id))
        });
        let (code, text) = if informed {
            (
                "informed_search",
                format!("One search asked: {} uses an admissible estimate.", n.label),
            )
        } else if step.params.iter().any(|p| !p.options.is_empty()) {
            (
                "heuristic_requested",
                format!("One search asked: {} as the intent requests.", n.label),
            )
        } else {
            ("baseline_search", format!("One search asked and no admissible estimate is known: {} alone answers it; A* with h = 0 would expand the same vertices.", n.label))
        };
        debug_assert!(single);
        b.decisions.push(Decision {
            node: Some(id.clone()),
            code: code.into(),
            text,
            facts: vec![],
        });
        PortRef { node: id, port }
    };
    let ids: Vec<String> = b.nodes.iter().map(|n| n.id.clone()).collect();
    let order = topo_order(&ids, &b.edges).expect("the planner adds edges forward only");
    let mut nodes = b.nodes;
    nodes.sort_by_key(|n| order.iter().position(|o| o == &n.id));
    let mut edges = b.edges;
    // by the node and port they feed; bindings into one port keep the order they were made in
    // (a comparison's searches: those without a heuristic first, then by capability id)
    edges.sort_by(|x, y| {
        let at = |r: &PortRef| order.iter().position(|o| o == &r.node).map_or(0, |p| p + 1);
        (at(&x.to), &x.to.port).cmp(&(at(&y.to), &y.to.port))
    });
    Ok(Plan {
        schema: PLAN_SCHEMA.into(),
        rules_version: RULES_VERSION,
        catalogue_revision: revision().into(),
        intent: intent.clone(),
        input: input.summary.clone(),
        nodes,
        edges,
        order,
        result,
        decisions: b.decisions,
        identity: String::new(),
    })
}
