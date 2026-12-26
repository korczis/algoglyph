//! The measurement on scripts whose coverage is known by reading them, and each refusal.
use std::collections::BTreeSet;

use algoglyph_rhai_coverage::{lies, measure, search};
use serde_json::{json, Value};

const SIGN: &str = r#"//! # Sign
//!
//! The sign of an integer.

fn example() { #{ x: 3 } }

fn run(input) {
    if input.x > 1000 {
        throw "x is at most 1000";
    }
    let sign = if input.x > 0 {
        "plus"
    } else {
        "minus or zero"
    };
    #{ sign: sign }
}

fn check(input, output) {
    if (input.x > 0) != (output.sign == "plus") {
        return false;
    }
    true
}
"#;

fn missed(source: &str, cases: Option<Value>, tests: Option<Value>) -> BTreeSet<usize> {
    measure(source, cases.as_ref(), tests.as_ref()).unwrap().missed
}

#[test]
fn a_line_counts_when_a_request_reached_it_and_not_before() {
    // the throw (9) and the other branch (14); a lie about the example already reaches 22
    assert_eq!(missed(SIGN, None, None), BTreeSet::from([9, 14]));
    let cases = json!({ "cases": [{ "id": "minus", "input": { "x": -1 } }], "refused": [] });
    assert_eq!(missed(SIGN, Some(cases.clone()), None), BTreeSet::from([9]));
    let tests = json!({ "requests": [{ "id": "big", "input": { "x": 1001 }, "refused": "x is at most 1000" }] });
    assert_eq!(missed(SIGN, Some(cases), Some(tests)), BTreeSet::new());
}

#[test]
fn a_test_request_is_judged_not_only_run() {
    let run = |t: Value| measure(SIGN, None, Some(&t)).unwrap_err();
    let wrong_words = run(json!({ "requests": [{ "id": "big", "input": { "x": 1001 }, "refused": "too big" }] }));
    assert!(wrong_words.contains("too big"), "{wrong_words}");
    let not_refused = run(json!({ "requests": [{ "id": "small", "input": { "x": 1 }, "refused": "x is at most 1000" }] }));
    assert!(not_refused.contains("small"), "{not_refused}");
    let unexpected = run(json!({ "requests": [{ "id": "big", "input": { "x": 1001 } }] }));
    assert!(unexpected.contains("x is at most 1000"), "{unexpected}");
    let truth = run(json!({ "lies": [{ "id": "no lie", "input": { "x": 1 }, "output": { "sign": "plus" } }] }));
    assert!(truth.contains("accepts the lie"), "{truth}");
    let broken = SIGN.replace("> 0) !=", "> 0) ==");
    assert!(measure(&broken, None, None).unwrap_err().contains("check() does not hold"));
}

#[test]
fn a_run_past_the_limit_is_named_not_counted() {
    let slow = "fn example() { #{ n: 1 } }\nfn run(input) {\n    let i = 0;\n    while i < input.n { i += 1; }\n    #{ i: i }\n}\n";
    let cases = json!({ "cases": [{ "id": "long", "input": { "n": 1_000_000_000 } }] });
    let c = measure(slow, Some(&cases), None).unwrap();
    assert_eq!((c.requests, c.too_long), (1, vec!["long".to_string()]));
}

#[test]
fn a_check_that_accepts_every_lie_shows() {
    let c = measure(SIGN, None, None).unwrap();
    assert!(c.lies > 0 && c.accepted == 0, "{c:?}");
    let yes = SIGN.replace("return false;", "return true;");
    let c = measure(&yes, None, None).unwrap();
    assert_eq!(c.accepted, c.lies);
    assert_eq!(c.unjudged, BTreeSet::from(["sign".to_string()]));
    // a field check never reads is named, beside one it judges
    let more = SIGN.replace("#{ sign: sign }", "#{ sign: sign, size: input.x }");
    assert_eq!(measure(&more, None, None).unwrap().unjudged, BTreeSet::from(["size".to_string()]));
}

#[test]
fn every_lie_differs_from_the_truth_and_from_nothing_else() {
    let truth = json!({ "n": 2, "x": 0.5, "ok": true, "none": null, "s": "a", "list": [[1, 2], [3]], "empty": [] });
    let told: Vec<Value> = lies(&truth).collect();
    assert!(told.iter().all(|l| *l != truth));
    for key in ["n", "x", "ok", "none", "s", "list"] {
        assert!(told.iter().any(|l| l[key] != truth[key]), "{key}");
    }
    // one place at a time
    let differing = |l: &Value| truth.as_object().unwrap().iter().filter(|(k, v)| l[k.as_str()] != **v).count();
    assert!(told.iter().all(|l| differing(l) == 1));
}

#[test]
fn the_search_finds_what_is_missed_and_says_what_it_did_not() {
    let found = search(SIGN, None, None).unwrap();
    assert_eq!((&found["missed"], &found["left"]), (&json!([9, 14]), &json!([])));
    let requests = found["requests"].as_array().unwrap();
    assert!(requests.iter().any(|r| r["refused"] == "x is at most 1000"));
    // what it found closes the gap when written down
    let named: Vec<Value> = requests.iter().enumerate().map(|(i, r)| {
        let mut r = r.clone();
        r["id"] = json!(format!("r{i}"));
        r
    }).collect();
    assert_eq!(missed(SIGN, None, Some(json!({ "requests": named }))), BTreeSet::new());
}

#[test]
fn a_lie_may_name_only_what_it_changes() {
    let lie = |set: Value| measure(SIGN, None, Some(&json!({ "lies": [{ "id": "l", "input": { "x": 1 }, "set": set }] })));
    assert!(lie(json!({ "/sign": "minus or zero" })).is_ok());
    assert!(lie(json!({ "/sign": "plus" })).unwrap_err().contains("to what it is"));
    assert!(lie(json!({ "/size": 1 })).unwrap_err().contains("does not have"));
    let neither = measure(SIGN, None, Some(&json!({ "lies": [{ "id": "l", "input": { "x": 1 } }] }))).unwrap_err();
    assert!(neither.contains("neither output nor set"));
    let refused = json!({ "lies": [{ "id": "l", "input": { "x": 1001 }, "set": { "/sign": "" } }] });
    assert!(measure(SIGN, None, Some(&refused)).unwrap_err().contains("run() fails"));
}

#[test]
fn an_unreachable_line_needs_a_reason_and_must_be_missed() {
    let say = |line: &str, why: &str| measure(SIGN, None, Some(&json!({ "unreachable": [{ "line": line, "why": why }] })));
    let why = "the caller never sends more than a thousand";
    let c = say("throw \"x is at most 1000\";", why).unwrap();
    assert_eq!((c.missed, c.unreachable), (BTreeSet::from([14]), vec![(9, why.to_string())]));
    assert!(say("throw \"x is at most 1000\";", "never").unwrap_err().contains("says no reason"));
    assert!(say("true", why).unwrap_err().contains("no missed line reads"));
    assert!(say("let gone = 1;", why).unwrap_err().contains("no missed line reads"));
}

#[test]
fn a_long_list_is_written_as_one_repeated() {
    let source = "fn example() { #{ a: [1] } }\nfn run(input) {\n    if input.a.len() > 5000 {\n        throw \"at most 5000\";\n    }\n    #{ n: input.a.len() }\n}\n";
    let ask = |r: Value| measure(source, None, Some(&json!({ "requests": [r] })));
    let c = ask(json!({ "id": "many", "input": { "a": [1, 2] }, "repeat": { "/a": 5001 }, "refused": "at most 5000" })).unwrap();
    assert_eq!(c.missed, BTreeSet::new());
    for repeat in [json!({ "/b": 9 }), json!({ "/a": "9" })] {
        assert!(ask(json!({ "id": "bad", "input": { "a": [1] }, "repeat": repeat })).unwrap_err().contains("needs a list"));
    }
    assert!(ask(json!({ "id": "bad", "input": { "a": [] }, "repeat": { "/a": 9 } })).unwrap_err().contains("needs a list"));
}
