//! A capability as a flow block: its contract as typed ports and controls, and one checked run.
//!
//! What computes a block is a [`Capability`]: a Rhai source, a compiled kernel or, later, anything
//! that answers a request of named fields. What the graph sees of it is a [`Contract`], derived
//! here from the capability's own description and from nothing else, so two implementations with
//! one description are one block. [`run`] is the only way a block computes, and holds it to the
//! contract on both sides: the inputs are the declared ports, the capability judges its request,
//! the result has every declared output as finite numbers, and the capability's own invariant
//! ([`Capability::verify`]) accepts the result.
//!
//! ```
//! use algoglyph_runtime::{block, script::ScriptCapability};
//! use serde_json::json;
//!
//! let source = r#"
//! //! # Gain
//! //!
//! //! Multiplies a signal.
//! fn example() { #{ x: [1.0, 2.0], by: 3.0 } }
//! fn meta() { #{
//!     params: #{ x: #{ unit: "V", index: "s" }, by: #{ min: 0.0, max: 10.0 } },
//!     outputs: #{ y: #{ unit: "V", index: "s" } },
//! } }
//! fn run(input) { let by = input.by; #{ y: input.x.map(|v| v * by) } }
//! fn check(input, output) { output.y.len() == input.x.len() }
//! "#;
//! let gain = ScriptCapability::new("user.", "gain", source.trim_start()).unwrap();
//! let contract = block::contract(&gain).unwrap();
//! assert_eq!(contract.inputs[0].unit.as_deref(), Some("V"));
//! assert_eq!(contract.params[0].key(), "by");
//!
//! let inputs = serde_json::from_value(json!({ "x": { "values": [1.0, 4.0], "start": 5.0, "step": 0.5 } })).unwrap();
//! let params = serde_json::from_value(json!({ "by": 2.0 })).unwrap();
//! let out = block::run(&gain, &contract, &params, &inputs).unwrap();
//! assert_eq!(out["y"], json!({ "values": [2.0, 8.0], "start": 5.0, "step": 0.5 }));
//! ```
use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

use crate::{cell, Capability, InvokeError};

/// Ports a side may have, and controls: a block is drawn, so it is bounded.
pub const MAX_PORTS: usize = 16;
/// Characters of a unit.
pub const MAX_UNIT: usize = 24;
/// Characters of a title, a summary, a label or a choice.
pub const MAX_TEXT: usize = 400;
/// The longest port id, as the graph document writes it.
const MAX_ID: usize = 16;
/// The unit of a number that has none.
const NO_UNIT: &str = "1";

/// The kind of value a port carries.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    /// A list of numbers along an axis.
    Series,
    /// One number.
    Scalar,
    /// Every number of the result, for a readout.
    Record,
}

/// One end of a block.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Port {
    pub id: String,
    /// The field of the request or the result, when the id could not be its name.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub from: Option<String>,
    pub label: String,
    pub kind: Kind,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub unit: Option<String>,
    /// The unit of a series' axis.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub index: Option<String>,
    /// The fields of a record.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub fields: Option<Vec<String>>,
}

impl Port {
    /// The field of the request or the result this port stands for.
    pub fn field(&self) -> &str {
        self.from.as_deref().unwrap_or(&self.id)
    }
}

/// A setting of a block that is not wired: a slider, a switch or a choice.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum Param {
    Range { key: String, label: String, min: f64, max: f64, step: f64, value: f64 },
    Toggle { key: String, label: String, value: bool },
    Select { key: String, label: String, options: Vec<String>, value: String },
}

impl Param {
    pub fn key(&self) -> &str {
        match self {
            Param::Range { key, .. } | Param::Toggle { key, .. } | Param::Select { key, .. } => key,
        }
    }
}

/// What the graph sees of a block.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Contract {
    pub title: String,
    pub summary: String,
    pub inputs: Vec<Port>,
    pub outputs: Vec<Port>,
    pub params: Vec<Param>,
}

/// What a connection brings to an input.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Input {
    Series { values: Vec<f64>, start: f64, step: f64 },
    Scalar(f64),
}

fn refuse(reason: &str, field: Option<&str>, message: impl Into<String>) -> InvokeError {
    InvokeError { code: "invalid_input".into(), reason: reason.into(), field: field.map(str::to_owned), message: message.into() }
}

/// A schema's type; a nullable leaf (`["integer", "null"]`) reads as its other type.
fn type_of(s: &Value) -> &str {
    match &s["type"] {
        Value::Array(a) => a.iter().filter_map(Value::as_str).find(|t| *t != "null").unwrap_or(""),
        t => t.as_str().unwrap_or(""),
    }
}

fn numeric(s: &Value) -> bool {
    matches!(type_of(s), "integer" | "number")
}

/// Port ids of one block: both sides share one namespace, and a taken id gets a number.
struct Ids(BTreeSet<String>);

impl Ids {
    fn take(&mut self, field: &str) -> (String, Option<String>) {
        let clean: String = field.chars().filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit()).collect();
        let stem = if clean.starts_with(|c: char| c.is_ascii_lowercase()) { clean } else { format!("p{clean}") };
        let mut id: String = stem.chars().take(MAX_ID).collect();
        let mut n = 2;
        while self.0.contains(&id) {
            let suffix = n.to_string();
            id = stem.chars().take(MAX_ID - suffix.len()).chain(suffix.chars()).collect();
            n += 1;
        }
        self.0.insert(id.clone());
        let from = (id != field).then(|| field.to_owned());
        (id, from)
    }
}

/// A hint's unit, `1` when it gives none. One that starts with `$` is refused: the graph's
/// validator would read it as a variable, and the port would accept anything.
fn unit(hint: &Value, key: &str, field: &str) -> Result<Option<String>, String> {
    let u = hint[key].as_str().unwrap_or(NO_UNIT);
    if u.is_empty() || u.starts_with('$') || u.chars().count() > MAX_UNIT {
        return Err(format!("{field}: '{u}' is not a unit: 1 to {MAX_UNIT} characters, not starting with $"));
    }
    Ok(Some(u.to_owned()))
}

fn words(field: &str) -> String {
    let mut c = field.replace('_', " ").chars().collect::<Vec<_>>();
    if let Some(first) = c.first_mut() {
        *first = first.to_ascii_uppercase();
    }
    c.into_iter().collect()
}

/// The contract of a capability as a block, or the reason it cannot be one.
///
/// Of the request: a list of numbers is a series input; a number with both bounds is a slider, a
/// switch and a choice are themselves; a number without bounds, or one hinted `port: true`, is a
/// scalar input. A field left unconnected takes the reference request's value. Of the result:
/// each number is a scalar output, all of them together one record, each list of numbers a series
/// output. A request field of any other shape has no port yet, and is named in the refusal.
///
/// ```
/// use algoglyph_runtime::{block, Registry};
/// let r = Registry::builtin();
/// // a graph is no port yet, so this capability is no block, and says why
/// let why = block::contract(r.get("algoglyph.pathfinding.compare").unwrap()).unwrap_err();
/// assert!(why.contains("has no port or control yet"), "{why}");
/// ```
pub fn contract(c: &dyn Capability) -> Result<Contract, String> {
    let d = c.descriptor();
    let hints = c.hints();
    let example = d.examples.first().map(|e| e.input.clone()).unwrap_or(json!({}));
    let cards = cell::params(&example, &d.input_schema, hints.get("params").unwrap_or(&Value::Null));
    let none = Map::new();
    let fields = |s: &Value| s["properties"].as_object().unwrap_or(&none).clone();
    let results = fields(&d.output_schema);
    let numbers: Vec<String> = results.iter().filter(|(_, s)| numeric(s)).map(|(k, _)| k.clone()).collect();
    let mut ids = Ids(BTreeSet::new());
    if !numbers.is_empty() {
        ids.0.insert("readouts".into());
    }
    let mut inputs = Vec::new();
    let mut params = Vec::new();
    for (field, s) in fields(&d.input_schema) {
        if field == "contract_version" {
            continue;
        }
        let card = cards.iter().find(|p| p["path"] == json!(field)).cloned().unwrap_or(Value::Null);
        let label = card["label"].as_str().map_or_else(|| words(&field), str::to_owned);
        let bounds = card["min"].as_f64().zip(card["max"].as_f64());
        let options = card["options"].as_array();
        let value = &card["default"];
        if type_of(&s) == "array" && numeric(&s["items"]) {
            let (unit, index) = (unit(&card, "unit", &field)?, unit(&card, "index", &field)?);
            let (id, from) = ids.take(&field);
            inputs.push(Port { id, from, label, kind: Kind::Series, unit, index, fields: None });
        } else if numeric(&s) && (card["port"] == json!(true) || (bounds.is_none() && options.is_none())) {
            let unit = unit(&card, "unit", &field)?;
            let (id, from) = ids.take(&field);
            inputs.push(Port { id, from, label, kind: Kind::Scalar, unit, index: None, fields: None });
        } else if let Some(options) = options {
            let text = |v: &Value| v.as_str().map_or_else(|| v.to_string(), str::to_owned);
            params.push(Param::Select { key: field, label, options: options.iter().map(text).collect(), value: text(value) });
        } else if let (true, Some((min, max)), Some(value)) = (numeric(&s), bounds, value.as_f64()) {
            let step = card["step"].as_f64().unwrap_or(if type_of(&s) == "integer" { 1.0 } else { (max - min) / 1000.0 });
            if !(min < max && step > 0.0) {
                return Err(format!("{field}: a slider needs min below max and a step above 0"));
            }
            params.push(Param::Range { key: field, label, min, max, step, value });
        } else if let Some(value) = value.as_bool() {
            params.push(Param::Toggle { key: field, label, value });
        } else {
            let shape = if type_of(&s).is_empty() { "a value" } else { type_of(&s) };
            return Err(format!("the request field {field} ({shape}) has no port or control yet"));
        }
    }
    let mut outputs = Vec::new();
    if !numbers.is_empty() {
        let fields = Some(numbers.clone());
        outputs.push(Port { id: "readouts".into(), from: None, label: "Readouts".into(), kind: Kind::Record, unit: None, index: None, fields });
    }
    for (field, s) in &results {
        let list = type_of(s) == "array" && numeric(&s["items"]);
        if !list && !numeric(s) {
            continue;
        }
        let hint = &hints["outputs"][field.as_str()];
        let label = hint["label"].as_str().map_or_else(|| words(field), str::to_owned);
        let index = if list { unit(hint, "index", field)? } else { None };
        let unit = unit(hint, "unit", field)?;
        let (id, from) = ids.take(field);
        outputs.push(Port { id, from, label, kind: if list { Kind::Series } else { Kind::Scalar }, unit, index, fields: None });
    }
    if outputs.is_empty() {
        return Err("the result has no number and no list of numbers for a port".into());
    }
    for (what, n) in [("inputs", inputs.len()), ("outputs", outputs.len()), ("controls", params.len())] {
        if n > MAX_PORTS {
            return Err(format!("the block would have {n} {what}; at most {MAX_PORTS}"));
        }
    }
    let labels = inputs.iter().chain(&outputs).map(|p| &p.label);
    if labels.chain([&d.title, &d.summary]).any(|t| t.is_empty() || t.chars().count() > MAX_TEXT) {
        return Err(format!("a title, a summary and a label are 1 to {MAX_TEXT} characters"));
    }
    Ok(Contract { title: d.title, summary: d.summary, inputs, outputs, params })
}

/// The request of one run: the reference request, under the parameters, under what is connected.
fn request(c: &dyn Capability, contract: &Contract, params: &Map<String, Value>, inputs: &BTreeMap<String, Input>) -> Result<Value, InvokeError> {
    let d = c.descriptor();
    let mut out = match d.examples.first().map(|e| &e.input) {
        Some(Value::Object(m)) => m.clone(),
        _ => Map::new(),
    };
    if let Some(k) = params.keys().find(|k| contract.params.iter().all(|p| p.key() != *k)) {
        return Err(refuse("unknown_param", Some(k), "the block has no such control"));
    }
    for p in &contract.params {
        let Some(v) = params.get(p.key()) else { continue };
        // a choice travels as text; the request takes the value the text stands for
        let typed = match p {
            Param::Select { .. } => cell::schema_at(&d.input_schema, p.key())
                .and_then(|s| s["enum"].as_array())
                .and_then(|o| o.iter().find(|x| !x.is_string() && Some(x.to_string().as_str()) == v.as_str()))
                .unwrap_or(v),
            _ => v,
        };
        out.insert(p.key().to_owned(), typed.clone());
    }
    if let Some(k) = inputs.keys().find(|k| contract.inputs.iter().all(|p| p.id != **k)) {
        return Err(refuse("unknown_port", Some(k), "the block has no such input"));
    }
    for p in &contract.inputs {
        let v = match (p.kind, inputs.get(&p.id)) {
            (_, None) => continue,
            (Kind::Series, Some(Input::Series { values, .. })) => json!(values),
            (Kind::Scalar, Some(Input::Scalar(x))) => json!(x),
            (_, Some(_)) => return Err(refuse("wrong_kind", Some(&p.id), "the value is not of the port's kind")),
        };
        out.insert(p.field().to_owned(), whole(v, cell::schema_at(&d.input_schema, p.field())));
    }
    Ok(Value::Object(out))
}

/// `v` as integers where the field takes integers and every number is one: the graph carries
/// doubles, and 3.0 on a wire is the 3 the function asked for. Anything else is left for the
/// capability to refuse.
fn whole(v: Value, schema: Option<&Value>) -> Value {
    let Some(s) = schema else { return v };
    let exact = |x: &Value| x.as_f64().filter(|f| f.fract() == 0.0 && f.abs() <= 9_007_199_254_740_992.0).map(|f| json!(f as i64));
    match &v {
        Value::Array(a) if type_of(&s["items"]) == "integer" => a.iter().map(exact).collect::<Option<Vec<_>>>().map_or(v, Value::Array),
        Value::Number(_) if type_of(s) == "integer" => exact(&v).unwrap_or(v),
        _ => v,
    }
}

fn number(v: &Value, at: &str) -> Result<f64, InvokeError> {
    v.as_f64().filter(|f| f.is_finite()).ok_or_else(|| refuse("broken_contract", Some(at), format!("the result holds {v}, not a finite number")))
}

/// One run of a block, held to its contract: the value of every output port, by port id. A series
/// is `{ values, start, step }`, a scalar a number, a record its rows `[{ label, value, unit }]`.
///
/// A series keeps the axis of the first connected input with as many values along the same unit;
/// any other starts at 0 with step 1.
pub fn run(c: &dyn Capability, contract: &Contract, params: &Map<String, Value>, inputs: &BTreeMap<String, Input>) -> Result<Map<String, Value>, InvokeError> {
    let req = request(c, contract, params, inputs)?;
    let result = c.invoke(&req.to_string())?;
    match c.verify(&req, &result) {
        None | Some(Ok(true)) => {}
        Some(Ok(false)) => return Err(refuse("broken_contract", None, "the function's own check(input, output) refuses this result")),
        Some(Err(m)) => return Err(refuse("broken_contract", None, m)),
    }
    let mut out = Map::new();
    for p in &contract.outputs {
        let at = p.field();
        let v = match p.kind {
            Kind::Scalar => json!(number(&result[at], at)?),
            Kind::Record => {
                let mut rows = Vec::new();
                for f in p.fields.iter().flatten() {
                    let unit = contract.outputs.iter().find(|q| q.kind == Kind::Scalar && q.field() == f).and_then(|q| q.unit.as_deref());
                    rows.push(json!({ "label": f.replace('_', " "), "value": number(&result[f.as_str()], f)?, "unit": unit.unwrap_or(NO_UNIT) }));
                }
                Value::Array(rows)
            }
            Kind::Series => {
                let list = result[at].as_array().ok_or_else(|| refuse("broken_contract", Some(at), "the result holds no list here"))?;
                let values = list.iter().enumerate().map(|(i, x)| number(x, &format!("{at}[{i}]"))).collect::<Result<Vec<_>, _>>()?;
                let axis = contract.inputs.iter().filter(|q| q.kind == Kind::Series && q.index == p.index).find_map(|q| match inputs.get(&q.id) {
                    Some(Input::Series { values: v, start, step }) if v.len() == values.len() => Some((*start, *step)),
                    _ => None,
                });
                let (start, step) = axis.unwrap_or((0.0, 1.0));
                json!({ "values": values, "start": start, "step": step })
            }
        };
        out.insert(p.id.clone(), v);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::script::ScriptCapability;
    use crate::Registry;

    fn cap(example: &str, meta: &str, body: &str) -> ScriptCapability {
        let src = format!("//! # T\n//!\n//! s.\nfn example() {{ #{{ {example} }} }}\nfn meta() {{ #{{ {meta} }} }}\n{body}\n");
        ScriptCapability::new("user.", "t", &src).unwrap()
    }
    fn go(c: &ScriptCapability, params: Value, inputs: Value) -> Result<Map<String, Value>, InvokeError> {
        run(c, &contract(c).unwrap(), params.as_object().unwrap(), &serde_json::from_value(inputs).unwrap())
    }

    #[test]
    fn every_field_takes_the_port_or_the_control_its_type_asks_for() {
        let c = cap(
            "xs: [1.0], n: 2, g: 1.5, k: 3, on: true, mode: \"a\", size: 4",
            "params: #{ xs: #{ unit: \"V\", index: \"s\" }, n: #{ min: 1, max: 9 }, k: #{ min: 0, max: 5, port: true, unit: \"Hz\" }, \
             g: #{ label: \"Gain\" }, mode: #{ options: [\"a\", \"b\"] }, size: #{ options: [4, 8] } }, outputs: #{ ys: #{ unit: \"V\", index: \"s\", label: \"Out\" } }",
            "fn run(i) { #{ ys: i.xs, total_sum: 1.0, name: \"x\" } }",
        );
        let k = contract(&c).unwrap();
        let ports = |ps: &[Port]| ps.iter().map(|p| format!("{} {:?} {} {}", p.id, p.kind, p.unit.as_deref().unwrap_or("-"), p.index.as_deref().unwrap_or("-"))).collect::<Vec<_>>();
        assert_eq!(ports(&k.inputs), ["g Scalar 1 -", "k Scalar Hz -", "xs Series V s"]);
        assert_eq!(ports(&k.outputs), ["readouts Record - -", "totalsum Scalar 1 -", "ys Series V s"]);
        assert_eq!((k.outputs[1].field(), k.outputs[1].label.as_str(), k.outputs[2].label.as_str(), k.inputs[0].label.as_str()), ("total_sum", "Total sum", "Out", "Gain"));
        assert_eq!(k.params.iter().map(Param::key).collect::<Vec<_>>(), ["mode", "n", "on", "size"]);
        assert_eq!(k.params[1], Param::Range { key: "n".into(), label: "N".into(), min: 1.0, max: 9.0, step: 1.0, value: 2.0 });
        assert_eq!(k.params[3], Param::Select { key: "size".into(), label: "Size".into(), options: vec!["4".into(), "8".into()], value: "4".into() });
        // it travels: a document holds it as JSON, and nothing else is read back
        let text = serde_json::to_value(&k).unwrap();
        assert_eq!(serde_json::from_value::<Contract>(text.clone()).unwrap(), k);
        let mut more = text;
        more["inputs"][0]["trusted"] = json!(true);
        assert!(serde_json::from_value::<Contract>(more).is_err());
    }

    #[test]
    fn port_ids_are_short_unique_and_keep_the_field_they_stand_for() {
        let mut ids = Ids(BTreeSet::new());
        assert_eq!(ids.take("x"), ("x".into(), None));
        assert_eq!(ids.take("x_"), ("x2".into(), Some("x_".into())));
        assert_eq!(ids.take("9lives"), ("p9lives".into(), Some("9lives".into())));
        assert_eq!(ids.take("a_very_long_field_name"), ("averylongfieldna".into(), Some("a_very_long_field_name".into())));
        assert_eq!(ids.take("a_very_long_field_name_too"), ("averylongfieldn2".into(), Some("a_very_long_field_name_too".into())));
        assert_eq!(words(""), "");
    }

    #[test]
    fn what_cannot_be_a_block_says_why() {
        let why = |example: &str, meta: &str, result: &str| contract(&cap(example, meta, &format!("fn run(i) {{ #{{ {result} }} }}"))).unwrap_err();
        assert!(why("s: \"a\"", "", "y: 1").contains("field s (string) has no port"));
        assert!(why("s: [[1]]", "", "y: 1").contains("field s (array) has no port"));
        assert!(why("s: ()", "", "y: 1").contains("field s (null) has no port"));
        assert!(why("x: 1", "", "y: \"a\"").contains("no number and no list"));
        assert!(why("x: 1", "params: #{ x: #{ unit: \"$U\" } }", "y: 1").contains("'$U' is not a unit"));
        assert!(why("x: [1]", "params: #{ x: #{ index: \"\" } }", "y: 1").contains("'' is not a unit"));
        assert!(why("x: 1", "outputs: #{ y: #{ unit: \"$U\" } }", "y: 1").contains("y: '$U'"));
        assert!(why("x: 1", "outputs: #{ y: #{ index: \"$U\" } }", "y: [1]").contains("y: '$U'"));
        assert!(why("x: 1", "params: #{ x: #{ min: 1, max: 1 } }", "y: 1").contains("min below max"));
        assert!(why("x: 1", &format!("params: #{{ x: #{{ label: \"{}\" }} }}", "l".repeat(MAX_TEXT + 1)), "y: 1").contains("a label are 1 to"));
        let many = |n: usize| (0..n).map(|i| format!("a{i}: 1.0")).collect::<Vec<_>>().join(", ");
        assert!(why(&many(MAX_PORTS + 1), "", "y: 1").contains("17 inputs; at most 16"));
        assert_eq!(type_of(&json!({ "type": ["null", "integer"] })), "integer");
        assert_eq!(type_of(&json!({ "type": ["null"] })), "");
        assert_eq!(type_of(&json!({})), "");
    }

    #[test]
    fn a_run_lays_wires_over_controls_over_the_reference_request() {
        let c = cap(
            "xs: [1, 2], g: 1.5, size: 4, on: false",
            "params: #{ size: #{ options: [4, 8] }, xs: #{ index: \"s\" } }, outputs: #{ ys: #{ index: \"s\" }, m: #{ unit: \"V\" } }",
            "fn run(i) { let k = i.size; #{ ys: i.xs.map(|x| x * k), zs: [i.g, i.g, i.g], m: i.g, n: if i.on { 1 } else { 0 } } }",
        );
        let r = go(&c, json!({}), json!({})).unwrap();
        assert_eq!(r["ys"], json!({ "values": [4.0, 8.0], "start": 0.0, "step": 1.0 }));
        let r = go(&c, json!({ "size": "8", "on": true }), json!({ "xs": { "values": [3.0, 5.0], "start": 2.0, "step": 0.5 }, "g": 2.0 })).unwrap();
        assert_eq!(r["ys"], json!({ "values": [24.0, 40.0], "start": 2.0, "step": 0.5 }));
        // another length, or another axis unit, is not that input's axis
        assert_eq!(r["zs"], json!({ "values": [2.0, 2.0, 2.0], "start": 0.0, "step": 1.0 }));
        assert_eq!(r["m"], json!(2.0));
        assert_eq!(r["readouts"], json!([{ "label": "m", "value": 2.0, "unit": "V" }, { "label": "n", "value": 1.0, "unit": "1" }]));
    }

    #[test]
    fn a_run_refuses_what_the_contract_does_not_have() {
        let c = cap("xs: [1], g: 1.5", "", "fn run(i) { #{ y: 1 } }");
        let reason = |p: Value, i: Value| go(&c, p, i).unwrap_err();
        assert_eq!(reason(json!({ "q": 1 }), json!({})).reason, "unknown_param");
        assert_eq!(reason(json!({}), json!({ "q": 1.0 })).reason, "unknown_port");
        assert_eq!(reason(json!({}), json!({ "xs": 1.0 })).reason, "wrong_kind");
        assert_eq!(reason(json!({}), json!({ "g": { "values": [], "start": 0.0, "step": 1.0 } })).reason, "wrong_kind");
        // a fraction where the function takes integers is the function's to refuse
        assert_eq!(reason(json!({}), json!({ "xs": { "values": [1.5], "start": 0.0, "step": 1.0 } })).reason, "wrong_type");
    }

    #[test]
    fn a_result_that_breaks_the_contract_is_refused_by_name() {
        let broken = |result: &str, tail: &str| go(&cap("x: 1", "", &format!("fn run(i) {{ if i.x == 1 {{ #{{ y: 1, ys: [1] }} }} else {{ {result} }} }} {tail}")), json!({}), json!({ "x": 2.0 })).unwrap_err();
        assert_eq!(broken("#{ y: \"a\", ys: [1] }", "").field.as_deref(), Some("y"));
        assert_eq!(broken("#{ y: 1, ys: 3 }", "").field.as_deref(), Some("ys"));
        assert_eq!(broken("#{ y: 1, ys: [1, ()] }", "").field.as_deref(), Some("ys[1]"));
        let e = broken("#{ y: 1, ys: [1] }", "fn check(i, o) { i.x == 1 }");
        assert!(e.message.contains("check(input, output) refuses"), "{e}");
        let e = broken("#{ y: 1, ys: [1] }", "fn check(i, o) { if i.x == 1 { true } else { throw \"no\" } }");
        assert_eq!(e.reason, "broken_contract");
        assert!(go(&cap("x: 1", "", "fn run(i) { #{ y: 1 } } fn check(i, o) { true }"), json!({}), json!({})).is_ok());
    }

    /// What a keystroke's derivation and one run cost, over a series of 4096 values:
    /// `just block-bench`. It measures and compares nothing.
    #[test]
    #[ignore = "a benchmark: just block-bench"]
    fn deriving_and_running_a_block() {
        let time = |what: &str, f: &dyn Fn()| {
            let mut ms: Vec<f64> = (0..21)
                .map(|_| {
                    let start = std::time::Instant::now();
                    f();
                    start.elapsed().as_secs_f64() * 1e3
                })
                .collect();
            ms.sort_by(f64::total_cmp);
            println!("bench block {what}: median {:.2} ms, min {:.2} ms over {} runs", ms[ms.len() / 2], ms[0], ms.len());
        };
        let load = || cap("xs: [1.0, 2.0], by: 2.0", "", "fn run(i) { let by = i.by; #{ ys: i.xs.map(|x| x * by) } }");
        time("derive from source", &|| drop(std::hint::black_box(contract(&load()))));
        let c = load();
        let k = contract(&c).unwrap();
        let inputs = BTreeMap::from([("xs".to_owned(), Input::Series { values: vec![0.5; 4096], start: 0.0, step: 1.0 })]);
        time("run on 4096 values", &|| drop(std::hint::black_box(run(&c, &k, &Map::new(), &inputs))));
    }

    /// A capability that is not Rhai is a block by the same derivation and the same run.
    #[test]
    fn any_capability_is_a_block_or_says_why_and_its_reference_request_runs() {
        let r = Registry::builtin();
        let mut blocks = 0;
        for id in ["algoglyph.filter.one-euro", "algoglyph.euclid-gcd", "algoglyph.binary-search", "algoglyph.dsp.fir-design"] {
            let c = r.get(id).unwrap_or_else(|| panic!("{id}"));
            match contract(c) {
                Ok(k) => {
                    blocks += 1;
                    let out = run(c, &k, &Map::new(), &BTreeMap::new()).unwrap_or_else(|e| panic!("{id}: {e}"));
                    assert_eq!(out.keys().collect::<BTreeSet<_>>(), k.outputs.iter().map(|p| &p.id).collect(), "{id}");
                }
                Err(why) => assert!(!why.is_empty()),
            }
        }
        assert!(blocks >= 1);
    }

    #[test]
    fn a_capability_with_no_example_and_no_schema_is_refused_not_a_panic() {
        struct Bare;
        impl Capability for Bare {
            fn descriptor(&self) -> crate::Descriptor {
                crate::Descriptor {
                    id: "bare".into(), contract_version: 1, title: "Bare".into(), summary: "s".into(), catalogue: vec![],
                    input_schema: json!({}), output_schema: json!({ "properties": { "y": { "type": "number" } } }), error_schema: json!({}),
                    limits: json!({}), rules: json!({}), errors: json!([]), examples: vec![],
                }
            }
            fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
                assert_eq!(input, "{}");
                Ok(json!({ "y": 1 }))
            }
        }
        let k = contract(&Bare).unwrap();
        assert_eq!(run(&Bare, &k, &Map::new(), &BTreeMap::new()).unwrap()["y"], json!(1.0));
        assert_eq!(whole(json!(1.0), None), json!(1.0));
    }
}
