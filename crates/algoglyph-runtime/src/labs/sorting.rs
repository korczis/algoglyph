//! `algoglyph.lab.sorting`: every sort of the Sorting lab on the same keys, each one's operations
//! counted. The kernels are `algoglyph_kernels::sorting`, the ones the site's sorting plates play;
//! a run here only counts, it records no trace.
use algoglyph_kernels::sorting::prelude::{Item, Options, Outcome};
use algoglyph_kernels::sorting::{find, run_entry};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::{answer, errors, lab, origin, refuse, LabResult, Member, Run, Status, CONTRACT_VERSION};
use crate::{schema_of, Capability, Descriptor, Example, InvokeError, MAX_REQUEST_BYTES};

pub const CAPABILITY_ID: &str = "algoglyph.lab.sorting";
const LAB: &str = "sorting";
/// The largest input: the array engine's own maximum on the lab's page.
pub const MAX_KEYS: usize = 512;
/// The largest magnitude of a key.
pub const MAX_KEY: i32 = 1_000_000;
/// The steps one run may take before it is ended as truncated.
pub const MAX_STEPS: u32 = 4_000_000;
/// As the page's lab adds it up: a swap is two array writes.
const WORK: &str = "key comparisons + array writes + 2 per swap + auxiliary writes";

const REASONS: &[(&str, &str)] = &[
    ("invalid_input", "malformed_request"),
    ("invalid_input", "empty_keys"),
    ("invalid_input", "key_out_of_range"),
    ("invalid_input", "empty_entries"),
    ("invalid_input", "unknown_entry"),
    ("invalid_input", "duplicate_entry"),
    ("limit_exceeded", "request_too_large"),
    ("limit_exceeded", "too_many_keys"),
    ("unsupported_version", "unsupported_version"),
];

const RULES: &[(&str, &str)] = &[
    ("fairness", "every run gets its own copy of the same keys in the same order"),
    ("finished", "a run is finished only when its output is the keys in ascending order, compared with a sort made apart from it"),
    ("randomness", "a randomised sort draws from a seed derived from the keys, the one the site's plates use, so the same keys give the same counts"),
    ("kernels", "each entry runs the compiled kernel that stands for it; counts_as_plate is false, with the reason in differs, where the entry's plate counts otherwise"),
    ("work", WORK),
];

/// The keys every sort of the lab is given.
#[derive(Deserialize, schemars::JsonSchema)]
#[serde(deny_unknown_fields)]
#[schemars(rename = "SortingLabRequest")]
struct Request {
    /// The contract version the caller was written for; the current one when absent.
    contract_version: Option<u32>,
    /// The keys to sort, 1 to 512 integers between -1000000 and 1000000.
    #[schemars(length(min = 1, max = 512), inner(range(min = -1_000_000, max = 1_000_000)))]
    keys: Vec<i32>,
    /// Only these entries of the lab, by catalogue id; every entry when absent.
    #[schemars(length(min = 1))]
    entries: Option<Vec<String>>,
}

#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "SortingInput")]
struct Input {
    keys: u64,
    /// Pairs of keys out of order: the disorder an adaptive sort feels.
    inversions: u64,
    /// The keys in ascending order: the output of every finished run.
    sorted: Vec<i32>,
}

/// What one sort did, as its kernel counted it.
#[derive(Serialize, schemars::JsonSchema)]
#[schemars(rename = "SortingMeasures")]
struct Measures {
    comparisons: u64,
    swaps: u64,
    /// Array writes outside swaps.
    writes: u64,
    /// Keys stored into auxiliary structures.
    aux_writes: u64,
    /// The most keys auxiliary structures held at once.
    aux_peak: u64,
    /// Parallel rounds, network layers or passes; 0 for a sequential sort.
    rounds: u64,
}

/// The seed of an input, as the site's adapter derives it (src/kernels/sorting-wasm/_adapter.ts
/// seedOf), so a randomised kernel makes the plate's own run.
fn seed_of(keys: &[i32]) -> u32 {
    keys.iter().fold(0x9E37_79B9, |h: u32, k| (h ^ *k as u32).wrapping_mul(0x85EB_CA6B) ^ (h >> 15))
}

fn inversions(keys: &[i32]) -> u64 {
    keys.iter().enumerate().map(|(i, k)| keys[i + 1..].iter().filter(|x| *x < k).count() as u64).sum()
}

fn run(m: &Member, keys: &[i32], sorted: &[i32]) -> Run<Measures> {
    let kernel = find(&m.kernel).unwrap_or_else(|| panic!("{}: no sorting kernel '{}'", m.entry, m.kernel));
    let mut opt = Options { seed: seed_of(keys).into(), max_steps: MAX_STEPS, trace: false, ..Options::default() };
    for (name, value) in &m.options {
        assert!(opt.set_tunable(name, *value), "{}: no option '{name}'", m.entry);
    }
    let items = keys.iter().enumerate().map(|(i, k)| Item::new(*k, i as u32)).collect();
    let r = run_entry(kernel, items, &opt);
    let status = match r.outcome {
        _ if r.truncated => Status::Truncated,
        Outcome::Sorted if r.output.iter().map(|x| x.key).eq(sorted.iter().copied()) => Status::Finished,
        Outcome::Sorted => Status::Unsorted,
        _ => Status::Unsupported,
    };
    let c = r.counts;
    let measures = Measures {
        comparisons: c.cmp,
        swaps: c.swap,
        writes: c.write,
        aux_writes: c.aux_writes,
        aux_peak: c.aux,
        rounds: c.rounds,
    };
    let work = c.cmp + c.write + 2 * c.swap + c.aux_writes;
    Run { note: r.outcome.note().map(str::to_owned), ..Run::of(m, status, work, measures) }
}

/// The members a request names, in the lab's order.
fn chosen(entries: Option<Vec<String>>) -> Result<Vec<&'static Member>, InvokeError> {
    let members = &lab(LAB).members;
    let Some(ids) = entries else { return Ok(members.iter().collect()) };
    if ids.is_empty() {
        return Err(refuse("invalid_input", "empty_entries", "entries", "name at least one entry, or leave the field out".into()));
    }
    for (i, id) in ids.iter().enumerate() {
        let field = format!("entries[{i}]");
        if !members.iter().any(|m| m.entry == *id) {
            return Err(refuse("invalid_input", "unknown_entry", &field, format!("'{id}' is not an entry of the sorting lab")));
        }
        if ids[..i].contains(id) {
            return Err(refuse("invalid_input", "duplicate_entry", &field, format!("'{id}' is named twice")));
        }
    }
    Ok(members.iter().filter(|m| ids.contains(&m.entry)).collect())
}

fn parse(input: &str) -> Result<Request, InvokeError> {
    if input.len() > MAX_REQUEST_BYTES {
        return Err(refuse("limit_exceeded", "request_too_large", "", format!("a request is at most {MAX_REQUEST_BYTES} bytes")));
    }
    let req: Request =
        serde_json::from_str(input).map_err(|e| refuse("invalid_input", "malformed_request", "", e.to_string()))?;
    if req.contract_version.is_some_and(|v| v != CONTRACT_VERSION) {
        return Err(refuse("unsupported_version", "unsupported_version", "contract_version", format!("this lab answers contract version {CONTRACT_VERSION}")));
    }
    if req.keys.is_empty() {
        return Err(refuse("invalid_input", "empty_keys", "keys", "a lab sorts at least one key".into()));
    }
    if req.keys.len() > MAX_KEYS {
        return Err(refuse("limit_exceeded", "too_many_keys", "keys", format!("{} keys; at most {MAX_KEYS} are sorted", req.keys.len())));
    }
    if let Some(i) = req.keys.iter().position(|k| k.unsigned_abs() > MAX_KEY.unsigned_abs()) {
        return Err(refuse("invalid_input", "key_out_of_range", &format!("keys[{i}]"), format!("a key lies between -{MAX_KEY} and {MAX_KEY}")));
    }
    Ok(req)
}

pub struct Sorting;

impl Capability for Sorting {
    fn descriptor(&self) -> Descriptor {
        let keys = [22, 7, 41, 7, 63, 18, 35, 2, 50, 29, 11, 47, 5, 38, 26, 14];
        let quicksorts = ["quicksort", "dual-pivot-quicksort", "multi-pivot-quicksort", "quicksort-median-of-three"];
        let example = |name: &str, input: Value| Example { name: name.into(), input };
        Descriptor {
            id: CAPABILITY_ID.into(),
            contract_version: CONTRACT_VERSION,
            title: lab(LAB).title.clone(),
            summary: "Run every sort of the site's Sorting lab, or the ones named, on the same integer keys; \
                      return each one's comparisons, swaps, writes and auxiliary space, and their ranking by work."
                .into(),
            catalogue: vec![],
            input_schema: schema_of::<Request>(),
            output_schema: schema_of::<LabResult<Input, Measures>>(),
            error_schema: schema_of::<InvokeError>(),
            limits: json!({
                "max_keys": MAX_KEYS,
                "max_key": MAX_KEY,
                "max_steps_per_run": MAX_STEPS,
                "max_request_bytes": MAX_REQUEST_BYTES,
                "entries": lab(LAB).members.iter().map(|m| &m.entry).collect::<Vec<_>>(),
            }),
            rules: RULES.iter().map(|(k, v)| (k.to_string(), json!(v))).collect(),
            errors: errors(REASONS),
            examples: vec![
                example("four-quicksorts", json!({ "keys": keys, "entries": quicksorts })),
                example("whole-lab", json!({ "keys": keys })),
            ],
        }
    }

    fn invoke(&self, input: &str) -> Result<Value, InvokeError> {
        let req = parse(input)?;
        let members = chosen(req.entries)?;
        let mut sorted = req.keys.clone();
        sorted.sort_unstable();
        let runs = members.into_iter().map(|m| run(m, &req.keys, &sorted)).collect();
        let shared = Input { keys: req.keys.len() as u64, inversions: inversions(&req.keys), sorted };
        Ok(answer(lab(LAB), WORK, shared, runs))
    }

    fn origin(&self) -> Value {
        origin(LAB)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(v: Value) -> Result<Value, InvokeError> {
        Sorting.invoke(&v.to_string())
    }

    fn work(out: &Value, entry: &str) -> u64 {
        out["runs"].as_array().unwrap().iter().find(|r| r["entry"] == entry).unwrap()["work"].as_u64().unwrap()
    }

    #[test]
    fn every_entry_of_the_lab_sorts_every_shape_of_input_within_its_steps() {
        let n = MAX_KEYS as i32;
        let shapes: [Vec<i32>; 6] = [
            (0..n).collect(),
            (0..n).rev().collect(),
            vec![7; MAX_KEYS],
            (0..n).map(|i| (i * 7919) % 509).collect(),
            vec![3],
            (0..n).map(|i| (i * 7919) % 509 + 1).collect(),
        ];
        for keys in shapes {
            let out = ask(json!({ "keys": keys })).unwrap();
            let runs = out["runs"].as_array().unwrap();
            assert_eq!(runs.len(), lab(LAB).members.len());
            for r in runs {
                assert_eq!(r["status"], "finished", "{} on {} keys from {}: {}", r["entry"], keys.len(), keys[0], r["note"]);
            }
            assert_eq!(out["ranking"].as_array().unwrap().len(), runs.len());
        }
    }

    #[test]
    fn extreme_keys_finish_or_are_said_to_be_unsupported() {
        let keys: Vec<i32> = (0..MAX_KEYS as i32).map(|i| if i % 2 == 0 { MAX_KEY - i } else { i - MAX_KEY }).collect();
        let out = ask(json!({ "keys": keys })).unwrap();
        for r in out["runs"].as_array().unwrap() {
            match r["status"].as_str().unwrap() {
                "finished" => assert!(r["note"].is_null(), "{r}"),
                "unsupported" => assert!(r["note"].is_string(), "{r}"),
                other => panic!("{}: {other}", r["entry"]),
            }
            assert_eq!(out["ranking"].as_array().unwrap().contains(&r["entry"]), r["status"] == "finished");
        }
    }

    #[test]
    fn the_counts_are_the_kernels_and_the_ranking_is_by_work() {
        let out = ask(json!({ "keys": [3, 1, 2], "entries": ["selection-sort", "insertion-sort"] })).unwrap();
        assert_eq!(out["input"], json!({ "keys": 3, "inversions": 2, "sorted": [1, 2, 3] }));
        // the lab's order, whatever the request's
        assert_eq!(out["runs"][0]["entry"], "insertion-sort");
        assert_eq!(out["runs"][1]["measures"]["comparisons"], 3);
        let (i, s) = (work(&out, "insertion-sort"), work(&out, "selection-sort"));
        let first = if i <= s { "insertion-sort" } else { "selection-sort" };
        assert_eq!(out["ranking"][0], first);
        let other = ask(json!({ "keys": [1, 2, 3], "entries": ["insertion-sort"] })).unwrap();
        assert!(work(&other, "insertion-sort") < i, "sorted keys cost insertion sort less");
        assert_eq!(out["runs"][0]["counts_as_plate"], true);
        let q = ask(json!({ "keys": [3, 1, 2], "entries": ["quicksort"] })).unwrap();
        assert_eq!(q["runs"][0]["counts_as_plate"], false);
        assert!(q["runs"][0]["differs"].as_str().unwrap().contains("Hoare"));
    }

    #[test]
    fn an_output_that_is_not_the_sorted_keys_is_never_called_finished() {
        let m = &lab(LAB).members[0];
        assert_eq!(run(m, &[2, 1], &[1, 2]).status, Status::Finished);
        assert_eq!(run(m, &[2, 1], &[1, 3]).status, Status::Unsorted);
    }

    #[test]
    fn a_bad_request_is_refused_by_reason_and_field() {
        let cases = [
            (json!({}), "malformed_request", None),
            (json!({ "keys": [1], "n": 2 }), "malformed_request", None),
            (json!({ "keys": [] }), "empty_keys", Some("keys")),
            (json!({ "keys": vec![1; MAX_KEYS + 1] }), "too_many_keys", Some("keys")),
            (json!({ "keys": [1, MAX_KEY + 1] }), "key_out_of_range", Some("keys[1]")),
            (json!({ "keys": [i32::MIN] }), "key_out_of_range", Some("keys[0]")),
            (json!({ "keys": [1], "entries": [] }), "empty_entries", Some("entries")),
            (json!({ "keys": [1], "entries": ["heapsort", "nope"] }), "unknown_entry", Some("entries[1]")),
            (json!({ "keys": [1], "entries": ["heapsort", "heapsort"] }), "duplicate_entry", Some("entries[1]")),
            (json!({ "keys": [1], "contract_version": 2 }), "unsupported_version", Some("contract_version")),
        ];
        let mut seen = vec!["request_too_large"];
        for (req, reason, field) in cases {
            let e = ask(req.clone()).unwrap_err();
            assert_eq!((e.reason.as_str(), e.field.as_deref()), (reason, field), "{req}");
            assert!(REASONS.contains(&(e.code.as_str(), reason)), "{} {reason} is not declared", e.code);
            seen.push(reason);
        }
        let e = Sorting.invoke(&" ".repeat(MAX_REQUEST_BYTES + 1)).unwrap_err();
        assert_eq!((e.code.as_str(), e.reason.as_str()), ("limit_exceeded", "request_too_large"));
        assert!(REASONS.iter().all(|(_, r)| seen.contains(r)), "every declared reason is met here");
    }

    #[test]
    fn the_schema_states_the_limits_the_lab_enforces() {
        let d = Sorting.descriptor();
        let keys = &d.input_schema["properties"]["keys"];
        assert_eq!((keys["minItems"].as_u64(), keys["maxItems"].as_u64()), (Some(1), Some(MAX_KEYS as u64)));
        assert_eq!((keys["items"]["minimum"].as_i64(), keys["items"]["maximum"].as_i64()), (Some(-i64::from(MAX_KEY)), Some(MAX_KEY.into())));
    }
}
