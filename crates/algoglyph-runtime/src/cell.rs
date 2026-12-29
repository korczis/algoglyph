//! What a Smart Cell is made of, derived for every capability alike: its parameters (from the
//! reference request and the input schema), its views (from the shape of the reference result),
//! where it comes from, and the digests that pin it. Nothing here names a capability: a compiled
//! kernel and an algorithm package get their cell the same way, and so does a package installed
//! in the browser at run time.
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};

use crate::Capability;

/// `sha256:<hex>` of some bytes: how a source, a contract and a request are pinned.
pub fn digest(bytes: &[u8]) -> String {
    let mut h = Sha256::new();
    h.update(bytes);
    let out = h.finalize();
    let mut s = String::with_capacity(7 + 64);
    s.push_str("sha256:");
    for b in out {
        s.push_str(&format!("{b:02x}"));
    }
    s
}

/// JSON text with every map's keys sorted, at every depth: the form a digest is taken of, so two
/// equal values have one digest whatever order they were written in.
pub fn canonical(v: &Value) -> String {
    fn sort(v: &Value) -> Value {
        match v {
            Value::Object(m) => {
                let mut keys: Vec<&String> = m.keys().collect();
                keys.sort();
                let mut out = Map::new();
                for k in keys {
                    out.insert(k.clone(), sort(&m[k]));
                }
                Value::Object(out)
            }
            Value::Array(a) => Value::Array(a.iter().map(sort).collect()),
            x => x.clone(),
        }
    }
    // serde_json's map keeps insertion order only with preserve_order; sorted insertion is the
    // same text either way
    serde_json::to_string(&sort(v)).expect("a value serialises")
}

/// The schema node a `$ref` (or an `allOf` of one, or a nullable `anyOf`) stands for.
fn resolve<'a>(root: &'a Value, mut node: &'a Value) -> &'a Value {
    for _ in 0..16 {
        if let Some(r) = node.get("$ref").and_then(Value::as_str) {
            let Some(name) = r.strip_prefix("#/$defs/") else { return node };
            match root.get("$defs").and_then(|d| d.get(name)) {
                Some(n) => node = n,
                None => return node,
            }
        } else if let Some(one) = node.get("allOf").and_then(Value::as_array).filter(|a| a.len() == 1) {
            node = &one[0];
        } else if let Some(any) = node.get("anyOf").and_then(Value::as_array) {
            match any.iter().find(|s| s.get("type").and_then(Value::as_str) != Some("null")) {
                Some(n) => node = n,
                None => return node,
            }
        } else {
            return node;
        }
    }
    node
}

/// The schema of the field at a dotted path (`grid.width`), resolving references.
pub fn schema_at<'a>(root: &'a Value, path: &str) -> Option<&'a Value> {
    let mut node = resolve(root, root);
    if path.is_empty() {
        return Some(node);
    }
    for key in path.split('.') {
        node = resolve(root, node.get("properties")?.get(key)?);
    }
    Some(node)
}

/// The options of a field: its `enum`, or the constants of a `oneOf`.
fn options(s: &Value) -> Option<Value> {
    if let Some(e) = s.get("enum") {
        return Some(e.clone());
    }
    let consts: Vec<Value> = s.get("oneOf")?.as_array()?.iter().filter_map(|o| o.get("const").cloned()).collect();
    (!consts.is_empty()).then(|| Value::Array(consts))
}

fn label(path: &str) -> String {
    let last = path.rsplit('.').next().unwrap_or(path).replace('_', " ");
    let mut c = last.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

/// The parameters of a cell: one per scalar leaf of the reference request, in its order, typed and
/// bounded from the input schema and explained by its description; a pair of integers is a
/// `point`, and a list or anything else not scalar is one `json` parameter.
/// `hints` are a package's (`meta().params`): a label, a unit and a step.
pub fn params(example: &Value, schema: &Value, hints: &Value) -> Vec<Value> {
    fn walk(v: &Value, path: &str, schema: &Value, hints: &Value, out: &mut Vec<Value>) {
        if let Value::Object(m) = v {
            for (k, x) in m {
                if path.is_empty() && k == "contract_version" {
                    continue;
                }
                let p = if path.is_empty() { k.clone() } else { format!("{path}.{k}") };
                walk(x, &p, schema, hints, out);
            }
            return;
        }
        let s = schema_at(schema, path).cloned().unwrap_or(json!({}));
        let hint = hints.get(path).cloned().unwrap_or(json!({}));
        let ty = match v {
            Value::Bool(_) => "boolean",
            Value::Number(n) if (n.is_i64() || n.is_u64()) && s.get("type").and_then(Value::as_str) != Some("number") => "integer",
            Value::Number(_) => "number",
            Value::String(_) => "string",
            Value::Array(a) if a.len() == 2 && a.iter().all(|x| x.is_i64()) => "point",
            _ => "json",
        };
        let mut p = json!({
            "path": path,
            "label": hint.get("label").and_then(Value::as_str).map(str::to_owned).unwrap_or_else(|| label(path)),
            "type": ty,
            "default": v,
        });
        for (from, to) in [("minimum", "min"), ("maximum", "max")] {
            if let Some(x) = s.get(from) {
                p[to] = x.clone();
            }
        }
        if let Some(o) = options(&s) {
            p["options"] = o;
        }
        if let Some(x) = s.get("description") {
            p["help"] = x.clone();
        }
        for k in ["step", "unit", "help", "index", "port"] {
            if let Some(x) = hint.get(k) {
                p[k] = x.clone();
            }
        }
        if let Some(x) = s.get("maxItems") {
            p["max_items"] = x.clone();
        }
        out.push(p);
    }
    // a top-level field the reference request leaves out is still a parameter when the schema
    // gives it a scalar default (a search whose example lists everything has a query to type)
    let mut request = example.clone();
    if let (Value::Object(m), Some(Value::Object(props))) = (&mut request, resolve(schema, schema).get("properties")) {
        for (k, s) in props {
            let d = resolve(schema, s).get("default");
            if k != "contract_version" && !m.contains_key(k) && d.is_some_and(is_scalar) {
                m.insert(k.clone(), d.cloned().unwrap_or(Value::Null));
            }
        }
    }
    let mut out = Vec::new();
    walk(&request, "", schema, hints, &mut out);
    out
}

fn is_scalar(v: &Value) -> bool {
    matches!(v, Value::Bool(_) | Value::Number(_) | Value::String(_) | Value::Null)
}

/// The view an array asks for, by the shape of its items.
fn array_view(key: &str, a: &[Value]) -> Option<Value> {
    let first = a.first()?;
    if a.iter().all(Value::is_number) {
        return (a.len() >= 2).then(|| json!({ "kind": "chart", "key": key }));
    }
    if a.iter().all(|x| x.as_array().is_some_and(|r| r.len() == 2 && r.iter().all(Value::is_number))) {
        return Some(json!({ "kind": "points", "key": key }));
    }
    if let Some(w) = first.as_array().map(Vec::len) {
        if w >= 1 && a.len() >= 2 && a.iter().all(|r| r.as_array().is_some_and(|r| r.len() == w && r.iter().all(Value::is_number))) {
            return Some(json!({ "kind": "grid", "key": key }));
        }
    }
    if a.iter().all(Value::is_object) {
        let mut columns: Vec<String> = Vec::new();
        for row in a {
            for (k, x) in row.as_object().expect("an object") {
                if is_scalar(x) && !columns.contains(k) {
                    columns.push(k.clone());
                }
            }
        }
        return (!columns.is_empty()).then(|| json!({ "kind": "table", "key": key, "columns": columns }));
    }
    if a.iter().all(Value::is_string) {
        return Some(json!({ "kind": "list", "key": key }));
    }
    None
}

/// The views of a result, inferred from its shape:
///
/// - `compare`: two or more maps side by side that share scalar fields (two searches, two runs);
/// - `readouts`: every other scalar, at the top and one map down (`findings.same_cost`);
/// - `chart`: a list of numbers; `points`: a list of pairs; `grid`: a rectangle of numbers;
///   `table`: a list of maps; `list`: a list of strings; at the top and one map down.
///
/// A result that is not a map is one `value` view.
pub fn views(output: &Value) -> Vec<Value> {
    let Some(top) = output.as_object() else { return vec![json!({ "kind": "value" })] };
    let mut out: Vec<Value> = Vec::new();
    let scalars_of = |m: &Map<String, Value>| -> Vec<String> {
        m.iter().filter(|(_, x)| is_scalar(x)).map(|(k, _)| k.clone()).collect()
    };
    // maps that share at least two scalar fields are compared, not read one by one
    let maps: Vec<(&String, &Map<String, Value>)> = top.iter().filter_map(|(k, v)| v.as_object().map(|m| (k, m))).collect();
    let mut compared: Vec<&String> = Vec::new();
    let mut fields: Vec<String> = Vec::new();
    for (i, (k, m)) in maps.iter().enumerate() {
        let mine = scalars_of(m);
        let peers: Vec<&String> = maps
            .iter()
            .enumerate()
            .filter(|(j, (_, o))| *j != i && mine.iter().filter(|f| o.get(*f).is_some_and(is_scalar)).count() >= 2)
            .map(|(_, (n, _))| *n)
            .collect();
        if !peers.is_empty() {
            compared.push(k);
            for f in mine {
                if !fields.contains(&f) && peers.iter().all(|p| top[*p].get(&f).is_some_and(is_scalar)) {
                    fields.push(f);
                }
            }
        }
    }
    let mut readouts: Vec<String> = Vec::new();
    let mut shaped: Vec<Value> = Vec::new();
    for (k, v) in top {
        match v {
            x if is_scalar(x) => readouts.push(k.clone()),
            Value::Array(a) => shaped.extend(array_view(k, a)),
            Value::Object(m) => {
                for (k2, x) in m {
                    let path = format!("{k}.{k2}");
                    match x {
                        x if is_scalar(x) => {
                            if !(compared.contains(&k) && fields.contains(k2)) {
                                readouts.push(path);
                            }
                        }
                        Value::Array(a) => shaped.extend(array_view(&path, a)),
                        _ => {}
                    }
                }
            }
            _ => {}
        }
    }
    if !compared.is_empty() {
        out.push(json!({ "kind": "compare", "of": compared, "fields": fields }));
    }
    if !readouts.is_empty() {
        out.push(json!({ "kind": "readouts", "keys": readouts }));
    }
    out.extend(shaped);
    out
}

/// A cell's card for one capability: where it comes from, its pins, its parameters and views.
/// The views are inferred from the reference request's result, run here; a package's `views`
/// hint replaces them.
pub fn card(c: &dyn Capability) -> Value {
    let d = c.descriptor();
    let hints = c.hints();
    let example = d.examples.first().map(|e| e.input.clone()).unwrap_or(json!({}));
    let views = match hints.get("views") {
        Some(Value::Array(v)) => Value::Array(v.clone()),
        _ => match c.invoke(&example.to_string()) {
            Ok(out) => Value::Array(views(&out)),
            Err(_) => json!([]),
        },
    };
    let contract = serde_json::to_value(&d).expect("a descriptor serialises");
    let mut card = json!({
        "origin": c.origin(),
        "contract_digest": digest(canonical(&contract).as_bytes()),
        "params": params(&example, &d.input_schema, hints.get("params").unwrap_or(&json!({}))),
        "views": views,
    });
    // what a package says of its results (a unit, a label, an axis); absent when it says nothing
    if let Some(o) = hints.get("outputs").filter(|o| o.as_object().is_some_and(|m| !m.is_empty())) {
        card["outputs"] = o.clone();
    }
    card
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_digest_is_sha256_and_canonical_text_ignores_key_order() {
        assert_eq!(digest(b"abc"), "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        let a: Value = serde_json::from_str(r#"{"b":1,"a":{"d":[1,{"z":0,"y":1}],"c":2}}"#).unwrap();
        assert_eq!(canonical(&a), r#"{"a":{"c":2,"d":[1,{"y":1,"z":0}]},"b":1}"#);
    }

    #[test]
    fn a_field_the_example_leaves_out_is_a_parameter_with_its_default() {
        let schema = json!({ "type": "object", "properties": {
            "contract_version": { "type": "integer", "default": 1 },
            "query": { "type": "string", "default": "", "description": "Words to rank by." },
            "filter": { "type": "object" },
        } });
        let p = params(&json!({}), &schema, &json!({}));
        assert_eq!(p.len(), 1, "{p:?}");
        assert_eq!(p[0]["path"], "query");
        assert_eq!(p[0]["default"], "");
        assert_eq!(p[0]["type"], "string");
    }

    #[test]
    fn params_follow_the_request_and_read_bounds_through_references() {
        let schema = json!({
            "type": "object",
            "properties": { "grid": { "$ref": "#/$defs/Grid" }, "mode": { "oneOf": [{ "const": "a" }, { "const": "b" }] } },
            "$defs": { "Grid": { "type": "object", "properties": {
                "width": { "type": "integer", "minimum": 1, "maximum": 64 },
                "walls": { "type": "array", "maxItems": 9 } } } },
        });
        let example = json!({ "contract_version": 1, "grid": { "width": 3, "walls": [[0, 1]] }, "mode": "a" });
        let p = params(&example, &schema, &json!({ "grid.width": { "label": "Columns", "unit": "cells" } }));
        assert_eq!(p.len(), 3, "{p:?}");
        // a map's keys come sorted (JSON and Rhai maps alike), so the parameters do too
        assert_eq!(p[0]["type"], "json");
        assert_eq!(p[0]["max_items"], 9);
        assert_eq!(p[1], json!({ "path": "grid.width", "label": "Columns", "type": "integer", "default": 3, "min": 1, "max": 64, "unit": "cells" }));
        assert_eq!(p[2]["options"], json!(["a", "b"]));
        assert_eq!(p[2]["label"], "Mode");
    }

    #[test]
    fn views_are_inferred_from_the_shape_of_a_result() {
        let out = json!({
            "gcd": 21, "steps": [{ "a": 1, "b": 2 }], "primes": [2, 3, 5],
            "path": [[0, 0], [0, 1]], "distances": [[0, 1, 2], [1, 2, 3]],
            "names": ["x"], "one": [7],
            "dijkstra": { "cost": 3, "processed": 9, "path": [[0, 0], [1, 0]] },
            "astar": { "cost": 3, "processed": 5, "extra": true },
            "findings": { "same_cost": true },
        });
        let v = views(&out);
        let kinds: Vec<&str> = v.iter().map(|x| x["kind"].as_str().unwrap()).collect();
        assert_eq!(kinds, ["compare", "readouts", "points", "grid", "list", "points", "chart", "table"], "{v:?}");
        assert_eq!(v[0], json!({ "kind": "compare", "of": ["astar", "dijkstra"], "fields": ["cost", "processed"] }));
        assert_eq!(v[1]["keys"], json!(["astar.extra", "findings.same_cost", "gcd"]));
        assert_eq!(views(&json!(3)), vec![json!({ "kind": "value" })]);
    }
}
