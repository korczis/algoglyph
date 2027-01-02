//! Names the precondition a package's refusal breaks (issue #56).
//!
//! A package is refused by its inferred schema (a field) or by its own `throw`, and neither knows
//! the contract. This module adds the contract's word to the refusal's message, for every package
//! of the build alike and on every transport, because [`crate::script::Packaged`] is the one way in:
//!
//! ```text
//!   an edge cost lies in 0 to 1,000,000,000: … [precondition non-negative-costs: Every cost lies …]
//! ```
//!
//! A contract with one precondition needs no more than itself. For one with several,
//! `refusals.json` holds the link, derived from the package's own refused requests and judged by
//! its validators (`scripts/lib/refusals.mjs`, `npm run contract`); nobody types it. Where one
//! `throw` guards two preconditions both are named, joined by `or`. Where the link is not known,
//! or the request breaks no precondition (an unknown field, the operation limit), the message
//! stays as it was: nothing is guessed. So does a crash of the script (`script_error`), which may
//! be a defect of the script as well as of the request; the package must refuse such a request.
use std::collections::BTreeMap;
use std::sync::OnceLock;

use serde::Deserialize;
use serde_json::Value;

use crate::{contract, InvokeError};

/// The reasons that say a request breaks what the contract asks of it.
const NAMED: &[&str] = &["wrong_type", "missing_field", "out_of_range", "not_an_option", "too_many_items", "refused_by_algorithm"];

/// How one package's refusals lead to its preconditions.
#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields, default)]
struct Row {
    /// The precondition that speaks for each field of the request.
    fields: BTreeMap<String, String>,
    /// The preconditions each thrown text may break; `${}` stands for what the script fills in.
    throws: BTreeMap<String, Vec<String>>,
}

fn rows() -> &'static BTreeMap<String, Row> {
    static ROWS: OnceLock<BTreeMap<String, Row>> = OnceLock::new();
    ROWS.get_or_init(|| serde_json::from_str(include_str!("refusals.json")).expect("refusals.json is what npm run contract wrote"))
}

/// Whether `message` is what the thrown `literal` becomes: its fixed parts, in order.
fn matches(literal: &str, message: &str) -> bool {
    let mut parts = literal.split("${}");
    let Some(mut rest) = message.strip_prefix(parts.next().unwrap_or("")) else { return false };
    let mut parts = parts.peekable();
    if parts.peek().is_none() {
        return rest.is_empty();
    }
    while let Some(p) = parts.next() {
        if parts.peek().is_none() {
            return rest.ends_with(p);
        }
        let Some(at) = rest.find(p) else { return false };
        rest = &rest[at + p.len()..];
    }
    false
}

/// The ids a refusal breaks, out of the contract's `declared` ones; empty when it is not known.
fn broken<'a>(row: Option<&'a Row>, declared: &'a [(String, String)], e: &InvokeError) -> Vec<&'a str> {
    if !NAMED.contains(&e.reason.as_str()) {
        return vec![];
    }
    if e.reason == "refused_by_algorithm" {
        if let Some(r) = row {
            let found = r.throws.get(&e.message).or_else(|| r.throws.iter().find(|(l, _)| matches(l, &e.message)).map(|(_, ids)| ids));
            if let Some(ids) = found {
                return ids.iter().map(String::as_str).collect();
            }
        }
    }
    if let [(only, _)] = declared {
        return vec![only];
    }
    let top = e.field.as_deref().unwrap_or("").split(['.', '[']).next().unwrap_or("");
    row.and_then(|r| r.fields.get(top)).map(String::as_str).into_iter().collect()
}

fn named(row: Option<&Row>, declared: &[(String, String)], mut e: InvokeError) -> InvokeError {
    let ids = broken(row, declared, &e);
    let says: Vec<&str> = ids.iter().filter_map(|id| declared.iter().find(|(d, _)| d == id)).map(|(_, s)| s.as_str()).collect();
    if !ids.is_empty() && says.len() == ids.len() {
        e.message = format!("{} [precondition {}: {}]", e.message, ids.join(" or "), says.join(" | "));
    }
    e
}

/// The refusal of the package `name`, with the precondition it breaks named in its message.
pub(crate) fn name_precondition(name: &str, e: InvokeError) -> InvokeError {
    let Some(text) = contract::text(name) else { return e };
    let c: Value = serde_json::from_str(text).expect("a compiled contract is JSON (scripts/contract.mjs wrote it)");
    let said = |p: &Value, k: &str| p[k].as_str().unwrap_or_default().to_owned();
    let declared: Vec<(String, String)> =
        c["declarations"]["contract"]["preconditions"].as_array().into_iter().flatten().map(|p| (said(p, "id"), said(p, "statement"))).collect();
    named(rows().get(name), &declared, e)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Registry;
    use serde_json::json;

    fn refused(reason: &str, field: Option<&str>, message: &str) -> InvokeError {
        InvokeError { code: "invalid_input".into(), reason: reason.into(), field: field.map(str::to_owned), message: message.into() }
    }

    fn two() -> Vec<(String, String)> {
        vec![("a".into(), "A holds.".into()), ("b".into(), "B holds.".into())]
    }

    #[test]
    fn a_negative_cost_names_the_precondition_dijkstra_rests_on() {
        let r = Registry::builtin();
        let ask = |v: Value| r.invoke("algoglyph.dijkstra", &v.to_string()).unwrap_err();
        let edges = |cost: f64| json!([{ "from": "A", "to": "B", "cost": cost }]);
        let e = ask(json!({ "edges": edges(-1.0), "start": "A", "target": "B" }));
        assert_eq!((e.code.as_str(), e.reason.as_str(), e.field.as_deref()), ("invalid_input", "refused_by_algorithm", None));
        assert!(e.message.starts_with("an edge cost lies in 0 to 1,000,000,000"), "{}", e.message);
        assert!(e.message.contains("[precondition non-negative-costs: Every cost lies in 0 to"), "{}", e.message);
        let e = ask(json!({ "edges": edges(1.0), "start": "A", "target": "Z" }));
        assert!(e.message.starts_with("the graph has no vertex 'Z' [precondition endpoints-are-vertices: "), "{}", e.message);
        // refused by the schema, before the script sees it
        let e = ask(json!({ "edges": 3, "start": "A", "target": "B" }));
        assert_eq!((e.reason.as_str(), e.field.as_deref()), ("wrong_type", Some("edges")));
        assert!(e.message.contains("[precondition weighted-digraph: "), "{}", e.message);
        // no precondition speaks of a field nobody reads
        let e = ask(json!({ "edges": edges(1.0), "start": "A", "target": "B", "extra": 1 }));
        assert_eq!((e.reason.as_str(), e.message.contains("precondition")), ("unknown_field", false));
    }

    /// Every request a package's `cases.json` says must be refused is refused by the package itself,
    /// never answered and never by a crash, and the message names the precondition of the case.
    #[test]
    fn every_refused_request_of_the_cases_is_refused_with_its_precondition() {
        let r = Registry::builtin();
        let (mut seen, mut wrong) = (0, vec![]);
        for (name, _) in crate::script::packages() {
            let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../algorithms").join(name);
            let Ok(text) = std::fs::read_to_string(dir.join("cases.json")) else { continue };
            let cases: Value = serde_json::from_str(&text).unwrap();
            let contract: Value = serde_json::from_str(contract::text(name).expect("a package with cases has a contract")).unwrap();
            let ids: Vec<&str> =
                contract["declarations"]["contract"]["preconditions"].as_array().unwrap().iter().map(|p| p["id"].as_str().unwrap()).collect();
            // a package on its way (config/unnamed-preconditions.txt) has no row until npm run contract
            let waits = ids.len() > 1 && !rows().contains_key(*name);
            for c in cases["refused"].as_array().into_iter().flatten() {
                seen += 1;
                let Err(e) = r.invoke(&format!("algoglyph.{name}"), &c["input"].to_string()) else {
                    wrong.push(format!("{name} {}: answered", c["id"]));
                    continue;
                };
                let by = c["validator"].as_str().unwrap();
                let named = e.message.split_once("[precondition ").and_then(|(_, m)| m.split_once(": ")).is_some_and(|(ids, _)| ids.split(" or ").any(|id| id == by));
                if !NAMED.contains(&e.reason.as_str()) || !(named || waits) {
                    wrong.push(format!("{name} {}: {}: {}", c["id"], e.reason, e.message));
                }
            }
        }
        assert!(seen > 50, "only {seen} refused requests were answered");
        assert!(wrong.is_empty(), "{wrong:#?}");
    }

    #[test]
    fn a_thrown_text_is_found_by_its_fixed_parts() {
        for (literal, message, is) in [
            ("no edge", "no edge", true),
            ("no edge", "no edges", false),
            ("no vertex '${}'", "no vertex 'X'", true),
            ("no vertex '${}'", "a vertex 'X'", false),
            ("[${}, ${}] is empty: give more", "[5, 2] is empty: give more", true),
            ("[${}, ${}] is empty: give more", "[5; 2] is empty: give more", false),
            ("[${}, ${}] is empty: give more", "[5, 2] is empty", false),
        ] {
            assert_eq!(matches(literal, message), is, "{literal} / {message}");
        }
    }

    #[test]
    fn what_is_not_known_is_not_guessed() {
        let row: Row = serde_json::from_value(json!({
            "fields": { "x": "b" },
            "throws": { "both": ["a", "b"], "neither": [], "a gone one": ["c"], "x is ${}": ["a"] }
        }))
        .unwrap();
        let say = |row: Option<&Row>, declared: &[(String, String)], e: InvokeError| named(row, declared, e).message;
        let thrown = |m: &str| refused("refused_by_algorithm", None, m);
        assert_eq!(say(Some(&row), &two(), thrown("both")), "both [precondition a or b: A holds. | B holds.]");
        assert_eq!(say(Some(&row), &two(), thrown("x is 3")), "x is 3 [precondition a: A holds.]");
        assert_eq!(say(Some(&row), &two(), refused("wrong_type", Some("x[2].y"), "m")), "m [precondition b: B holds.]");
        for e in [
            thrown("neither"),
            thrown("a gone one"),
            thrown("new"),
            refused("out_of_range", Some("z"), "m"),
            refused("unknown_field", Some("x"), "m"),
            refused("script_error", None, "m"),
        ] {
            let m = e.message.clone();
            assert_eq!(say(Some(&row), &two(), e), m);
        }
        assert_eq!(say(None, &two(), refused("wrong_type", Some("x"), "m")), "m");
        // one precondition speaks for every field and throw, but not for a throw its row clears
        assert_eq!(say(None, &two()[..1], thrown("any")), "any [precondition a: A holds.]");
        assert_eq!(say(Some(&row), &two()[..1], thrown("neither")), "neither");
        // a package without a contract is answered as before
        assert_eq!(name_precondition("no-such-package", thrown("m")).message, "m");
    }
}
