//! Algorithm packages: one algorithm, one Rhai file, everything else derived.
//!
//! `algorithms/<name>/algorithm.rhai` is a capability. The build script finds every package by
//! that path (nothing lists them), and [`ScriptCapability::new`] reads what the registry needs
//! from the script itself:
//!
//! ```text
//!   //! # Title                    the first paragraph of the leading //! block: the title
//!   //! Summary sentence.          the second: the summary (cards, the manifest, MCP)
//!   //! Reading notes …            the rest: the notes of the derived README
//!   fn example()                   the reference request: the input schema, the parameters and
//!                                  their defaults are inferred from it (required)
//!   fn run(input)                  the computation: one map in, one map out (required)
//!   fn check(input, output)        an invariant computed apart from run (optional; the build
//!                                  refuses a package whose example fails it)
//!   fn meta()                      what cannot be inferred (optional): entry, version, bounds,
//!                                  steps, units and labels of parameters, more examples
//!                                  (at most MAX_EXAMPLES)
//! ```
//!
//! The input schema inferred from the example is the request's contract: every request is checked
//! against it here, before the script sees it, on every transport and in the browser alike. The
//! script runs in a bounded engine with no clock, no randomness, no modules and no I/O, so a
//! package is deterministic and cannot reach outside its request.
use rhai::packages::{
    ArithmeticPackage, BasicArrayPackage, BasicBlobPackage, BasicFnPackage, BasicIteratorPackage,
    BasicMapPackage, BasicMathPackage, BasicStringPackage, BitFieldPackage, LanguageCorePackage,
    LogicPackage, MoreStringPackage, Package,
};
use rhai::{CallFnOptions, Dynamic, Engine, EvalAltResult, Scope, AST};
use serde_json::{json, Map, Value};

use crate::cell;
use crate::{Capability, Descriptor, Example, InvokeError, MAX_REQUEST_BYTES};

/// The file a package is, inside its directory.
pub const SOURCE_FILE: &str = "algorithm.rhai";
/// The contract version of a package that names none.
pub const DEFAULT_VERSION: u32 = 1;
/// Operations one run may take: a bound, not a budget; it ends a runaway loop with a refusal.
pub const MAX_OPERATIONS: u64 = 200_000_000;
/// Items one input array may hold unless the package's meta says fewer.
pub const MAX_ITEMS: u64 = 1 << 16;
/// Examples `meta().examples` may name beside the reference request. Each one runs, and is
/// checked, every time the package loads (an install in the browser included), each up to
/// [`MAX_OPERATIONS`]: the bound keeps a load bounded.
pub const MAX_EXAMPLES: usize = 8;
/// The prefix of the packages this build ships; an installed package takes [`INSTALLED_PREFIX`].
pub const BUILTIN_PREFIX: &str = "algoglyph.";
pub const INSTALLED_PREFIX: &str = "user.";

/// The keys a parameter hint in `meta().params` may carry; any other is a typo and refused.
const HINT_KEYS: &[&str] = &["min", "max", "step", "unit", "label", "options", "max_items", "type", "help"];
/// The keys `meta()` may carry.
const META_KEYS: &[&str] = &["entry", "version", "params", "examples", "views"];

/// Every refusal a package can answer with, by class.
pub const REASONS: &[(&str, &str)] = &[
    ("invalid_input", "malformed_request"),
    ("invalid_input", "wrong_type"),
    ("invalid_input", "missing_field"),
    ("invalid_input", "unknown_field"),
    ("invalid_input", "out_of_range"),
    ("invalid_input", "not_an_option"),
    ("invalid_input", "refused_by_algorithm"),
    ("invalid_input", "script_error"),
    ("limit_exceeded", "request_too_large"),
    ("limit_exceeded", "too_many_items"),
    ("limit_exceeded", "operation_limit"),
    ("unsupported_version", "unsupported_version"),
];

/// The rules every package follows, in words (the descriptor's `rules`).
const RULES: &[(&str, &str)] = &[
    ("contract", "the input schema is inferred from the package's example; a request is checked against it before the script runs"),
    ("integers", "an integer field takes an integer; a number field takes an integer or a fraction and the script reads a fraction"),
    ("fields", "every field of the example is required and no other field is read, except contract_version"),
    ("determinism", "no clock, no randomness, no modules and no I/O: the same request gives the same result"),
    ("bounds", "a run that takes more operations than max_operations is refused as operation_limit"),
];

/// The engine a package runs in: the standard library without the clock, bounded.
pub fn engine() -> Engine {
    let mut e = Engine::new_raw();
    LanguageCorePackage::new().register_into_engine(&mut e);
    ArithmeticPackage::new().register_into_engine(&mut e);
    LogicPackage::new().register_into_engine(&mut e);
    BasicStringPackage::new().register_into_engine(&mut e);
    MoreStringPackage::new().register_into_engine(&mut e);
    BasicIteratorPackage::new().register_into_engine(&mut e);
    BasicFnPackage::new().register_into_engine(&mut e);
    BitFieldPackage::new().register_into_engine(&mut e);
    BasicMathPackage::new().register_into_engine(&mut e);
    BasicArrayPackage::new().register_into_engine(&mut e);
    BasicBlobPackage::new().register_into_engine(&mut e);
    BasicMapPackage::new().register_into_engine(&mut e);
    e.set_max_operations(MAX_OPERATIONS);
    e.set_max_call_levels(64);
    e.set_max_expr_depths(128, 64);
    // no string, array or map size limit: while any is set Rhai measures the whole value on every
    // write and push, which makes a list of n items cost n² (a sieve of 200,000 took 18 s, 20 ms
    // without). A package's values are bounded by its validated request and the operation limit.
    e
}

/// What the leading `//!` block of a package says.
#[derive(Clone, Debug, PartialEq)]
pub struct Docs {
    pub title: String,
    pub summary: String,
    pub notes: Vec<String>,
}

/// The leading `//!` lines, as paragraphs: the title, the summary and the notes.
pub fn docs(source: &str) -> Result<Docs, String> {
    let mut paragraphs: Vec<String> = Vec::new();
    let mut current: Vec<String> = Vec::new();
    for line in source.lines() {
        let Some(rest) = line.trim_start().strip_prefix("//!") else { break };
        let text = rest.strip_prefix(' ').unwrap_or(rest).trim_end();
        if text.is_empty() {
            if !current.is_empty() {
                paragraphs.push(current.join(" "));
                current.clear();
            }
        } else {
            current.push(text.to_string());
        }
    }
    if !current.is_empty() {
        paragraphs.push(current.join(" "));
    }
    let mut it = paragraphs.into_iter();
    let title = it.next().ok_or("the package opens with no //! block; its first line is `//! # Title`")?;
    let title = title.strip_prefix("# ").ok_or("the first //! paragraph is the title: `//! # Title`")?.to_string();
    let summary = it.next().ok_or("the //! block has no summary paragraph after the title")?;
    Ok(Docs { title, summary, notes: it.collect() })
}

/// A name a package may have: lowercase words joined by hyphens.
pub fn valid_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 64
        && name.split('-').all(|w| !w.is_empty() && w.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit()))
}

fn to_json(d: &Dynamic) -> Result<Value, String> {
    rhai::serde::from_dynamic::<Value>(d).map_err(|e| e.to_string())
}

fn call(engine: &Engine, ast: &AST, name: &str, args: impl rhai::FuncArgs) -> Result<Dynamic, Box<EvalAltResult>> {
    engine.call_fn_with_options::<Dynamic>(CallFnOptions::new().eval_ast(false), &mut Scope::new(), ast, name, args)
}

fn has_fn(ast: &AST, name: &str, arity: usize) -> bool {
    ast.iter_functions().any(|f| f.name == name && f.params.len() == arity)
}

/// The JSON Schema of a value, as the request's contract: every field required, no other field,
/// integers apart from fractions, and the bounds the package's hints give (`hints` by dotted path).
pub fn infer_schema(v: &Value, path: &str, hints: &Map<String, Value>) -> Value {
    let hint = hints.get(path).and_then(Value::as_object);
    let h = |k: &str| hint.and_then(|m| m.get(k)).cloned();
    let mut s = match v {
        Value::Null => json!({ "type": "null" }),
        Value::Bool(_) => json!({ "type": "boolean" }),
        Value::Number(n) => {
            let ty = h("type").and_then(|t| t.as_str().map(str::to_owned));
            let int = ty.as_deref().map(|t| t == "integer").unwrap_or(n.is_i64() || n.is_u64());
            json!({ "type": if int { "integer" } else { "number" } })
        }
        Value::String(_) => json!({ "type": "string" }),
        Value::Array(a) => {
            let items = a.first().map(|x| infer_schema(x, &format!("{path}[]"), hints)).unwrap_or(json!({}));
            json!({ "type": "array", "items": items, "maxItems": h("max_items").unwrap_or(json!(MAX_ITEMS)) })
        }
        Value::Object(m) => {
            let props: Map<String, Value> = m
                .iter()
                .map(|(k, x)| {
                    let p = if path.is_empty() { k.clone() } else { format!("{path}.{k}") };
                    (k.clone(), infer_schema(x, &p, hints))
                })
                .collect();
            json!({
                "type": "object",
                "properties": props,
                "required": m.keys().collect::<Vec<_>>(),
                "additionalProperties": false,
            })
        }
    };
    if let Some(o) = s.as_object_mut() {
        if let Some(x) = h("min") {
            o.insert("minimum".into(), x);
        }
        if let Some(x) = h("max") {
            o.insert("maximum".into(), x);
        }
        if let Some(x) = h("options") {
            o.insert("enum".into(), x);
        }
        if let Some(x) = h("help") {
            o.insert("description".into(), x);
        }
    }
    s
}

/// The JSON Schema of a result, inferred from the example's: a description, not a check.
///
/// A schema-validating client (the MCP SDK checks `structuredContent` against `outputSchema`)
/// turns this description into a check of every answer, so it claims only what one sample proves.
/// Rhai's `()` is the only absence value and any field may hold it in another answer (a cost that
/// is null when there is no path, a distance that is null where a vertex is unreached), so a
/// scalar describes as its type or null, and a null says nothing about the field's type: it
/// describes as `{}`. Objects keep their properties and required keys. The cost: for a tool no
/// certificate checks, the schema no longer refuses a null where none can be right; inferring each
/// leaf's nullability from the package's own cases instead is issue I017
/// (.ai/repo/project/issues/I017.yaml). An array's items describe as its first item's schema only when every item describes
/// identically; items of several shapes (a trace whose events differ by kind) describe as `{}`.
/// Not `anyOf` the shapes present: that would list only the kinds the reference output happens
/// to hold and refuse an answer with another, the same defect again. The long-term source of an
/// item schema is the contract's declared trace-event types, not the reference output.
pub fn describe(v: &Value) -> Value {
    match v {
        Value::Null => json!({}),
        Value::Bool(_) => json!({ "type": ["boolean", "null"] }),
        Value::Number(n) if n.is_i64() || n.is_u64() => json!({ "type": ["integer", "null"] }),
        Value::Number(_) => json!({ "type": ["number", "null"] }),
        Value::String(_) => json!({ "type": ["string", "null"] }),
        Value::Array(a) => {
            let first = a.first().map(describe).unwrap_or(json!({}));
            let same = a.iter().skip(1).all(|x| describe(x) == first);
            json!({ "type": "array", "items": if same { first } else { json!({}) } })
        }
        Value::Object(m) => json!({
            "type": "object",
            "properties": m.iter().map(|(k, x)| (k.clone(), describe(x))).collect::<Map<_, _>>(),
            "required": m.keys().collect::<Vec<_>>(),
        }),
    }
}

fn refusal(code: &str, reason: &str, field: &str, message: impl Into<String>) -> InvokeError {
    InvokeError {
        code: code.into(),
        reason: reason.into(),
        field: if field.is_empty() { None } else { Some(field.into()) },
        message: message.into(),
    }
}

fn kind(v: &Value) -> &'static str {
    match v {
        Value::Null => "null",
        Value::Bool(_) => "a boolean",
        Value::Number(n) if n.is_i64() || n.is_u64() => "an integer",
        Value::Number(_) => "a fraction",
        Value::String(_) => "a string",
        Value::Array(_) => "an array",
        Value::Object(_) => "a map",
    }
}

/// A request checked against an inferred schema and normalised (an integer in a number field
/// becomes a fraction), or the first refusal, by its field's path.
pub fn conform(v: &Value, s: &Value, path: &str) -> Result<Value, InvokeError> {
    let ty = s.get("type").and_then(Value::as_str).unwrap_or("");
    let wrong = || refusal("invalid_input", "wrong_type", path, format!("expected {ty}, got {}", kind(v)));
    let bounded = |x: f64| -> Result<(), InvokeError> {
        if let Some(min) = s.get("minimum").and_then(Value::as_f64) {
            if x < min {
                return Err(refusal("invalid_input", "out_of_range", path, format!("{x} is below the minimum {min}")));
            }
        }
        if let Some(max) = s.get("maximum").and_then(Value::as_f64) {
            if x > max {
                return Err(refusal("invalid_input", "out_of_range", path, format!("{x} is above the maximum {max}")));
            }
        }
        Ok(())
    };
    let out = match (ty, v) {
        ("", _) => v.clone(),
        ("null", Value::Null) | ("boolean", Value::Bool(_)) => v.clone(),
        ("integer", Value::Number(n)) if n.is_i64() => {
            bounded(n.as_f64().unwrap_or_default())?;
            v.clone()
        }
        ("number", Value::Number(n)) => {
            let x = n.as_f64().ok_or_else(wrong)?;
            bounded(x)?;
            json!(x)
        }
        ("string", Value::String(_)) => v.clone(),
        ("array", Value::Array(a)) => {
            let max = s.get("maxItems").and_then(Value::as_u64).unwrap_or(MAX_ITEMS);
            if a.len() as u64 > max {
                return Err(refusal("limit_exceeded", "too_many_items", path, format!("{} items; at most {max}", a.len())));
            }
            let items = s.get("items").cloned().unwrap_or(json!({}));
            let out: Result<Vec<Value>, InvokeError> =
                a.iter().enumerate().map(|(i, x)| conform(x, &items, &format!("{path}[{i}]"))).collect();
            Value::Array(out?)
        }
        ("object", Value::Object(m)) => {
            let props = s.get("properties").and_then(Value::as_object).cloned().unwrap_or_default();
            let at = |k: &str| if path.is_empty() { k.to_string() } else { format!("{path}.{k}") };
            for k in m.keys() {
                if !props.contains_key(k) && !(path.is_empty() && k == "contract_version") {
                    return Err(refusal("invalid_input", "unknown_field", &at(k), format!("no field '{k}' is read")));
                }
            }
            let mut out = Map::new();
            for (k, p) in &props {
                let x = m.get(k).ok_or_else(|| refusal("invalid_input", "missing_field", &at(k), "required"))?;
                out.insert(k.clone(), conform(x, p, &at(k))?);
            }
            Value::Object(out)
        }
        _ => return Err(wrong()),
    };
    if let Some(options) = s.get("enum").and_then(Value::as_array) {
        if !options.contains(v) {
            return Err(refusal("invalid_input", "not_an_option", path, format!("{v} is not one of {}", Value::Array(options.clone()))));
        }
    }
    Ok(out)
}

/// One algorithm package as a capability. Everything is read once, when the package is loaded; a
/// package whose example does not run, or fails its own check, is refused there.
pub struct ScriptCapability {
    name: String,
    source: String,
    descriptor: Descriptor,
    meta: Map<String, Value>,
    docs: Docs,
    has_check: bool,
    reference_output: Value,
}

impl ScriptCapability {
    /// Load the package `name` with this source; `prefix` is `algoglyph.` for the packages of this
    /// build and [`INSTALLED_PREFIX`] for one installed at run time.
    pub fn new(prefix: &str, name: &str, source: &str) -> Result<Self, String> {
        if !valid_name(name) {
            return Err(format!("'{name}' is not a package name: lowercase words joined by hyphens"));
        }
        let docs = docs(source)?;
        let engine = engine();
        let ast = engine.compile(source).map_err(|e| format!("does not compile: {e}"))?;
        for (f, n) in [("example", 0), ("run", 1)] {
            if !has_fn(&ast, f, n) {
                return Err(format!("defines no fn {f}({})", if n == 0 { "" } else { "input" }));
            }
        }
        let meta = if has_fn(&ast, "meta", 0) {
            let m = to_json(&call(&engine, &ast, "meta", ()).map_err(|e| format!("meta(): {e}"))?)?;
            m.as_object().cloned().ok_or("meta() returns a map")?
        } else {
            Map::new()
        };
        if let Some(k) = meta.keys().find(|k| !META_KEYS.contains(&k.as_str())) {
            return Err(format!("meta() names '{k}'; it may name {}", META_KEYS.join(", ")));
        }
        let hints = meta.get("params").and_then(Value::as_object).cloned().unwrap_or_default();
        for (path, h) in &hints {
            let Some(h) = h.as_object() else { return Err(format!("meta().params.{path} is not a map")) };
            if let Some(k) = h.keys().find(|k| !HINT_KEYS.contains(&k.as_str())) {
                return Err(format!("meta().params.{path} names '{k}'; a hint may name {}", HINT_KEYS.join(", ")));
            }
        }
        let version = match meta.get("version") {
            None => DEFAULT_VERSION,
            Some(v) => v.as_u64().filter(|&v| v >= 1).ok_or("meta().version is a positive integer")? as u32,
        };
        let example = to_json(&call(&engine, &ast, "example", ()).map_err(|e| format!("example(): {e}"))?)?;
        if !example.is_object() {
            return Err("example() returns a map: the request".into());
        }
        let input_schema = infer_schema(&example, "", &hints);
        for path in hints.keys() {
            if cell::schema_at(&input_schema, path).is_none() {
                return Err(format!("meta().params names '{path}', which the example does not have"));
            }
        }
        let mut examples = vec![Example { name: "reference".into(), input: example.clone() }];
        if let Some(more) = meta.get("examples").and_then(Value::as_object) {
            if more.len() > MAX_EXAMPLES {
                return Err(format!("meta().examples names {} examples; it may name at most {MAX_EXAMPLES}", more.len()));
            }
            for (n, input) in more {
                examples.push(Example { name: n.clone(), input: input.clone() });
            }
        }
        let id = format!("{prefix}{name}");
        let reasons: Vec<Value> = REASONS.iter().map(|(c, r)| json!({ "code": c, "reason": r })).collect();
        let has_check = has_fn(&ast, "check", 2);
        let mut cap = ScriptCapability {
            name: name.into(),
            source: source.into(),
            descriptor: Descriptor {
                id: id.clone(),
                contract_version: version,
                title: docs.title.clone(),
                summary: docs.summary.clone(),
                catalogue: Vec::new(),
                input_schema,
                output_schema: json!({}),
                error_schema: crate::schema_of::<InvokeError>(),
                limits: json!({
                    "max_request_bytes": MAX_REQUEST_BYTES,
                    "max_operations": MAX_OPERATIONS,
                    "max_items": MAX_ITEMS,
                }),
                rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
                errors: Value::Array(reasons),
                examples,
            },
            meta,
            docs,
            has_check,
            reference_output: Value::Null,
        };
        for ex in cap.descriptor.examples.clone() {
            let out = cap.invoke(&ex.input.to_string()).map_err(|e| format!("example '{}': {e}", ex.name))?;
            if cap.check(&ex.input, &out)? == Some(false) {
                return Err(format!("example '{}' fails the package's own check(input, output)", ex.name));
            }
            if cap.reference_output.is_null() {
                cap.reference_output = out;
            }
        }
        cap.descriptor.output_schema = describe(&cap.reference_output);
        let mut o = cap.descriptor.output_schema.clone();
        o["$schema"] = json!("https://json-schema.org/draft/2020-12/schema");
        o["title"] = json!(format!("{} result", cap.docs.title));
        cap.descriptor.output_schema = o;
        let mut i = cap.descriptor.input_schema.clone();
        i["$schema"] = json!("https://json-schema.org/draft/2020-12/schema");
        i["title"] = json!(format!("{} request", cap.docs.title));
        cap.descriptor.input_schema = i;
        Ok(cap)
    }

    /// The script, compiled again: an AST is not `Sync`, and compiling takes microseconds against
    /// the run it serves.
    fn compiled(&self, engine: &Engine) -> Result<AST, InvokeError> {
        engine.compile(&self.source).map_err(|e| refusal("invalid_input", "script_error", "", e.to_string()))
    }

    pub fn name(&self) -> &str {
        &self.name
    }

    pub fn source(&self) -> &str {
        &self.source
    }

    pub fn docs(&self) -> &Docs {
        &self.docs
    }

    pub fn meta(&self) -> &Map<String, Value> {
        &self.meta
    }

    /// What the reference request gives.
    pub fn reference_output(&self) -> &Value {
        &self.reference_output
    }

    /// The package's own invariant on a request and its result: `None` when it has none.
    pub fn check(&self, input: &Value, output: &Value) -> Result<Option<bool>, String> {
        if !self.has_check {
            return Ok(None);
        }
        let engine = engine();
        let ast = self.compiled(&engine).map_err(|e| e.message)?;
        let args = (to_dynamic(input)?, to_dynamic(output)?);
        let v = call(&engine, &ast, "check", args).map_err(|e| format!("check(): {e}"))?;
        v.as_bool().map(Some).map_err(|t| format!("check() returns a boolean, not {t}"))
    }
}

fn to_dynamic(v: &Value) -> Result<Dynamic, String> {
    rhai::serde::to_dynamic(v).map_err(|e| e.to_string())
}

/// A failure inside the script, as the refusal every transport gives.
fn script_failure(e: &EvalAltResult) -> InvokeError {
    match e {
        EvalAltResult::ErrorTooManyOperations(_) => refusal(
            "limit_exceeded",
            "operation_limit",
            "",
            format!("the run took more than {MAX_OPERATIONS} operations"),
        ),
        EvalAltResult::ErrorRuntime(v, _) => refusal("invalid_input", "refused_by_algorithm", "", v.to_string()),
        EvalAltResult::ErrorInFunctionCall(_, _, inner, _) => script_failure(inner),
        other => refusal("invalid_input", "script_error", "", other.to_string()),
    }
}

impl Capability for ScriptCapability {
    fn descriptor(&self) -> Descriptor {
        self.descriptor.clone()
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        if input.len() > MAX_REQUEST_BYTES {
            return Err(refusal(
                "limit_exceeded",
                "request_too_large",
                "",
                format!("the request is {} bytes; at most {MAX_REQUEST_BYTES} are read", input.len()),
            ));
        }
        let v: Value = serde_json::from_str(input)
            .map_err(|e| refusal("invalid_input", "malformed_request", "", e.to_string()))?;
        if let Some(asked) = v.get("contract_version") {
            if asked.as_u64() != Some(u64::from(self.descriptor.contract_version)) {
                return Err(refusal(
                    "unsupported_version",
                    "unsupported_version",
                    "contract_version",
                    format!(
                        "contract version {asked} is not implemented; this build implements {}",
                        self.descriptor.contract_version
                    ),
                ));
            }
        }
        let request = conform(&v, &self.descriptor.input_schema, "")?;
        let engine = engine();
        let ast = self.compiled(&engine)?;
        let arg = to_dynamic(&request).map_err(|e| refusal("invalid_input", "malformed_request", "", e))?;
        let out = call(&engine, &ast, "run", (arg,)).map_err(|e| script_failure(&e))?;
        let out = to_json(&out).map_err(|e| refusal("invalid_input", "script_error", "", e))?;
        if !out.is_object() {
            return Err(refusal("invalid_input", "script_error", "", "run(input) returned no map"));
        }
        Ok(out)
    }

    fn origin(&self) -> Value {
        json!({
            "kind": "rhai",
            "package": self.name,
            "path": format!("algorithms/{}/{SOURCE_FILE}", self.name),
            "digest": cell::digest(self.source.as_bytes()),
            "entry": self.meta.get("entry").cloned().unwrap_or(Value::Null),
            "check": self.has_check,
        })
    }

    fn hints(&self) -> Value {
        json!({
            "params": self.meta.get("params").cloned().unwrap_or(json!({})),
            "views": self.meta.get("views").cloned().unwrap_or(Value::Null),
        })
    }

    fn verify(&self, input: &Value, output: &Value) -> Option<Result<bool, String>> {
        self.check(input, output).transpose()
    }
}

/// The packages of this build, found by the build script: `(name, source)`, by name.
pub fn packages() -> &'static [(&'static str, &'static str)] {
    include!(concat!(env!("OUT_DIR"), "/algorithm_packages.rs"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_result_is_described_by_what_every_answer_shares() {
        // a null constrains nothing: another answer may carry a number there
        assert_eq!(describe(&json!(null)), json!({}));
        assert_eq!(describe(&json!({ "cost": null }))["properties"]["cost"], json!({}));
        // homogeneous items keep the first item's schema
        assert_eq!(
            describe(&json!([{ "a": 1 }, { "a": 2 }])),
            json!({ "type": "array", "items": { "type": "object", "properties": { "a": { "type": ["integer", "null"] } }, "required": ["a"] } })
        );
        assert_eq!(describe(&json!([1, 2, 3])), json!({ "type": "array", "items": { "type": ["integer", "null"] } }));
        // a scalar is its type or null: () may stand for any field in another answer
        assert_eq!(describe(&json!(true)), json!({ "type": ["boolean", "null"] }));
        assert_eq!(describe(&json!(2.5)), json!({ "type": ["number", "null"] }));
        assert_eq!(describe(&json!("a")), json!({ "type": ["string", "null"] }));
        assert_eq!(describe(&json!([])), json!({ "type": "array", "items": {} }));
        // mixed items (events that differ by kind, a list with nulls) constrain nothing
        let events = json!([{ "kind": "push", "payload": { "op": "push" } }, { "kind": "visit", "payload": { "vertex": "A" } }]);
        assert_eq!(describe(&events)["items"], json!({}));
        assert_eq!(describe(&json!([0, null, 3]))["items"], json!({}));
        assert_eq!(describe(&json!([1, 2.5]))["items"], json!({}));
    }

    const TINY: &str = "//! # Double\n//!\n//! Twice a number.\n\nfn example() { #{ x: 2 } }\nfn run(input) { #{ y: input.x * 2 } }\nfn check(input, output) { output.y == input.x + input.x }\n";

    #[test]
    fn every_package_of_this_build_loads_runs_its_examples_and_passes_its_check() {
        assert!(!packages().is_empty(), "the build found no package under algorithms/");
        for (name, source) in packages() {
            let c = ScriptCapability::new(BUILTIN_PREFIX, name, source).unwrap_or_else(|e| panic!("{name}: {e}"));
            assert_eq!(c.descriptor().id, format!("algoglyph.{name}"));
            assert!(c.has_check, "{name}: a shipped package carries an independent check(input, output)");
            let entry = c.meta().get("entry").and_then(Value::as_str).unwrap_or_default().to_string();
            assert!(!entry.is_empty(), "{name}: a shipped package names its catalogue entry");
        }
    }

    #[test]
    fn the_title_summary_and_notes_are_read_from_the_doc_block() {
        let d = docs(TINY).unwrap();
        assert_eq!((d.title.as_str(), d.summary.as_str()), ("Double", "Twice a number."));
        assert!(docs("fn run(x) { x }").unwrap_err().contains("no //! block"));
        assert!(docs("//! Title\n//!\n//! s").unwrap_err().contains("`//! # Title`"));
        assert!(docs("//! # Title").unwrap_err().contains("no summary"));
    }

    #[test]
    fn the_schema_is_inferred_from_the_example_and_every_request_is_held_to_it() {
        let c = ScriptCapability::new(INSTALLED_PREFIX, "double", TINY).unwrap();
        assert_eq!(c.descriptor().id, "user.double");
        assert_eq!(c.invoke(r#"{"x":21}"#).unwrap(), json!({ "y": 42 }));
        let e = |s: &str| {
            let e = c.invoke(s).unwrap_err();
            (e.code, e.reason, e.field)
        };
        assert_eq!(e(r#"{"x":1.5}"#), ("invalid_input".into(), "wrong_type".into(), Some("x".into())));
        assert_eq!(e(r#"{}"#), ("invalid_input".into(), "missing_field".into(), Some("x".into())));
        assert_eq!(e(r#"{"x":1,"y":2}"#), ("invalid_input".into(), "unknown_field".into(), Some("y".into())));
        assert_eq!(e("nope").1, "malformed_request");
        assert_eq!(e(r#"{"x":1,"contract_version":2}"#).1, "unsupported_version");
        assert!(c.invoke(r#"{"x":1,"contract_version":1}"#).is_ok());
        assert_eq!(e(&format!("{{\"x\":\"{}\"}}", "a".repeat(MAX_REQUEST_BYTES))).1, "request_too_large");
    }

    #[test]
    fn hints_bound_type_and_limit_the_request() {
        let src = "//! # B\n//!\n//! s.\nfn example() { #{ n: 3, r: 1, xs: [1, 2], mode: \"a\" } }\n\
                   fn meta() { #{ params: #{ n: #{ min: 1, max: 9 }, r: #{ type: \"number\" }, xs: #{ max_items: 3 }, mode: #{ options: [\"a\", \"b\"] } } } }\n\
                   fn run(input) { #{ n: input.n, r: input.r, k: input.xs.len() } }\n";
        let c = ScriptCapability::new(INSTALLED_PREFIX, "b", src).unwrap();
        let reason = |s: &str| c.invoke(s).unwrap_err().reason;
        assert_eq!(reason(r#"{"n":10,"r":1,"xs":[],"mode":"a"}"#), "out_of_range");
        assert_eq!(reason(r#"{"n":1,"r":1,"xs":[1,2,3,4],"mode":"a"}"#), "too_many_items");
        assert_eq!(reason(r#"{"n":1,"r":1,"xs":[1.5],"mode":"a"}"#), "wrong_type");
        assert_eq!(reason(r#"{"n":1,"r":1,"xs":[],"mode":"c"}"#), "not_an_option");
        // an integer in a number field reaches the script as a fraction
        let out = c.invoke(r#"{"n":1,"r":2,"xs":[],"mode":"b"}"#).unwrap();
        assert_eq!(out["r"], json!(2.0));
        assert!(out["r"].is_f64());
    }

    #[test]
    fn a_package_that_cannot_be_trusted_is_refused_when_it_loads() {
        let refuse = |src: &str| ScriptCapability::new(INSTALLED_PREFIX, "p", src).err().unwrap_or_default();
        let head = "//! # P\n//!\n//! s.\n";
        assert!(refuse(&format!("{head}fn run(i) {{ i }}")).contains("fn example"));
        assert!(refuse(&format!("{head}fn example() {{ #{{}} }}")).contains("fn run"));
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ #{{y:1}} }} fn check(i, o) {{ false }}")).contains("own check"));
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ #{{}} }} fn meta() {{ #{{ prams: 1 }} }}")).contains("'prams'"));
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ #{{}} }} fn meta() {{ #{{ params: #{{ x: #{{ mni: 1 }} }} }} }}")).contains("'mni'"));
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ #{{}} }} fn meta() {{ #{{ params: #{{ y: #{{}} }} }} }}")).contains("does not have"));
        let examples = |k: usize| (0..k).map(|i| format!("e{i}: #{{x:{i}}}")).collect::<Vec<_>>().join(", ");
        let with = |k: usize| format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ #{{}} }} fn meta() {{ #{{ examples: #{{ {} }} }} }}", examples(k));
        assert!(refuse(&with(MAX_EXAMPLES + 1)).contains(&format!("at most {MAX_EXAMPLES}")));
        assert_eq!(ScriptCapability::new(INSTALLED_PREFIX, "p", &with(MAX_EXAMPLES)).unwrap().descriptor.examples.len(), MAX_EXAMPLES + 1);
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ throw \"no\" }}")).contains("refused_by_algorithm"));
        assert!(refuse(&format!("{head}fn example() {{ #{{x:1}} }} fn run(i) {{ 3 }}")).contains("no map"));
        assert!(refuse(&format!("{head}fn example( {{")).contains("does not compile"));
        assert!(ScriptCapability::new(INSTALLED_PREFIX, "Bad_Name", TINY).is_err());
    }

    #[test]
    fn a_runaway_package_is_refused_as_operation_limit_and_a_refusal_is_the_algorithms() {
        let src = "//! # L\n//!\n//! s.\nfn example() { #{ spin: false } }\n\
                   fn run(input) { if input.spin { loop {} } if false { throw \"never\" } #{ ok: true } }\n";
        let c = ScriptCapability::new(INSTALLED_PREFIX, "l", src).unwrap();
        let e = c.invoke(r#"{"spin":true}"#).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("limit_exceeded", "operation_limit"));
    }

    #[test]
    fn the_engine_has_no_clock_and_no_modules() {
        let e = engine();
        assert!(e.eval::<Dynamic>("timestamp()").is_err());
        assert!(e.eval::<Dynamic>("import \"x\" as y; 1").is_err());
    }
}
