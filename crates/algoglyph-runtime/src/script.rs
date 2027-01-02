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
//!                                  steps, units and labels of parameters and of results
//!                                  (`params`, `outputs`), whether a scalar parameter is an input
//!                                  port of a flow block (`port`), the unit of a list's axis
//!                                  (`index`), more examples (at most MAX_EXAMPLES)
//! ```
//!
//! The input schema inferred from the example is the request's contract: every request is checked
//! against it here, before the script sees it, on every transport and in the browser alike. The
//! script runs in a bounded engine with no clock, no randomness, no modules and no I/O, so a
//! package is deterministic and cannot reach outside its request.
use std::collections::BTreeMap;
use std::sync::OnceLock;

use rhai::packages::{
    ArithmeticPackage, BasicArrayPackage, BasicBlobPackage, BasicFnPackage, BasicIteratorPackage,
    BasicMapPackage, BasicMathPackage, BasicStringPackage, BitFieldPackage, LanguageCorePackage,
    LogicPackage, MoreStringPackage, Package,
};
use rhai::{CallFnOptions, Dynamic, Engine, EvalAltResult, Scope, AST};
use serde_json::{json, Map, Value};

use crate::cell;
use crate::refusals;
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
const HINT_KEYS: &[&str] = &["min", "max", "step", "unit", "label", "options", "max_items", "type", "help", "index", "port"];
/// The keys an output hint in `meta().outputs` may carry.
const OUTPUT_KEYS: &[&str] = &["unit", "label", "index"];
/// The keys `meta()` may carry.
const META_KEYS: &[&str] = &["entry", "version", "params", "outputs", "examples", "views"];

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
    crate::portable::register(&mut e);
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

/// What the outputs seen so far say about one place of a result.
#[derive(Clone, Debug, Default, PartialEq)]
struct Shape {
    /// Some output holds null here.
    null: bool,
    form: Form,
}

#[derive(Clone, Debug, Default, PartialEq)]
enum Form {
    /// No output holds a value here (only nulls, or the items of lists that are all empty).
    #[default]
    Unseen,
    /// A scalar's JSON Schema type.
    Scalar(&'static str),
    List(Box<Shape>),
    /// Each field, and whether every output that has this map holds it.
    Map(BTreeMap<String, (Shape, bool)>),
    /// Values of several forms: nothing can be claimed.
    Mixed,
}

impl Form {
    /// A list by what its items share. Items that differ by kind (a trace's events) show only the
    /// kinds that happened, so nothing is claimed of them.
    fn list(item: Shape) -> Form {
        Form::List(Box::new(if item.uniform() { item } else { Shape { null: item.null, form: Form::Mixed } }))
    }
}

impl Shape {
    fn of(v: &Value) -> Shape {
        let form = match v {
            Value::Null => return Shape { null: true, form: Form::Unseen },
            Value::Bool(_) => Form::Scalar("boolean"),
            Value::Number(n) if n.is_i64() || n.is_u64() => Form::Scalar("integer"),
            Value::Number(_) => Form::Scalar("number"),
            Value::String(_) => Form::Scalar("string"),
            Value::Array(a) => Form::list(a.iter().map(Shape::of).fold(Shape::default(), Shape::or)),
            Value::Object(m) => Form::Map(m.iter().map(|(k, x)| (k.clone(), (Shape::of(x), true))).collect()),
        };
        Shape { null: false, form }
    }

    /// The shape both this and another output have.
    fn or(self, other: Shape) -> Shape {
        let form = match (self.form, other.form) {
            (Form::Unseen, f) | (f, Form::Unseen) => f,
            (Form::Scalar(a), Form::Scalar(b)) if a == b => Form::Scalar(a),
            (Form::Scalar("integer" | "number"), Form::Scalar("integer" | "number")) => Form::Scalar("number"),
            (Form::List(a), Form::List(b)) => Form::list(a.or(*b)),
            (Form::Map(a), Form::Map(mut b)) => {
                let mut out = BTreeMap::new();
                for (k, (x, always)) in a {
                    let both = match b.remove(&k) {
                        Some((y, also)) => (x.or(y), always && also),
                        None => (x, false),
                    };
                    out.insert(k, both);
                }
                out.extend(b.into_iter().map(|(k, (y, _))| (k, (y, false))));
                Form::Map(out)
            }
            _ => Form::Mixed,
        };
        Shape { null: self.null || other.null, form }
    }

    /// True when values of this shape are all of one kind.
    fn uniform(&self) -> bool {
        match &self.form {
            Form::Mixed => false,
            Form::Map(m) => m.values().all(|(x, always)| *always && x.uniform()),
            _ => true,
        }
    }

    fn schema(&self) -> Value {
        let ty = |t: &str| if self.null { json!([t, "null"]) } else { json!(t) };
        match &self.form {
            Form::Unseen | Form::Mixed => json!({}),
            Form::Scalar(t) => json!({ "type": ty(t) }),
            Form::List(item) => json!({ "type": ty("array"), "items": item.schema() }),
            Form::Map(m) => json!({
                "type": ty("object"),
                "properties": m.iter().map(|(k, (x, _))| (k.clone(), x.schema())).collect::<Map<_, _>>(),
                "required": m.iter().filter(|(_, (_, always))| *always).map(|(k, _)| k).collect::<Vec<_>>(),
            }),
        }
    }
}

/// The JSON Schema of a result, inferred from outputs: a description, not a check.
///
/// A schema-validating client (the MCP SDK checks `structuredContent` against `outputSchema`)
/// turns this description into a check of every answer, so it claims only what the outputs show.
/// Rhai's `()` is the only absence value (a cost that is null when there is no path, a distance
/// that is null where a vertex is unreached): a place is its type or null where some output holds
/// null, and its bare type where none does, so a package that can answer null somewhere shows it
/// in an example. A package is described from its examples, which run at every load anyway;
/// running its cases.json there too would double the time a registry takes to build, so a test
/// runs them instead and refuses a package whose cases show anything its examples do not.
///
/// A place that is only ever null, or has values of several types, describes as `{}`; integers
/// beside fractions are numbers; a field some output lacks is not required. A list's items describe by one schema only when they are all of one kind; items
/// of several kinds (a trace whose events differ) describe as `{}`. Not `anyOf` the kinds
/// present: that would list only those the outputs happen to hold and refuse an answer with
/// another. The long-term source of an item schema is the contract's declared trace-event types.
pub fn describe<'a>(outputs: impl IntoIterator<Item = &'a Value>) -> Value {
    outputs.into_iter().map(Shape::of).fold(Shape::default(), Shape::or).schema()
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
    /// build and [`INSTALLED_PREFIX`] for one installed at run time. Every example runs and is
    /// checked, and their results give the output schema.
    pub fn new(prefix: &str, name: &str, source: &str) -> Result<Self, String> {
        let mut cap = Self::read(prefix, name, source)?;
        let mut outputs = Vec::new();
        for ex in cap.descriptor.examples.clone() {
            let out = cap.invoke(&ex.input.to_string()).map_err(|e| format!("example '{}': {e}", ex.name))?;
            if cap.check(&ex.input, &out)? == Some(false) {
                return Err(format!("example '{}' fails the package's own check(input, output)", ex.name));
            }
            outputs.push(out);
        }
        let mut o = describe(&outputs);
        for name in cap.meta.get("outputs").and_then(Value::as_object).into_iter().flat_map(Map::keys) {
            if o["properties"].get(name).is_none() {
                return Err(format!("meta().outputs names '{name}', which no example's result has"));
            }
        }
        cap.reference_output = outputs.swap_remove(0);
        o["$schema"] = json!("https://json-schema.org/draft/2020-12/schema");
        o["title"] = json!(format!("{} result", cap.docs.title));
        cap.descriptor.output_schema = o;
        Ok(cap)
    }

    /// Everything the source says without running an example: the output schema and the reference
    /// output are left empty.
    fn read(prefix: &str, name: &str, source: &str) -> Result<Self, String> {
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
        if let Some(outs) = meta.get("outputs") {
            let outs = outs.as_object().ok_or("meta().outputs is a map")?;
            for (name, h) in outs {
                let Some(h) = h.as_object() else { return Err(format!("meta().outputs.{name} is not a map")) };
                for (k, v) in h {
                    if !OUTPUT_KEYS.contains(&k.as_str()) {
                        return Err(format!("meta().outputs.{name} names '{k}'; a hint may name {}", OUTPUT_KEYS.join(", ")));
                    }
                    if !v.is_string() {
                        return Err(format!("meta().outputs.{name}.{k} is not a string"));
                    }
                }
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
        let mut input_schema = infer_schema(&example, "", &hints);
        for path in hints.keys() {
            if cell::schema_at(&input_schema, path).is_none() {
                return Err(format!("meta().params names '{path}', which the example does not have"));
            }
        }
        input_schema["$schema"] = json!("https://json-schema.org/draft/2020-12/schema");
        input_schema["title"] = json!(format!("{} request", docs.title));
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
        Ok(ScriptCapability {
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
        })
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
        // `input.x.map(|v| v * input.by)`: the closure shares `input` while `map` holds it
        EvalAltResult::ErrorDataRace(..) => refusal(
            "invalid_input",
            "script_error",
            "",
            "a closure reads the variable its own call is made on: copy the field first, let k = input.k;, and use k in the closure".to_owned(),
        ),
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
            "outputs": self.meta.get("outputs").cloned().unwrap_or(json!({})),
        })
    }

    fn verify(&self, input: &Value, output: &Value) -> Option<Result<bool, String>> {
        self.check(input, output).transpose()
    }
}

/// A package of this build, loaded when it is first asked for anything but its id.
///
/// Loading runs its examples only when the build recorded no output schema for this source
/// ([`recorded_output`]). An MCP client lists every tool as soon as it connects and gives up after
/// a few seconds; running the examples of every package took longer than that on a busy machine.
pub struct Packaged {
    name: &'static str,
    source: &'static str,
    output_schema: Option<&'static str>,
    loaded: OnceLock<ScriptCapability>,
}

impl Packaged {
    /// The package, its output schema computed from its examples when it loads.
    pub fn new(name: &'static str, source: &'static str) -> Self {
        Packaged { name, source, output_schema: None, loaded: OnceLock::new() }
    }

    /// The package with the output schema the build recorded for it, computed when there is none.
    pub fn recorded(name: &'static str, source: &'static str) -> Self {
        Packaged { output_schema: recorded_output(name), ..Self::new(name, source) }
    }

    fn try_load(&self) -> Result<ScriptCapability, String> {
        let Some(schema) = self.output_schema else {
            return ScriptCapability::new(BUILTIN_PREFIX, self.name, self.source);
        };
        let mut cap = ScriptCapability::read(BUILTIN_PREFIX, self.name, self.source)?;
        cap.descriptor.output_schema = serde_json::from_str(schema).map_err(|e| format!("the recorded output schema: {e}"))?;
        Ok(cap)
    }

    /// The package itself. A package that does not load is a defect of this build, and is named.
    fn load(&self) -> &ScriptCapability {
        self.loaded.get_or_init(|| {
            self.try_load().unwrap_or_else(|e| panic!("algorithms/{}/{SOURCE_FILE}: {e}", self.name))
        })
    }
}

impl Capability for Packaged {
    fn descriptor(&self) -> Descriptor {
        self.load().descriptor()
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        self.load().invoke(input).map_err(|e| refusals::name_precondition(self.name, e))
    }

    fn origin(&self) -> Value {
        self.load().origin()
    }

    fn hints(&self) -> Value {
        self.load().hints()
    }

    fn verify(&self, input: &Value, output: &Value) -> Option<Result<bool, String>> {
        self.load().verify(input, output)
    }
}

/// The packages of this build, found by the build script: `(name, source)`, by name.
pub fn packages() -> &'static [(&'static str, &'static str)] {
    include!(concat!(env!("OUT_DIR"), "/algorithm_packages.rs"))
}

/// The output schema `public/capabilities.json` records for a package of this build, when it was
/// recorded for the source this build embeds (the build script compares the digests).
pub fn recorded_output(name: &str) -> Option<&'static str> {
    let all: &[(&str, &str)] = include!(concat!(env!("OUT_DIR"), "/recorded_outputs.rs"));
    all.iter().find(|(n, _)| *n == name).map(|(_, schema)| *schema)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_package_of_the_build_loads_on_first_use_and_is_the_package_loaded_at_once() {
        let (name, source) = *packages().iter().find(|(n, _)| *n == "euclid-gcd").expect("euclid-gcd ships");
        let input = json!({ "a": 1071, "b": 462 });
        let lazy = Packaged::new(name, source);
        assert!(lazy.loaded.get().is_none());
        let output = lazy.invoke(&input.to_string()).unwrap();
        assert!(lazy.loaded.get().is_some());
        let eager = ScriptCapability::new(BUILTIN_PREFIX, name, source).unwrap();
        assert_eq!(output, eager.invoke(&input.to_string()).unwrap());
        assert_eq!(lazy.descriptor(), eager.descriptor());
        assert_eq!((lazy.origin(), lazy.hints()), (eager.origin(), eager.hints()));
        assert_eq!(lazy.verify(&input, &output), eager.verify(&input, &output));
        assert_eq!(cell::card(&lazy), cell::card(&eager));
    }

    /// What keeps `tools/list` inside an MCP client's limit, as a count instead of a time: no
    /// package of the build runs an example to be described, and none is described differently.
    #[test]
    fn every_package_of_the_build_is_described_without_running_and_as_its_examples_describe_it() {
        let unrecorded: Vec<&str> = packages().iter().map(|(n, _)| *n).filter(|n| recorded_output(n).is_none()).collect();
        assert!(unrecorded.is_empty(), "public/capabilities.json records no result for the source of these; run `just capabilities`: {unrecorded:?}");
        for (name, source) in packages() {
            let (recorded, computed) = (Packaged::recorded(name, source), Packaged::new(name, source));
            assert_eq!(recorded.descriptor(), computed.descriptor(), "{name}: run `just capabilities`");
            assert_eq!(recorded.load().reference_output(), &Value::Null, "{name} ran its examples");
            assert_ne!(computed.load().reference_output(), &Value::Null, "{name}");
        }
        assert_eq!(recorded_output("no-such-package"), None);
    }

    /// `just describe-bench`. It measures and compares nothing: the test above counts instead.
    #[test]
    #[ignore = "a benchmark: just describe-bench"]
    fn describing_every_package() {
        let ways: [(&str, fn(&'static str, &'static str) -> Packaged); 2] = [("recorded", Packaged::recorded), ("computed", Packaged::new)];
        for (what, package) in ways {
            let mut ms: Vec<f64> = (0..11)
                .map(|_| {
                    let start = std::time::Instant::now();
                    for (name, source) in packages() {
                        std::hint::black_box(package(name, source).descriptor());
                    }
                    start.elapsed().as_secs_f64() * 1e3
                })
                .collect();
            ms.sort_by(f64::total_cmp);
            println!("bench describe {} packages, {what}: median {:.1} ms, min {:.1} ms over {} runs", packages().len(), ms[ms.len() / 2], ms[0], ms.len());
        }
    }

    #[test]
    #[should_panic(expected = "algorithms/euclid-gcd/algorithm.rhai: the recorded output schema: ")]
    fn a_recorded_schema_that_is_not_json_is_named() {
        let (name, source) = *packages().iter().find(|(n, _)| *n == "euclid-gcd").expect("euclid-gcd ships");
        Packaged { output_schema: Some("{"), ..Packaged::new(name, source) }.descriptor();
    }

    #[test]
    #[should_panic(expected = "algorithms/broken/algorithm.rhai: ")]
    fn a_package_of_the_build_that_does_not_load_is_named() {
        Packaged::new("broken", "fn run(i) { i }").descriptor();
    }

    #[test]
    fn a_result_is_described_by_what_every_output_shares() {
        let one = |v: Value| describe([&v]);
        assert_eq!(one(json!({ "b": true, "i": 1, "f": 2.5, "s": "a" }))["properties"],
            json!({ "b": { "type": "boolean" }, "i": { "type": "integer" }, "f": { "type": "number" }, "s": { "type": "string" } }));
        // a place that is only ever null says nothing about its type
        assert_eq!(one(json!(null)), json!({}));
        assert_eq!(one(json!([])), json!({ "type": "array", "items": {} }));
        // a null in one output, or in one item, makes that place nullable and no other
        assert_eq!(
            describe(&[json!({ "cost": 1, "n": 2 }), json!({ "cost": null, "n": 3 })])["properties"],
            json!({ "cost": { "type": ["integer", "null"] }, "n": { "type": "integer" } })
        );
        assert_eq!(one(json!([0, null, 3]))["items"], json!({ "type": ["integer", "null"] }));
        assert_eq!(describe(&[json!([1]), json!(null)]), json!({ "type": ["array", "null"], "items": { "type": "integer" } }));
        assert_eq!(describe(&[json!(null), json!({ "a": 1 })])["type"], json!(["object", "null"]));
        // integers beside fractions are numbers; a list that is empty in one output is typed by another
        assert_eq!(one(json!([1, 2.5]))["items"], json!({ "type": "number" }));
        assert_eq!(describe(&[json!([]), json!(["a"])])["items"], json!({ "type": "string" }));
        // a field some output lacks is described and not required, whichever output lacks it
        let (more, less) = (json!({ "a": 1, "b": "x" }), json!({ "a": 2 }));
        for d in [describe([&more, &less]), describe([&less, &more])] {
            assert_eq!(d["required"], json!(["a"]));
            assert_eq!(d["properties"]["b"], json!({ "type": "string" }));
        }
        // values of several types, and items of several kinds, constrain nothing, in any output
        assert_eq!(describe(&[json!({ "x": 1 }), json!({ "x": "a" })])["properties"]["x"], json!({}));
        let events = json!([{ "kind": "push", "payload": { "op": "push" } }, { "kind": "visit", "payload": { "vertex": "A" } }]);
        assert_eq!(one(events.clone())["items"], json!({}));
        assert_eq!(describe(&[json!([events[0]]), json!([events[1]])])["items"], json!({}));
        assert_eq!(one(json!([1, "a", 2]))["items"], json!({}));
    }

    /// The first place of a value its described schema refuses: the words `describe` writes, as a
    /// JSON Schema validator reads them (examples/output-schema/mcp-client.mjs runs a real one).
    fn refused(v: &Value, s: &Value, path: &str) -> Option<String> {
        let ty = match v {
            Value::Null => "null",
            Value::Bool(_) => "boolean",
            Value::Number(n) if n.is_i64() => "integer",
            Value::Number(_) => "number",
            Value::String(_) => "string",
            Value::Array(_) => "array",
            Value::Object(_) => "object",
        };
        let is = |t: &Value| t == ty || (t == "number" && ty == "integer");
        let typed = match &s["type"] {
            Value::Null => true,
            Value::Array(any) => any.iter().any(is),
            one => is(one),
        };
        let lacks = |k: &&Value| v.get(k.as_str().unwrap()).is_none();
        if !typed || (v.is_object() && s["required"].as_array().is_some_and(|r| r.iter().any(|k| lacks(&k)))) {
            return Some(path.into());
        }
        match v {
            Value::Array(a) => a.iter().enumerate().find_map(|(i, x)| refused(x, &s["items"], &format!("{path}[{i}]"))),
            Value::Object(m) => m.iter().find_map(|(k, x)| refused(x, &s["properties"][k], &format!("{path}.{k}"))),
            _ => None,
        }
    }

    fn package(name: &str) -> ScriptCapability {
        let (name, source) = packages().iter().find(|(n, _)| *n == name).expect("the package ships");
        ScriptCapability::new(BUILTIN_PREFIX, name, source).unwrap()
    }

    #[test]
    fn a_null_validates_where_a_package_answers_one_and_is_refused_where_none_does() {
        for (name, request, null_at) in [
            ("bellman-ford", json!({ "vertices": 3, "source": 0, "edges": [[0, 1, 4]] }), "/dist/2"),
            ("floyd-warshall", json!({ "vertices": 2, "edges": [[0, 1, 4]] }), "/dist/1/0"),
            ("dijkstra", json!({ "edges": [{ "from": "A", "to": "B", "cost": 1 }, { "from": "C", "to": "A", "cost": 1 }], "start": "A", "target": "C" }), "/cost"),
        ] {
            let c = package(name);
            let s = c.descriptor().output_schema;
            let out = c.invoke(&request.to_string()).unwrap();
            assert_eq!(out.pointer(null_at), Some(&Value::Null), "{name}");
            assert_eq!(refused(&out, &s, ""), None, "{name}");
        }
        let c = package("binary-search");
        let s = c.descriptor().output_schema;
        let mut out = c.reference_output().clone();
        assert_eq!(refused(&out, &s, ""), None);
        out["index"] = Value::Null;
        assert_eq!(refused(&out, &s, ""), Some(".index".into()));
        out.as_object_mut().unwrap().remove("index");
        assert_eq!(refused(&out, &s, ""), Some("".into()));
        // a leaf inside a list, and one inside a list's maps
        let s = describe([&json!({ "xs": [1, 2], "rows": [{ "a": 1 }] })]);
        assert_eq!(refused(&json!({ "xs": [1, null], "rows": [] }), &s, ""), Some(".xs[1]".into()));
        assert_eq!(refused(&json!({ "xs": [], "rows": [{ "a": null }] }), &s, ""), Some(".rows[0].a".into()));
    }

    /// What a package's cases.json shows that its examples do not, by the first case that does.
    /// `cases` holds the requests that run; a `refused` request has no output.
    fn beyond_examples(c: &ScriptCapability, file: &Value) -> Option<String> {
        let run = |input: &Value| c.invoke(&input.to_string()).unwrap_or_else(|e| panic!("{}: {input}: {e}", c.name()));
        let mut outputs: Vec<Value> = c.descriptor.examples.iter().map(|e| run(&e.input)).collect();
        let from_examples = describe(&outputs);
        file["cases"].as_array().expect("a cases.json lists its cases").iter().find_map(|case| {
            outputs.push(run(&case["input"]));
            (describe(&outputs) != from_examples).then(|| case["id"].to_string())
        })
    }

    #[test]
    fn the_examples_of_every_package_show_all_that_its_reference_cases_show() {
        let (mut read, mut hidden) = (0, Vec::new());
        for (name, _) in packages() {
            let path = format!("{}/../../algorithms/{name}/cases.json", env!("CARGO_MANIFEST_DIR"));
            // cases.json is an optional part: a package without one is described by its examples
            let Ok(text) = std::fs::read_to_string(path) else { continue };
            read += 1;
            let more = beyond_examples(&package(name), &serde_json::from_str(&text).unwrap());
            hidden.extend(more.map(|case| format!("{name}: {case}")));
        }
        assert!(hidden.is_empty(), "the output of these cases has a null, a type or a field no example shows, so the outputSchema would refuse or miss it; add their requests to meta().examples: {hidden:#?}");
        assert!(read > 0, "no cases.json was found under algorithms/");
        // the check refuses a case that shows a null its examples do not
        let src = "//! # H\n//!\n//! s.\nfn example() { #{ x: 2 } }\nfn run(input) { #{ y: if input.x > 0 { input.x } else { () } } }\n";
        let c = ScriptCapability::new(INSTALLED_PREFIX, "h", src).unwrap();
        let file = json!({ "cases": [{ "id": "some", "input": { "x": 1 } }, { "id": "none", "input": { "x": 0 } }] });
        assert_eq!(beyond_examples(&c, &file), Some("\"none\"".into()));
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
    fn a_closure_that_reads_what_its_call_holds_is_told_what_to_write() {
        let src = |body: &str| format!("//! # T\n//!\n//! s.\nfn example() {{ #{{ x: [1.0], by: 2.0 }} }}\nfn run(input) {{ {body} }}\n");
        let e = ScriptCapability::new("user.", "t", &src("#{ y: input.x.map(|v| v * input.by) }")).err().expect("refused");
        assert!(e.contains("copy the field first"), "{e}");
        assert!(ScriptCapability::new("user.", "t", &src("let by = input.by; #{ y: input.x.map(|v| v * by) }")).is_ok());
    }

    #[test]
    fn an_output_hint_gives_a_result_its_unit_and_names_only_what_the_result_has() {
        let with = |meta: &str| {
            let src = format!("//! # O\n//!\n//! s.\nfn example() {{ #{{ xs: [1.0], g: 2.0 }} }}\nfn meta() {{ #{{ {meta} }} }}\nfn run(i) {{ #{{ ys: i.xs }} }}\n");
            ScriptCapability::new(INSTALLED_PREFIX, "o", &src)
        };
        let c = with("params: #{ g: #{ port: true, unit: \"V\" }, xs: #{ index: \"s\" } }, outputs: #{ ys: #{ unit: \"V\", index: \"s\", label: \"Out\" } }").unwrap();
        let card = cell::card(&c);
        assert_eq!(card["outputs"]["ys"], json!({ "unit": "V", "index": "s", "label": "Out" }));
        let by = |p: &str| card["params"].as_array().unwrap().iter().find(|x| x["path"] == p).unwrap().clone();
        assert_eq!((&by("g")["port"], &by("g")["unit"], &by("xs")["index"]), (&json!(true), &json!("V"), &json!("s")));
        let refuse = |m: &str| with(m).err().unwrap_or_default();
        assert!(refuse("outputs: #{ nope: #{ unit: \"V\" } }").contains("which no example's result has"));
        assert!(refuse("outputs: #{ ys: #{ colour: \"red\" } }").contains("names 'colour'"));
        assert!(refuse("outputs: #{ ys: #{ unit: 3 } }").contains("is not a string"));
        assert!(refuse("outputs: #{ ys: 1 }").contains("is not a map"));
        assert!(refuse("outputs: 1").contains("meta().outputs is a map"));
        // a package that says nothing of its results has no such key: the manifest is unchanged
        assert!(cell::card(&with("").unwrap()).get("outputs").is_none());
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
