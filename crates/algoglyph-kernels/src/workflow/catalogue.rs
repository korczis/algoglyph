//! The declarations every workflow is built from (`catalogue.json`, the one canonical source),
//! the fixtures' bytes, and the gate that holds the declarations to the executor registry.
//! The manifest (`public/capabilities.json`), the MCP tool list and the page's catalogue are
//! derived from what is loaded here.
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

use super::sha256;

/// The declarations, as committed.
pub const CATALOGUE_JSON: &str = include_str!("catalogue.json");
/// The catalogue's schema.
pub const CATALOGUE_SCHEMA: &str = "algoglyph.workflow-catalogue/v1";

/// Every fixture's bytes by id: the catalogue declares each one with its digest.
pub const FIXTURES: [(&str, &str); 1] = [(
    "sample-map",
    include_str!("../../fixtures/workflow/sample-map.csv"),
)];

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Catalogue {
    pub schema: String,
    pub types: Vec<TypeDecl>,
    pub metrics: Vec<MetricDecl>,
    pub goals: Vec<GoalDecl>,
    pub steps: Vec<StepDecl>,
    pub fixtures: Vec<FixtureDecl>,
    pub examples: Vec<ExampleDecl>,
    pub vocabulary: Vec<Vocabulary>,
    pub endpoints: Vec<Endpoints>,
}

/// A type a port carries; `renderer` names how the page draws a value of it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TypeDecl {
    pub id: String,
    pub label: String,
    pub summary: String,
    pub renderer: Option<String>,
    pub fields: Vec<FieldDecl>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FieldDecl {
    pub key: String,
    pub label: String,
    pub unit: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MetricDecl {
    pub id: String,
    pub label: String,
    pub unit: String,
    pub definition: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GoalDecl {
    pub id: String,
    pub label: String,
    pub summary: String,
    /// The type of the value that answers it.
    pub result: String,
}

/// An executable step: what it reads and writes, what it needs and promises, and the executor
/// registered for it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StepDecl {
    pub id: String,
    pub version: u32,
    pub label: String,
    pub summary: String,
    pub executor: String,
    pub inputs: Vec<PortDecl>,
    pub outputs: Vec<PortDecl>,
    pub params: Vec<ParamDecl>,
    /// Facts the input must carry for the step to run.
    pub preconditions: Vec<String>,
    pub guarantees: Vec<String>,
    /// The catalogue entry whose plate shows the algorithm (`#/p/<id>`).
    pub plate: Option<String>,
    pub tags: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PortDecl {
    pub id: String,
    pub label: String,
    #[serde(rename = "type")]
    pub type_id: String,
    /// Whether the input takes several bindings.
    pub many: bool,
    /// The fewest bindings an input needs.
    pub min: u32,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ParamDecl {
    pub id: String,
    pub label: String,
    /// `vertex` (a vertex name of the input) or `heuristic` (one of `options`).
    pub kind: String,
    pub options: Vec<OptionDecl>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct OptionDecl {
    pub id: String,
    pub label: String,
    /// Whether the option estimates the distance left (an informed heuristic).
    pub informed: bool,
    /// Facts that prove the option admissible.
    pub requires: Vec<String>,
    /// The data that would prove it, in words, for a refusal.
    pub needs: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FixtureDecl {
    pub id: String,
    pub label: String,
    pub file: String,
    pub sha256: String,
    pub start: String,
    pub target: String,
    /// The optimal cost from start to target, computed independently (test/workflow.test.ts).
    pub optimal_cost: f64,
    pub note: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ExampleDecl {
    pub id: String,
    pub label: String,
    pub lang: String,
    pub text: String,
    pub fixture: String,
}

/// Phrases (folded: lower case, no diacritics) that mean one thing in an intent.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Vocabulary {
    pub means: String,
    pub phrases: Vec<String>,
}

/// The words that introduce the start and the target ("z A do B", "from A to B").
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Endpoints {
    pub lang: String,
    pub start: String,
    pub target: String,
}

impl Catalogue {
    pub fn step(&self, id: &str) -> Option<&StepDecl> {
        self.steps.iter().find(|s| s.id == id)
    }

    pub fn goal(&self, id: &str) -> Option<&GoalDecl> {
        self.goals.iter().find(|g| g.id == id)
    }

    pub fn fixture(&self, id: &str) -> Option<&FixtureDecl> {
        self.fixtures.iter().find(|f| f.id == id)
    }

    /// The gate: the declarations are consistent and match the executor registry both ways.
    /// `executors` are the names this build registers (`runner::EXECUTORS`).
    pub fn check(&self, executors: &[&str], fixtures: &[(&str, &str)]) -> Result<(), String> {
        if self.schema != CATALOGUE_SCHEMA {
            return Err(format!(
                "catalogue schema '{}' is not {CATALOGUE_SCHEMA}",
                self.schema
            ));
        }
        let type_known = |t: &str| self.types.iter().any(|d| d.id == t);
        let mut ids = std::collections::BTreeSet::new();
        for s in &self.steps {
            if !ids.insert(&s.id) {
                return Err(format!("step {} is declared twice", s.id));
            }
            if !executors.contains(&s.executor.as_str()) {
                return Err(format!(
                    "step {} names executor {}, which this build does not register",
                    s.id, s.executor
                ));
            }
            if s.outputs.len() != 1 {
                return Err(format!(
                    "step {} declares {} outputs; a step has exactly one",
                    s.id,
                    s.outputs.len()
                ));
            }
            for p in s.inputs.iter().chain(&s.outputs) {
                if !type_known(&p.type_id) {
                    return Err(format!(
                        "step {} port {} has the undeclared type {}",
                        s.id, p.id, p.type_id
                    ));
                }
                if p.min == 0 || (!p.many && p.min != 1) {
                    return Err(format!(
                        "step {} port {}: min {} with many {}",
                        s.id, p.id, p.min, p.many
                    ));
                }
            }
            for p in &s.params {
                match p.kind.as_str() {
                    "vertex" if p.options.is_empty() => {}
                    "heuristic" if p.options.iter().any(|o| !o.informed) => {}
                    _ => {
                        return Err(format!(
                            "step {} param {}: kind {} with these options is not supported",
                            s.id, p.id, p.kind
                        ))
                    }
                }
            }
        }
        for e in executors {
            if !self.steps.iter().any(|s| s.executor == *e) {
                return Err(format!(
                    "executor {e} is registered but no step declares it"
                ));
            }
        }
        for g in &self.goals {
            if !type_known(&g.result) {
                return Err(format!(
                    "goal {} answers with the undeclared type {}",
                    g.id, g.result
                ));
            }
        }
        for f in &self.fixtures {
            let Some((_, text)) = fixtures.iter().find(|(id, _)| *id == f.id) else {
                return Err(format!("fixture {} has no bytes in this build", f.id));
            };
            if sha256::hex(text.as_bytes()) != f.sha256 {
                return Err(format!(
                    "fixture {}: its bytes do not hash to the declared sha256",
                    f.id
                ));
            }
        }
        for (id, _) in fixtures {
            if self.fixture(id).is_none() {
                return Err(format!("fixture {id} has bytes but no declaration"));
            }
        }
        for x in &self.examples {
            if self.fixture(&x.fixture).is_none() {
                return Err(format!(
                    "example {} names the undeclared fixture {}",
                    x.id, x.fixture
                ));
            }
        }
        Ok(())
    }
}

/// The catalogue this build was made with. A catalogue that fails its gate is a build defect:
/// the tests refuse it before any build ships.
pub fn catalogue() -> &'static Catalogue {
    static CAT: OnceLock<Catalogue> = OnceLock::new();
    CAT.get_or_init(|| {
        let c: Catalogue =
            serde_json::from_str(CATALOGUE_JSON).expect("catalogue.json reads as the catalogue");
        if let Err(e) = c.check(&super::runner::executor_names(), &FIXTURES) {
            panic!("catalogue.json: {e}");
        }
        c
    })
}

/// The catalogue's revision: the SHA-256 of its committed text.
pub fn revision() -> &'static str {
    static REV: OnceLock<String> = OnceLock::new();
    REV.get_or_init(|| sha256::hex(CATALOGUE_JSON.as_bytes()))
}

/// A fixture's bytes.
pub fn fixture_text(id: &str) -> Option<&'static str> {
    FIXTURES.iter().find(|(f, _)| *f == id).map(|(_, t)| *t)
}
