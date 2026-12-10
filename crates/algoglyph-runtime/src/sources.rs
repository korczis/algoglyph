//! `algoglyph.sources.list` and `algoglyph.sources.get`: the works the catalogue cites and one
//! work's chapters, each algorithm with its catalogue entry and whether that entry is live
//! (ADR 0028). Read-only. The data is `data/sources.json`, derived from the catalogue by
//! `npm run catalogue -- sources --write` (held current by `--check`) and served to the site as
//! `api/sources.json`; this file only describes it to the registry and answers from it.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::{schema_of, Capability, Descriptor, Example, InvokeError, MAX_REQUEST_BYTES};

const DATA: &str = include_str!("../data/sources.json");
pub const LIST_ID: &str = "algoglyph.sources.list";
pub const GET_ID: &str = "algoglyph.sources.get";
const CONTRACT_VERSION: u32 = 1;

#[derive(Deserialize, Serialize, schemars::JsonSchema, Clone)]
#[schemars(rename = "SourceAlgorithm")]
struct Algorithm {
    /// The section number the work gives it.
    section: String,
    /// The name the work gives it.
    name: String,
    /// The catalogue entry that holds it (`#/p/<entry>`).
    entry: String,
    title: String,
    status: String,
}

#[derive(Deserialize, Serialize, schemars::JsonSchema, Clone)]
#[schemars(rename = "SourceChapter")]
struct Chapter {
    n: u32,
    title: String,
    /// Distinct entries of the chapter.
    total: u32,
    live: u32,
    planned: u32,
    algorithms: Vec<Algorithm>,
}

#[derive(Deserialize, Serialize, schemars::JsonSchema, Clone)]
#[schemars(rename = "Source")]
struct Source {
    id: String,
    title: String,
    author: Option<String>,
    publisher: Option<String>,
    year: Option<u32>,
    kind: String,
    url: Option<String>,
    /// Whether the work's algorithms are inventoried by chapter and section.
    inventoried: bool,
    /// Entries that cite the work, and how many of them are live or planned.
    cited: u32,
    live: u32,
    planned: u32,
    chapters: Vec<Chapter>,
}

#[derive(Deserialize)]
struct Data {
    sources: Vec<Source>,
}

fn data() -> Vec<Source> {
    serde_json::from_str::<Data>(DATA).expect("data/sources.json is the derived Sources data").sources
}

/// The work as listed: its counts and its chapters' counts, without the algorithms.
#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "SourcesListResult")]
struct ListResult {
    sources: Vec<Value>,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
#[schemars(rename = "SourcesListRequest")]
struct ListRequest {
    /// Only works of this kind: `book`, `paper` or `software`.
    kind: Option<String>,
}

#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
#[schemars(rename = "SourceGetRequest")]
struct GetRequest {
    /// A source id of the catalogue, as `algoglyph.sources.list` gives it.
    source: String,
    /// Only this chapter number, when the work is inventoried.
    chapter: Option<u32>,
    /// Only algorithms whose entry is `live` or `planned`.
    status: Option<String>,
}

fn refuse(code: &str, reason: &str, field: Option<&str>, message: String) -> InvokeError {
    InvokeError { code: code.into(), reason: reason.into(), field: field.map(str::to_owned), message }
}

fn parse<T: for<'de> Deserialize<'de>>(input: &str) -> Result<T, InvokeError> {
    if input.len() > MAX_REQUEST_BYTES {
        return Err(refuse("invalid_input", "request_too_large", None, format!("a request is at most {MAX_REQUEST_BYTES} bytes")));
    }
    serde_json::from_str(input).map_err(|e| refuse("invalid_input", "malformed_request", None, e.to_string()))
}

pub struct List;
pub struct Get;

fn errors(extra: &[(&str, &str)]) -> Value {
    let mut v = vec![json!({ "code": "invalid_input", "reason": "malformed_request" }), json!({ "code": "invalid_input", "reason": "request_too_large" })];
    v.extend(extra.iter().map(|(c, r)| json!({ "code": c, "reason": r })));
    Value::Array(v)
}

impl Capability for List {
    fn descriptor(&self) -> Descriptor {
        Descriptor {
            id: LIST_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: "The works the catalogue cites".into(),
            summary: "List the cited works with how many catalogue entries cite each, how many of them are live, and, for a \
                      work inventoried by chapter, its chapters with their live and planned counts."
                .into(),
            catalogue: vec![],
            input_schema: schema_of::<ListRequest>(),
            output_schema: schema_of::<ListResult>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({ "max_request_bytes": MAX_REQUEST_BYTES }),
            rules: json!({ "data": "derived from catalogue/sources.yaml, catalogue/sources/<id>.yaml and the entries' status (ADR 0028)" }),
            errors: errors(&[("invalid_input", "unknown_kind")]),
            examples: vec![
                Example { name: "books".into(), input: json!({ "kind": "book" }) },
                Example { name: "all".into(), input: json!({}) },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let req: ListRequest = parse(input)?;
        if let Some(k) = &req.kind {
            if !["book", "paper", "software"].contains(&k.as_str()) {
                return Err(refuse("invalid_input", "unknown_kind", Some("kind"), "kind is book, paper or software".into()));
            }
        }
        let sources = data()
            .into_iter()
            .filter(|s| req.kind.as_ref().is_none_or(|k| &s.kind == k))
            .map(|mut s| {
                let chapters: Vec<Value> = s.chapters.drain(..).map(|c| json!({ "n": c.n, "title": c.title, "total": c.total, "live": c.live, "planned": c.planned })).collect();
                let mut v = serde_json::to_value(&s).expect("serialises");
                v["chapters"] = Value::Array(chapters);
                v
            })
            .collect();
        Ok(serde_json::to_value(ListResult { sources }).expect("serialises"))
    }
}

impl Capability for Get {
    fn descriptor(&self) -> Descriptor {
        Descriptor {
            id: GET_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: "One cited work, chapter by chapter".into(),
            summary: "One cited work: its chapters and sections, each algorithm with the catalogue entry that holds it and \
                      whether that entry is live, optionally one chapter or one lifecycle."
                .into(),
            catalogue: vec![],
            input_schema: schema_of::<GetRequest>(),
            output_schema: schema_of::<Source>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({ "max_request_bytes": MAX_REQUEST_BYTES }),
            rules: json!({ "data": "derived from catalogue/sources.yaml, catalogue/sources/<id>.yaml and the entries' status (ADR 0028)" }),
            errors: errors(&[("invalid_input", "unknown_source"), ("invalid_input", "unknown_chapter"), ("invalid_input", "unknown_status")]),
            examples: vec![
                Example { name: "murphy-chapter".into(), input: json!({ "source": "murphy-mlapp", "chapter": 11 }) },
                Example { name: "murphy-live".into(), input: json!({ "source": "murphy-mlapp", "status": "live" }) },
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let req: GetRequest = parse(input)?;
        if let Some(st) = &req.status {
            if st != "live" && st != "planned" {
                return Err(refuse("invalid_input", "unknown_status", Some("status"), "status is live or planned".into()));
            }
        }
        let mut s = data()
            .into_iter()
            .find(|s| s.id == req.source)
            .ok_or_else(|| refuse("invalid_input", "unknown_source", Some("source"), format!("{} is not a cited work; algoglyph.sources.list names them", req.source)))?;
        if let Some(n) = req.chapter {
            if !s.chapters.iter().any(|c| c.n == n) {
                return Err(refuse("invalid_input", "unknown_chapter", Some("chapter"), format!("{} has no chapter {n}", s.id)));
            }
            s.chapters.retain(|c| c.n == n);
        }
        if let Some(st) = &req.status {
            for c in &mut s.chapters {
                c.algorithms.retain(|a| &a.status == st);
            }
        }
        Ok(serde_json::to_value(s).expect("serialises"))
    }
}

pub fn register(r: &mut crate::Registry) {
    r.register(Box::new(List));
    r.register(Box::new(Get));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_example_runs_and_the_data_is_the_derived_one() {
        for c in [&List as &dyn Capability, &Get] {
            for ex in c.descriptor().examples {
                c.invoke(&ex.input.to_string()).unwrap_or_else(|e| panic!("{}: {e}", ex.name));
            }
        }
        let all = List.invoke("{}").unwrap();
        let murphy = all["sources"].as_array().unwrap().iter().find(|s| s["id"] == "murphy-mlapp").expect("Murphy is listed");
        assert_eq!(murphy["chapters"].as_array().unwrap().len(), 28);
        assert!(murphy["chapters"][0].get("algorithms").is_none());
        let papers = List.invoke(r#"{"kind":"paper"}"#).unwrap();
        assert!(papers["sources"].as_array().unwrap().iter().all(|s| s["kind"] == "paper"));
        assert!(!papers["sources"].as_array().unwrap().iter().any(|s| s["id"] == "murphy-mlapp"));
        assert_eq!(List.invoke(r#"{"kind":"x"}"#).unwrap_err().reason, "unknown_kind");
    }

    #[test]
    fn a_chapter_and_a_lifecycle_narrow_the_answer_and_a_bad_request_is_refused() {
        let ch = Get.invoke(r#"{"source":"murphy-mlapp","chapter":11}"#).unwrap();
        assert_eq!(ch["chapters"].as_array().unwrap().len(), 1);
        assert_eq!(ch["chapters"][0]["n"], 11);
        let planned = Get.invoke(r#"{"source":"murphy-mlapp","status":"planned"}"#).unwrap();
        for c in planned["chapters"].as_array().unwrap() {
            assert!(c["algorithms"].as_array().unwrap().iter().all(|a| a["status"] == "planned"));
        }
        let reason = |i: &str| Get.invoke(i).unwrap_err().reason;
        assert_eq!(reason(r#"{"source":"nope"}"#), "unknown_source");
        assert_eq!(reason(r#"{"source":"murphy-mlapp","chapter":99}"#), "unknown_chapter");
        assert_eq!(reason(r#"{"source":"murphy-mlapp","status":"x"}"#), "unknown_status");
        assert_eq!(reason(r#"{"nope":1}"#), "malformed_request");
        assert_eq!(List.invoke(r#"{"a":1}"#).unwrap_err().reason, "malformed_request");
        assert_eq!(reason(&" ".repeat(MAX_REQUEST_BYTES + 1)), "request_too_large");
    }
}
