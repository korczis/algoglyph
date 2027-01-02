//! algoglyph's capabilities, and the transports that serve them.
//!
//! A capability is a computation with a stable id, a contract version, a JSON input and output
//! whose schemas are derived from its Rust types, limits, and refusals with stable codes. The
//! [`Registry`] holds the capabilities this build has; every transport reads only the registry:
//!
//! ```text
//!   Registry::builtin()          what this build registers (one place, `builtin` below)
//!     ├── manifest()             the published metadata (public/capabilities.json, --check in CI)
//!     ├── rhai::engine()         invoke(id, map) and one function per capability, in scripts
//!     ├── http::serve()          GET /capabilities, POST /capabilities/<id>/invoke, /openapi.json
//!     └── mcp::serve()           tools/list and tools/call over stdio (JSON-RPC 2.0, one per line)
//!         └── mcp::reply()       one line in, the server's line out: what `serve` writes, and what
//!                                the lab (crates/algoglyph-lab, op `mcp`) answers in wasm, so the
//!                                Node host installed from the site is this server byte for byte
//! ```
//!
//! A transport knows the registry's interface, serialisation and how a refusal maps onto its
//! own envelope; it knows nothing of grids or filters. Adding a capability is implementing [`Capability`]
//! and registering it in [`Registry::builtin`]; no transport changes.
//!
//! An algorithm package (`algorithms/<name>/algorithm.rhai`, [`script`]) needs not even that: the
//! build finds it by its path and [`Registry::builtin`] registers it. Every capability, compiled or
//! scripted, gets its Smart Cell card ([`cell::card`]: parameters, views, origin, digests) the same
//! way, in the manifest. Without the default feature `hosts` the crate has no HTTP server and
//! builds for `wasm32-unknown-unknown`, where `crates/algoglyph-lab` serves it to the browser; the
//! MCP protocol ([`mcp`]) needs no socket and is in every build.

pub mod block;
pub mod cell;
pub mod contract;
pub mod dsp;
pub mod format;
#[cfg(feature = "hosts")]
pub mod http;
pub mod labs;
pub mod maze;
pub mod mcp;
pub mod one_euro;
pub mod pathfinding;
pub mod portable;
mod refusals;
pub mod rhai_host;
pub mod script;
pub mod sources;
pub mod workflow;

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

/// The largest request a transport reads for any registered capability: the cap the kernels'
/// contracts share. A transport reads at most one byte more, so it can tell a request past it.
pub const MAX_REQUEST_BYTES: usize = algoglyph_kernels::contract::MAX_REQUEST_BYTES;

/// The shape of the manifest this crate writes; a reader refuses any other.
pub const MANIFEST_SCHEMA: &str = "algoglyph.capabilities/v1";

/// What a capability says about itself: everything a client needs to call it.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Descriptor {
    pub id: String,
    pub contract_version: u32,
    pub title: String,
    pub summary: String,
    /// The catalogue entries whose page runs it (`#/p/<id>`).
    pub catalogue: Vec<String>,
    /// JSON Schemas derived from the Rust types.
    pub input_schema: Value,
    pub output_schema: Value,
    pub error_schema: Value,
    pub limits: Value,
    /// The rules of this contract version, in words.
    pub rules: Value,
    /// Every refusal class and reason the capability can answer with.
    pub errors: Value,
    /// Requests that run as they are, the first the reference scenario.
    pub examples: Vec<Example>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Example {
    pub name: String,
    pub input: Value,
}

/// A refusal, the same on every transport: a stable class, a stable reason, the field at fault.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, schemars::JsonSchema)]
#[schemars(rename = "ContractError")]
pub struct InvokeError {
    pub code: String,
    pub reason: String,
    pub field: Option<String>,
    pub message: String,
}

impl InvokeError {
    /// The registry's own refusal: no capability has this id.
    pub fn unknown(id: &str) -> Self {
        InvokeError {
            code: "unknown_capability".into(),
            reason: "unknown_capability".into(),
            field: None,
            message: format!("no capability '{id}' is registered in this runtime"),
        }
    }

    /// A request the transport could not even hand over (not JSON where JSON is required).
    pub fn malformed(message: impl Into<String>) -> Self {
        InvokeError {
            code: "invalid_input".into(),
            reason: "malformed_request".into(),
            field: None,
            message: message.into(),
        }
    }
}

impl std::fmt::Display for InvokeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match &self.field {
            Some(field) => write!(f, "{} ({}): {field}: {}", self.code, self.reason, self.message),
            None => write!(f, "{} ({}): {}", self.code, self.reason, self.message),
        }
    }
}

impl std::error::Error for InvokeError {}

/// The word a unit enum serialises to (a refusal's class or reason).
pub(crate) fn word<T: Serialize>(x: T) -> String {
    serde_json::to_value(x).ok().and_then(|v| v.as_str().map(str::to_owned)).unwrap_or_default()
}

/// Every kernel's refusal, whatever its reasons, is the same refusal here.
impl<R: Serialize> From<algoglyph_kernels::contract::ContractError<R>> for InvokeError {
    fn from(e: algoglyph_kernels::contract::ContractError<R>) -> Self {
        InvokeError { code: word(e.code), reason: word(e.reason), field: e.field, message: e.message }
    }
}

/// A computation the runtime can serve.
pub trait Capability: Send + Sync {
    fn descriptor(&self) -> Descriptor;
    /// Run one request, given as JSON text: the capability caps, parses and validates it itself,
    /// so every transport reaches the same checks.
    fn invoke(&self, input: &str) -> Result<Value, InvokeError>;
    /// Where the computation comes from, for its Smart Cell card and a document's lock: a kernel
    /// compiled into this build unless the capability says otherwise (an algorithm package names
    /// its file and the digest of its source).
    fn origin(&self) -> Value {
        json!({ "kind": "rust", "crate": "algoglyph-kernels", "version": env!("CARGO_PKG_VERSION") })
    }
    /// What cannot be inferred about its parameters and views (`{ params, views }`); none by default.
    fn hints(&self) -> Value {
        json!({})
    }
    /// The capability's own invariant on a request and its result, computed apart from the run;
    /// `None` when it has none.
    fn verify(&self, _input: &Value, _output: &Value) -> Option<Result<bool, String>> {
        None
    }
}

/// The capabilities of this runtime. Cloning shares the capabilities themselves.
#[derive(Clone)]
pub struct Registry {
    items: Vec<Item>,
}

/// A capability beside its id, so that finding one by id asks no other for its descriptor (which
/// would derive every schema, and load every package).
#[derive(Clone)]
struct Item {
    id: String,
    capability: Arc<dyn Capability>,
}

impl Registry {
    pub fn empty() -> Self {
        Registry { items: Vec::new() }
    }

    /// Every capability this build serves. A package is loaded when it is first asked for
    /// ([`script::Packaged`]), and is described by the output schema the build recorded for its
    /// source: running every package's examples took most of the browser lab's start (issue #157)
    /// and more than an MCP client waits for `tools/list`. [`Registry::computed`] runs them all,
    /// so the export refuses an invalid package by name.
    pub fn builtin() -> Self {
        Self::with_packages(script::Packaged::recorded)
    }

    /// The same registry with nothing taken from `public/capabilities.json`: every package runs its
    /// examples when it is described. What writes and checks that file reads this one, so a stale
    /// record cannot vouch for itself.
    pub fn computed() -> Self {
        Self::with_packages(script::Packaged::new)
    }

    fn with_packages(package: fn(&'static str, &'static str) -> script::Packaged) -> Self {
        let mut r = Registry::empty();
        r.register(Box::new(pathfinding::Compare));
        r.register(Box::new(one_euro::OneEuro));
        r.register(Box::new(contract::Contracts));
        for (name, source) in script::packages() {
            r.push(format!("{}{name}", script::BUILTIN_PREFIX), Arc::new(package(name, source)));
        }
        workflow::register(&mut r);
        r.register(Box::new(maze::Generate));
        dsp::register(&mut r);
        sources::register(&mut r);
        labs::register(&mut r);
        r
    }

    /// Add a capability; an id registered twice is a programming error.
    pub fn register(&mut self, c: Box<dyn Capability>) {
        self.push(c.descriptor().id, Arc::from(c));
    }

    fn push(&mut self, id: String, capability: Arc<dyn Capability>) {
        assert!(self.get(&id).is_none(), "capability '{id}' registered twice");
        self.items.push(Item { id, capability });
    }

    /// Add an algorithm package given at run time (the browser's lab: a file, a paste, a Gist),
    /// under [`script::INSTALLED_PREFIX`]. The same source installed again is the same capability;
    /// another source under a name in use is refused, so a package never replaces one silently.
    pub fn install(&mut self, name: &str, source: &str) -> Result<Descriptor, InvokeError> {
        let c = script::ScriptCapability::new(script::INSTALLED_PREFIX, name, source).map_err(|m| InvokeError {
            code: "invalid_input".into(),
            reason: "invalid_package".into(),
            field: None,
            message: m,
        })?;
        let d = c.descriptor();
        if let Some(have) = self.get(&d.id) {
            if have.origin()["digest"] == c.origin()["digest"] {
                return Ok(d);
            }
            return Err(InvokeError {
                code: "invalid_input".into(),
                reason: "name_in_use".into(),
                field: Some("name".into()),
                message: format!("'{}' is installed with another source; pick another name", d.id),
            });
        }
        self.push(d.id.clone(), Arc::new(c));
        Ok(d)
    }

    pub fn get(&self, id: &str) -> Option<&dyn Capability> {
        self.shared(id).map(|c| c.as_ref())
    }

    /// The capability itself, for one that runs another.
    pub(crate) fn shared(&self, id: &str) -> Option<&Arc<dyn Capability>> {
        self.items.iter().find(|i| i.id == id).map(|i| &i.capability)
    }

    /// Every registered id, in the registry's order; loads no package.
    pub fn ids(&self) -> impl Iterator<Item = &str> {
        self.items.iter().map(|i| i.id.as_str())
    }

    pub fn descriptors(&self) -> Vec<Descriptor> {
        self.items.iter().map(|i| i.capability.descriptor()).collect()
    }

    pub fn invoke(&self, id: &str, input: &str) -> Result<Value, InvokeError> {
        self.get(id).ok_or_else(|| InvokeError::unknown(id))?.invoke(input)
    }

    /// The published metadata: what `public/capabilities.json` holds, what `GET /capabilities`
    /// answers, and what the MCP tools are derived from.
    ///
    /// Each capability carries its Smart Cell card under `cell` ([`cell::card`]), which a reader
    /// of the descriptor alone ignores.
    pub fn manifest(&self) -> Value {
        let capabilities: Vec<Value> = self
            .items
            .iter()
            .map(|i| {
                let c = i.capability.as_ref();
                let mut v = serde_json::to_value(c.descriptor()).expect("a descriptor serialises");
                v["cell"] = cell::card(c);
                v
            })
            .collect();
        json!({
            "schema": MANIFEST_SCHEMA,
            "generator": "algoglyph capabilities export (crates/algoglyph-runtime)",
            "capabilities": capabilities,
        })
    }
}

/// Read a manifest written by [`Registry::manifest`], refusing any other shape by name.
pub fn read_manifest(text: &str) -> Result<Vec<Descriptor>, String> {
    let v: Value = serde_json::from_str(text).map_err(|e| format!("the manifest is not JSON: {e}"))?;
    match v.get("schema").and_then(Value::as_str) {
        Some(MANIFEST_SCHEMA) => {}
        Some(other) => return Err(format!("manifest schema '{other}' is not {MANIFEST_SCHEMA}")),
        None => return Err(format!("the manifest names no schema; expected {MANIFEST_SCHEMA}")),
    }
    serde_json::from_value(v["capabilities"].clone())
        .map_err(|e| format!("the manifest's capabilities do not read: {e}"))
}

/// The name a capability takes where dots are not allowed (an MCP tool, an OpenAPI operation):
/// `algoglyph.pathfinding.compare` becomes `algoglyph_pathfinding_compare`. A hyphen stays; the
/// Rhai host, whose identifiers have none, replaces it too.
pub fn tool_name(id: &str) -> String {
    id.replace('.', "_")
}

/// A JSON Schema of a type, as a value, in the vocabulary every validator knows.
///
/// schemars names Rust's integer widths as formats (`uint32`, `int64`); JSON Schema defines
/// no such format, so a standard client (the MCP SDK's validator) warns on each. The bound
/// they stand for is kept as `minimum` (and `maximum` where schemars gives one), so dropping
/// the name loses nothing a client can check.
pub fn schema_of<T: schemars::JsonSchema>() -> Value {
    let mut v = serde_json::to_value(schemars::schema_for!(T)).expect("a schema serialises");
    portable(&mut v);
    v
}

fn portable(v: &mut Value) {
    match v {
        Value::Object(m) => {
            let width = m.get("format").and_then(Value::as_str).is_some_and(|f| {
                let digits = f.trim_start_matches("uint").trim_start_matches("int");
                digits.len() < f.len() && !digits.is_empty() && digits.bytes().all(|b| b.is_ascii_digit())
            });
            if width {
                m.remove("format");
            }
            m.values_mut().for_each(portable);
        }
        Value::Array(a) => a.iter_mut().for_each(portable),
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schemas_carry_no_integer_width_format_but_keep_its_bound() {
        let m = Registry::builtin().manifest();
        let text = m.to_string();
        assert!(!text.contains("\"uint32\""), "a width format survived");
        let run = &m["capabilities"][0]["output_schema"]["$defs"]["Run"]["properties"]["processed"];
        assert_eq!(run["minimum"], 0);
        let mut keep = serde_json::json!({"format": "date-time", "x": [{"format": "uint8"}, {"format": "int"}]});
        portable(&mut keep);
        assert_eq!(keep, serde_json::json!({"format": "date-time", "x": [{}, {"format": "int"}]}));
    }

    #[test]
    fn the_registry_refuses_an_unknown_id_by_name() {
        let e = Registry::builtin().invoke("algoglyph.nothing", "{}").unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("unknown_capability", "unknown_capability"));
    }

    #[test]
    fn an_id_is_found_in_the_registrys_order_and_is_its_descriptors() {
        let r = Registry::builtin();
        let ids: Vec<&str> = r.ids().collect();
        assert_eq!(ids, r.descriptors().iter().map(|d| d.id.as_str()).collect::<Vec<_>>());
        for id in ids {
            assert_eq!(r.get(id).unwrap().descriptor().id, id);
        }
    }

    #[test]
    fn a_manifest_round_trips_and_a_wrong_one_is_refused_readably() {
        let r = Registry::builtin();
        let text = serde_json::to_string(&r.manifest()).unwrap();
        assert_eq!(read_manifest(&text).unwrap(), r.descriptors());
        assert!(read_manifest("{}").unwrap_err().contains("names no schema"));
        assert!(read_manifest(r#"{"schema":"x/v9"}"#).unwrap_err().contains("is not"));
        assert!(read_manifest("nope").unwrap_err().contains("not JSON"));
    }

    #[test]
    #[should_panic(expected = "registered twice")]
    fn an_id_cannot_be_registered_twice() {
        let mut r = Registry::builtin();
        r.register(Box::new(pathfinding::Compare));
    }
}
