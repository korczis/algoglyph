//! Every public interface of every capability against its one committed reference: the native
//! outputs in crates/algoglyph-kernels/fixtures/, which algorithms/pathfinding-compare/tests/pathfinding-compare.test.ts and
//! algorithms/one-euro-filter/tests/one-euro-filter.test.ts (and test/capability-host.test.ts for the radio's
//! dsp capabilities) also hold the wasm build to, byte for byte. Here the real binary is run as a client would run
//! it: `invoke`, a Rhai script, the HTTP host over a raw socket and the MCP server over stdio. The
//! transport envelopes differ; the results inside them must not.
use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};

use serde_json::{json, Value};

const BIN: &str = env!("CARGO_BIN_EXE_algoglyph");
const ID: &str = "algoglyph.pathfinding.compare";
const EURO: &str = "algoglyph.filter.one-euro";
const MAZE: &str = "algoglyph.maze.generate";
const EURO_REFERENCE: &str = "crates/algoglyph-kernels/fixtures/one-euro/reference.json";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn fixture(name: &str) -> Value {
    let text = std::fs::read_to_string(root().join("crates/algoglyph-kernels/fixtures/pathfinding").join(name)).unwrap();
    serde_json::from_str(&text).unwrap()
}

fn reference(detail: &str) -> Value {
    let mut r = fixture("reference.json");
    r["detail"] = detail.into();
    r
}

/// The One Euro capability's reference request and the native result every interface must give.
fn euro() -> (Value, Value) {
    let read = |name: &str| -> Value {
        serde_json::from_str(&std::fs::read_to_string(root().join("crates/algoglyph-kernels/fixtures/one-euro").join(name)).unwrap()).unwrap()
    };
    (read("reference.json"), read("reference.result.json")["result"].clone())
}

/// What every interface must answer for the reference request: the native envelope's result.
fn expected(detail: &str) -> Value {
    fixture(&format!("reference.{detail}.json"))["result"].clone()
}

fn algoglyph(args: &[&str], stdin: &str) -> (i32, String) {
    let mut child = Command::new(BIN)
        .args(args)
        .current_dir(root())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    child.stdin.take().unwrap().write_all(stdin.as_bytes()).unwrap();
    let out = child.wait_with_output().unwrap();
    (out.status.code().unwrap_or(-1), String::from_utf8(out.stdout).unwrap())
}

#[test]
fn invoke_answers_the_reference_and_refuses_with_the_domain_code() {
    for detail in ["summary", "trace"] {
        let (code, out) = algoglyph(&["capabilities", "invoke", ID, "-"], &reference(detail).to_string());
        assert_eq!(code, 0);
        assert_eq!(serde_json::from_str::<Value>(&out).unwrap(), expected(detail), "{detail}");
    }
    let (code, out) = algoglyph(&["capabilities", "invoke", ID, "-"], "{\"grid\":1}");
    assert_eq!(code, 1);
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!(v["error"]["code"], "invalid_input");
    let (code, out) = algoglyph(&["capabilities", "invoke", "algoglyph.none", "-"], "{}");
    assert_eq!(code, 1);
    assert_eq!(serde_json::from_str::<Value>(&out).unwrap()["error"]["code"], "unknown_capability");
}

/// The kernel's request cap, as the manifest publishes it.
fn algoglyph_runtime_cap() -> usize {
    let m: Value = serde_json::from_str(&std::fs::read_to_string(root().join("public/capabilities.json")).unwrap()).unwrap();
    m["capabilities"][0]["limits"]["max_request_bytes"].as_u64().unwrap() as usize
}

#[test]
fn invoke_refuses_unreadable_and_oversized_input_with_the_domain_codes() {
    let dir = std::env::temp_dir().join(format!("algoglyph-input-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let bad = dir.join("bad.json");
    std::fs::write(&bad, [0xFFu8, b'{', b'}']).unwrap();
    let (code, out) = algoglyph(&["capabilities", "invoke", ID, bad.to_str().unwrap()], "");
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!((code, v["error"]["reason"].as_str()), (1, Some("malformed_request")));
    let mut cut = vec![b' '; algoglyph_runtime_cap()];
    cut.extend_from_slice("é".as_bytes());
    let (code, out) = algoglyph(&["capabilities", "invoke", ID, "-"], &String::from_utf8(cut).unwrap());
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!((code, v["error"]["reason"].as_str()), (1, Some("request_too_large")));
    std::fs::remove_dir_all(dir).ok();
}

#[test]
fn the_rhai_example_reads_both_heuristics() {
    let (code, out) = algoglyph(
        &[
            "capabilities",
            "rhai",
            "examples/pathfinding/compare-heuristics.rhai",
            "--input",
            "crates/algoglyph-kernels/fixtures/pathfinding/reference.json",
        ],
        "",
    );
    assert_eq!(code, 0, "{out}");
    let v: Value = serde_json::from_str(&out).unwrap();
    let want = expected("summary");
    assert_eq!(v["manhattan"]["processed"], want["astar"]["processed"]);
    assert_eq!(v["zero"]["processed"], want["dijkstra"]["processed"]);
    assert_eq!(v["same_cost"], true);
    assert_eq!(v["zero_matches_dijkstra"], true);
}

#[test]
fn the_one_euro_filter_answers_the_same_from_invoke_and_rhai() {
    let (request, want) = euro();
    let (code, out) = algoglyph(&["capabilities", "invoke", EURO, EURO_REFERENCE], "");
    assert_eq!((code, serde_json::from_str::<Value>(&out).unwrap()), (0, want.clone()));
    let mut bad = request;
    bad["min_cutoff"] = json!(0);
    let (code, out) = algoglyph(&["capabilities", "invoke", EURO, "-"], &bad.to_string());
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!((code, v["error"]["reason"].as_str()), (1, Some("invalid_parameter")));
    let (code, out) = algoglyph(&["capabilities", "rhai", "examples/one-euro/beta-against-lag.rhai", "--input", EURO_REFERENCE], "");
    assert_eq!(code, 0, "{out}");
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!(v["filtered"], want["channels"][0]);
    assert!(v["worst_error"]["beta_zero"].as_f64() > v["worst_error"]["beta"].as_f64(), "{v}");
    assert_eq!(v["beta_follows_closer"], true);
}

/// A dsp capability's reference request and the native result every interface must give.
fn dsp(dir: &str) -> (Value, Value) {
    let read = |name: &str| -> Value {
        serde_json::from_str(&std::fs::read_to_string(root().join("crates/algoglyph-kernels/fixtures").join(dir).join(name)).unwrap()).unwrap()
    };
    (read("reference.json"), read("reference.result.json")["result"].clone())
}

#[test]
fn the_radio_kernels_answer_their_fixtures_from_invoke_mcp_and_rhai() {
    let cases = [("algoglyph.dsp.fm-receive", "dsp-fm-receive"), ("algoglyph.dsp.fir-design", "dsp-fir-design"), ("algoglyph.dsp.spectrum", "dsp-spectrum"), ("algoglyph.dsp.mode-s", "dsp-mode-s"), ("algoglyph.dsp.ook-bursts", "dsp-ook-bursts"), ("algoglyph.dsp.modulations", "dsp-modulations"), ("algoglyph.dsp.modem-symbols", "dsp-modem-symbols"), ("algoglyph.dsp.modem-audio", "dsp-modem-audio"), ("algoglyph.dsp.modem-echo", "dsp-modem-echo")];
    let mut lines = String::new();
    for (k, (id, dir)) in cases.iter().enumerate() {
        let (request, want) = dsp(dir);
        let (code, out) = algoglyph(&["capabilities", "invoke", id, "-"], &request.to_string());
        assert_eq!((code, serde_json::from_str::<Value>(&out).unwrap()), (0, want), "{id}");
        let call = json!({
            "jsonrpc":"2.0", "id":k + 1, "method":"tools/call",
            "params":{
                "name":id.replace('.', "_"), "arguments":request,
                "_meta":{
                    "io.modelcontextprotocol/protocolVersion":"2026-07-28",
                    "io.modelcontextprotocol/clientCapabilities":{}
                }
            }
        });
        lines.push_str(&format!("{call}\n"));
    }
    // a refusal names the field at fault, on every interface the same
    let (code, out) = algoglyph(&["capabilities", "invoke", "algoglyph.dsp.fm-receive", "-"], r#"{"rate_hz":500000}"#);
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!((code, v["error"]["reason"].as_str(), v["error"]["field"].as_str()), (1, Some("unsupported_rate"), Some("rate_hz")));
    let (code, out) = algoglyph(&["capabilities", "mcp"], &lines);
    assert_eq!(code, 0);
    for (line, (id, dir)) in out.lines().zip(cases) {
        let r: Value = serde_json::from_str(line).unwrap();
        assert_eq!((&r["result"]["isError"], &r["result"]["structuredContent"]), (&json!(false), &dsp(dir).1), "{id}");
    }
    let (code, out) = algoglyph(
        &["capabilities", "rhai", "examples/dsp/noise-against-sinad.rhai", "--input", "crates/algoglyph-kernels/fixtures/dsp-fm-receive/reference.json"],
        "",
    );
    assert_eq!(code, 0, "{out}");
    let v: Value = serde_json::from_str(&out).unwrap();
    let (_, station) = dsp("dsp-fm-receive");
    assert_eq!(v["sinad_db"]["clean"], station["left"]["sinad_db"]);
    assert_eq!((&v["noise_costs_sinad"], &v["station"]), (&json!(true), &station["rds"]["ps"]));
    assert_eq!(v["audio_filter_taps"], dsp("dsp-fir-design").1["taps"]);
    // a script overrules the noise floor: the station under its raised half is gone, the other stays
    let (code, out) = algoglyph(
        &["capabilities", "rhai", "examples/dsp/a-floor-of-your-own.rhai", "--input", "crates/algoglyph-kernels/fixtures/dsp-spectrum/reference.json"],
        "",
    );
    assert_eq!(code, 0, "{out}");
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!(v, json!({ "measured": [101_281_250.0, 97_906_250.0], "mine": [97_906_250.0], "overruled": 1 }));
}

#[test]
fn the_modulation_examples_run_over_the_registry() {
    let run = |name: &str| -> Value {
        let (code, out) = algoglyph(&["capabilities", "rhai", &format!("examples/dsp/{name}.rhai")], "");
        assert_eq!(code, 0, "{name}: {out}");
        serde_json::from_str(&out).unwrap()
    };
    let sixteen = run("how-much-noise-a-modulation-stands");
    let ids: Vec<&str> = sixteen["best_first"].as_array().unwrap().iter().map(|r| r["id"].as_str().unwrap()).collect();
    let at = |id: &str| ids.iter().position(|x| *x == id).unwrap_or_else(|| panic!("{id} in {ids:?}"));
    assert!(at("qam-16") < at("psk-16") && at("psk-16") < at("ask-16"), "{ids:?}");
    let heard = run("one-tone-by-every-analogue-modulation");
    assert_eq!(heard.as_object().unwrap().len(), 14);
    assert!(heard["wfm"].as_f64() > heard["am"].as_f64(), "{heard}");
    let seen = run("what-a-radar-tells");
    for (id, r) in seen.as_object().unwrap() {
        assert!((r["metres"].as_f64().unwrap() - 60.0).abs() <= r["apart_m"].as_f64().unwrap(), "{id}: {r}");
    }
    assert_eq!((&seen["fmcw"]["tells_speed"], &seen["chirp"]["tells_speed"]), (&json!(true), &json!(false)));
}

#[test]
fn the_published_manifest_holds_the_radio_kernels_as_the_registry_derives_them() {
    let dir = std::env::temp_dir().join(format!("algoglyph-radio-manifest-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let out = dir.join("capabilities.json");
    let (code, _) = algoglyph(&["capabilities", "export", "--out", out.to_str().unwrap()], "");
    assert_eq!(code, 0);
    let read = |path: PathBuf| -> Value { serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap() };
    let (derived, file) = (read(out), read(root().join("public/capabilities.json")));
    std::fs::remove_dir_all(dir).ok();
    // every entry that differs, each in full as `just capabilities` writes it
    let stale: Vec<String> = ["algoglyph.dsp.fm-receive", "algoglyph.dsp.fir-design"]
        .into_iter()
        .filter_map(|id| {
            let find = |m: &Value| m["capabilities"].as_array().unwrap().iter().find(|c| c["id"] == id).cloned();
            let ours = find(&derived).unwrap();
            (find(&file) != Some(ours.clone())).then(|| format!("{id}:\n{}", serde_json::to_string_pretty(&ours).unwrap()))
        })
        .collect();
    assert!(stale.is_empty(), "public/capabilities.json does not hold these as derived; run `just capabilities`:\n{}", stale.join("\n"));
}

/// The maze capability's reference request and native result, in one form.
fn maze(format: &str) -> (Value, Value) {
    let read = |name: String| -> Value {
        serde_json::from_str(&std::fs::read_to_string(root().join("crates/algoglyph-kernels/fixtures/maze").join(name)).unwrap()).unwrap()
    };
    let mut request = read("reference.json".into());
    request["format"] = format.into();
    (request, read(format!("reference.{format}.json"))["result"].clone())
}

#[test]
fn the_maze_answers_the_same_from_invoke_rhai_and_http() {
    let host = http_host();
    for format in ["ascii", "cells", "links", "png"] {
        let (request, want) = maze(format);
        let (code, out) = algoglyph(&["capabilities", "invoke", MAZE, "-"], &request.to_string());
        assert_eq!((code, serde_json::from_str::<Value>(&out).unwrap()), (0, want.clone()), "{format}");
        assert_eq!(http(&host.1, "POST", &format!("/capabilities/{MAZE}/invoke"), &request.to_string()), (200, want), "{format}");
    }
    let (code, out) = algoglyph(&["capabilities", "rhai", "examples/maze/compare-generators.rhai"], "");
    assert_eq!(code, 0, "{out}");
    let v: Value = serde_json::from_str(&out).unwrap();
    assert_eq!(v["binary"]["solution_steps"], 62, "a binary tree's route never turns back: 31 + 31");
    assert_eq!(v["wilson_walks_less"], true, "{v}");
}

#[test]
fn the_maze_command_takes_the_flags_of_maze_rs() {
    let (_, want) = maze("ascii");
    let same = ["maze", "-x", "12", "-y", "8", "-a", "wilson", "--seed", "4242"];
    let (code, out) = algoglyph(&[&same[..], &["-s"]].concat(), "");
    assert_eq!(code, 0);
    let steps = want["solution_steps"].as_u64().unwrap();
    let art = want["output"]["text"].as_str().unwrap();
    assert!(out.contains(&format!("Solution: {steps} steps\n{art}")), "{out}");
    assert!(out.contains(&format!("Solution (Reversed): {steps} steps\n+---")), "{out}");
    let (_, out) = algoglyph(&[&same[..], &["-f", "json"]].concat(), "");
    let mut links = maze("links").1["output"].clone();
    links.as_object_mut().unwrap().remove("format");
    assert_eq!(serde_json::from_str::<Value>(&out).unwrap(), links);
    let dir = std::env::temp_dir().join(format!("algoglyph-maze-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let png = dir.join("m.png");
    let (code, _) = algoglyph(&[&same[..], &["-f", "png", "-n", "2", "-c", "8", "-w", "2", "-o", png.to_str().unwrap()]].concat(), "");
    assert_eq!(code, 0);
    assert_eq!(&std::fs::read(&png).unwrap()[..8], b"\x89PNG\r\n\x1a\n");
    assert!(dir.join("m.4243.png").exists(), "the second maze has the next seed");
    std::fs::remove_dir_all(dir).ok();
    // without a seed the clock gives one; a refusal is the kernel's
    assert_eq!(algoglyph(&["maze"], "").1.lines().count(), 11);
    for bad in [["-x", "0"], ["-a", "prim"]] {
        assert_eq!(algoglyph(&["maze", bad[0], bad[1]], "").0, 2);
    }
}

#[test]
fn the_maze_command_serves_mazes_as_maze_rs_did_and_says_more_when_asked() {
    let mut child = Command::new(BIN)
        .args(["maze", "-r", "-p", "0"])
        .current_dir(root())
        .stderr(Stdio::piped())
        .stdout(Stdio::null())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stderr.take().unwrap()).read_line(&mut line).unwrap();
    let host = Host(child, line.split("http://").nth(1).unwrap().trim().to_owned());
    let get = |path: &str| {
        let mut s = TcpStream::connect(&host.1).unwrap();
        write!(s, "GET {path} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n", host.1).unwrap();
        let mut raw = String::new();
        s.read_to_string(&mut raw).unwrap();
        raw
    };
    let raw = get("/?count=3&width=6&height=4&seed=1");
    assert!(raw.starts_with("HTTP/1.1 200"), "{raw}");
    assert!(raw.to_ascii_lowercase().contains("x-time-sec: "), "{raw}");
    assert_eq!(raw.matches("+---+---+---+---+---+---+\r\n").count() + raw.matches("+---+---+---+---+---+---+\n").count(), 6);
    assert!(get("/?count=2&width=300&height=300").starts_with("HTTP/1.1 422"));
    assert!(get("/elsewhere").starts_with("HTTP/1.1 404"));
    let mut s = TcpStream::connect(&host.1).unwrap();
    write!(s, "POST / HTTP/1.1\r\nHost: {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", host.1).unwrap();
    let mut raw = String::new();
    s.read_to_string(&mut raw).unwrap();
    assert!(raw.starts_with("HTTP/1.1 405"), "{raw}");
    drop(host);
    let bad = Command::new(BIN).args(["maze", "-r", "--rest-host", "256.0.0.1", "-p", "0"]).current_dir(root()).output().unwrap();
    assert_ne!(bad.status.code(), Some(0), "an address it cannot bind is an error");

    let run = |args: &[&str]| Command::new(BIN).args(args).current_dir(root()).output().unwrap();
    let out = run(&["maze", "-x", "12", "-y", "8", "-a", "wilson", "--seed", "4242", "-vv", "-s", "--color", "always"]);
    let err = String::from_utf8(out.stderr).unwrap();
    let (_, want) = maze("ascii");
    assert!(err.contains(&format!("{} passages, {} dead ends", want["passages"], want["dead_ends"])), "{err}");
    assert!(err.lines().nth(1).unwrap().ends_with(" s"), "-vv adds the time: {err}");
    assert!(String::from_utf8(out.stdout).unwrap().contains("\x1b[32m"), "the solution in green");
    let plain = run(&["maze", "--seed", "1", "-s"]);
    assert!(!String::from_utf8(plain.stdout).unwrap().contains('\x1b'), "no colour off a terminal");
    assert!(String::from_utf8(run(&["maze", "-V"]).stdout).unwrap().starts_with("algoglyph-maze "));
    assert!(!String::from_utf8(run(&["maze", "--seed", "1", "-s", "--color", "never"]).stdout).unwrap().contains('\x1b'));
    // past the transport's limit natively; a png that cannot be written and a colour that is none are errors
    assert!(run(&["maze", "-x", "300", "-y", "300", "--seed", "1"]).status.success());
    assert_eq!(run(&["maze", "-f", "png", "-o", "/nonexistent/dir/m.png"]).status.code(), Some(2));
    assert_eq!(run(&["maze", "-f", "png", "--color-wall", "no such colour"]).status.code(), Some(2));
    let dir = std::env::temp_dir().join(format!("algoglyph-colours-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let png = dir.join("c.png");
    let coloured = run(&["maze", "-f", "png", "-c", "4", "-w", "1", "--color-cell", "rebeccapurple", "--color-wall", "#0f0", "-o", png.to_str().unwrap()]);
    assert!(coloured.status.success());
    assert!(std::fs::read(&png).unwrap().len() > 8);
    std::fs::remove_dir_all(dir).ok();
}

#[test]
fn the_manifest_in_git_is_what_the_registry_derives() {
    let (code, _) = algoglyph(&["capabilities", "export", "--check"], "");
    assert_eq!(code, 0, "public/capabilities.json is stale: run `just capabilities`");
    let dir = std::env::temp_dir().join(format!("algoglyph-manifest-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let stale = dir.join("capabilities.json");
    let mut m: Value = serde_json::from_str(&std::fs::read_to_string(root().join("public/capabilities.json")).unwrap()).unwrap();
    m["capabilities"][0]["contract_version"] = json!(0);
    std::fs::write(&stale, serde_json::to_string_pretty(&m).unwrap() + "\n").unwrap();
    let (code, _) = algoglyph(&["capabilities", "export", "--check", "--out", stale.to_str().unwrap()], "");
    assert_eq!(code, 1, "a changed contract is caught as stale");
    std::fs::write(&stale, "{\"schema\":\"other/v0\"}").unwrap();
    let (code, _) = algoglyph(&["capabilities", "export", "--check", "--out", stale.to_str().unwrap()], "");
    assert_eq!(code, 1, "a manifest of another shape is refused");
    std::fs::remove_dir_all(dir).ok();
}

struct Host(Child, String);
impl Drop for Host {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn http_host() -> Host {
    let mut child = Command::new(BIN)
        .args(["capabilities", "http", "--addr", "127.0.0.1:0"])
        .current_dir(root())
        .stderr(Stdio::piped())
        .stdout(Stdio::null())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stderr.take().unwrap()).read_line(&mut line).unwrap();
    let addr = line.split("http://").nth(1).unwrap().split_whitespace().next().unwrap().to_owned();
    Host(child, addr)
}

/// A raw HTTP/1.1 exchange, written by hand: an independent client of the host.
fn http(addr: &str, method: &str, path: &str, body: &str) -> (u16, Value) {
    let mut s = TcpStream::connect(addr).unwrap();
    write!(
        s,
        "{method} {path} HTTP/1.1\r\nHost: {addr}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    )
    .unwrap();
    let mut raw = String::new();
    s.read_to_string(&mut raw).unwrap();
    let status: u16 = raw.split_whitespace().nth(1).unwrap().parse().unwrap();
    let body = &raw[raw.find("\r\n\r\n").unwrap() + 4..];
    (status, serde_json::from_str(body).unwrap())
}

#[test]
fn the_http_host_serves_the_manifest_and_the_same_results() {
    let host = http_host();
    let (status, m) = http(&host.1, "GET", "/capabilities", "");
    assert_eq!(status, 200);
    let file: Value = serde_json::from_str(&std::fs::read_to_string(root().join("public/capabilities.json")).unwrap()).unwrap();
    assert_eq!(m, file, "GET /capabilities is the published manifest");
    let invoke = format!("/capabilities/{ID}/invoke");
    for detail in ["summary", "trace"] {
        let (status, v) = http(&host.1, "POST", &invoke, &reference(detail).to_string());
        assert_eq!((status, &v), (200, &expected(detail)), "{detail}");
    }
    let (status, v) = http(&host.1, "POST", &invoke, "{not json");
    assert_eq!((status, v["error"]["code"].as_str()), (400, Some("invalid_input")));
    let mut big = reference("summary");
    big["grid"]["width"] = json!(65);
    let (status, v) = http(&host.1, "POST", &invoke, &big.to_string());
    assert_eq!((status, v["error"]["code"].as_str()), (413, Some("limit_exceeded")));
    // a body cut inside a character just past the cap is still too large, never malformed
    let mut cut = " ".repeat(algoglyph_runtime_cap() - 1);
    cut.push('é');
    assert_eq!(cut.len(), algoglyph_runtime_cap() + 1);
    let (status, v) = http(&host.1, "POST", &invoke, &cut);
    assert_eq!((status, v["error"]["reason"].as_str()), (413, Some("request_too_large")));
    let (request, want) = euro();
    let euro_path = format!("/capabilities/{EURO}/invoke");
    assert_eq!(http(&host.1, "POST", &euro_path, &request.to_string()), (200, want));
    let mut wide = request;
    wide["channels"] = json!(vec![vec![0]; 257]);
    wide["t_ms"] = json!([0]);
    let (status, v) = http(&host.1, "POST", &euro_path, &wide.to_string());
    assert_eq!((status, v["error"]["reason"].as_str()), (413, Some("too_many_channels")));
    let (status, v) = http(&host.1, "POST", "/capabilities/algoglyph.none/invoke", "{}");
    assert_eq!((status, v["error"]["code"].as_str()), (404, Some("unknown_capability")));
    let (status, doc) = http(&host.1, "GET", "/openapi.json", "");
    assert_eq!(status, 200);
    assert_eq!(doc["paths"][&invoke]["post"]["requestBody"]["content"]["application/json"]["schema"],
        file["capabilities"][0]["input_schema"]);
}

#[test]
fn the_mcp_server_lists_the_tool_and_answers_the_same_results() {
    let mut child = Command::new(BIN)
        .args(["capabilities", "mcp"])
        .current_dir(root())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut stdin = child.stdin.take().unwrap();
    let mut lines = BufReader::new(child.stdout.take().unwrap()).lines();
    let mut ask = |msg: Value| -> Option<Value> {
        writeln!(stdin, "{msg}").unwrap();
        stdin.flush().unwrap();
        msg.get("id").map(|_| serde_json::from_str(&lines.next().unwrap().unwrap()).unwrap())
    };
    let init = ask(json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"0"}}})).unwrap();
    assert_eq!(init["result"]["serverInfo"]["name"], "algoglyph");
    assert!(ask(json!({"jsonrpc":"2.0","method":"notifications/initialized"})).is_none());
    let list = ask(json!({"jsonrpc":"2.0","id":2,"method":"tools/list"})).unwrap();
    let file: Value = serde_json::from_str(&std::fs::read_to_string(root().join("public/capabilities.json")).unwrap()).unwrap();
    let tools = list["result"]["tools"].as_array().unwrap();
    assert_eq!(tools.len(), file["capabilities"].as_array().unwrap().len(), "tools/list is what the registry holds");
    assert_eq!(tools[0]["name"], "algoglyph_pathfinding_compare");
    assert_eq!(tools[0]["inputSchema"], file["capabilities"][0]["input_schema"]);
    assert_eq!(tools[0]["outputSchema"], file["capabilities"][0]["output_schema"]);
    for (id, detail) in [(3, "summary"), (4, "trace")] {
        let r = ask(json!({"jsonrpc":"2.0","id":id,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":reference(detail)}})).unwrap();
        assert_eq!(r["result"]["isError"], false);
        assert_eq!(r["result"]["structuredContent"], expected(detail), "{detail}");
        let text: Value = serde_json::from_str(r["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
        assert_eq!(text, expected(detail));
    }
    let r = ask(json!({"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":{"grid":"x"}}})).unwrap();
    assert_eq!(r["result"]["isError"], true);
    let err: Value = serde_json::from_str(r["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(err["error"]["code"], "invalid_input");
    // the tool's name keeps the id's hyphen: MCP allows one, and only the dots are replaced
    let (request, want) = euro();
    assert!(tools.iter().any(|t| t["name"] == "algoglyph_filter_one-euro"), "{tools:?}");
    let r = ask(json!({"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"algoglyph_filter_one-euro","arguments":request}})).unwrap();
    assert_eq!(r["result"]["structuredContent"], want);
    let r = ask(json!({"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"algoglyph_filter_one-euro","arguments":{"t_ms":[0],"channels":[[0,1]]}}})).unwrap();
    let err: Value = serde_json::from_str(r["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(err["error"]["reason"], "length_mismatch");
    drop(stdin);
    assert!(child.wait().unwrap().success());
}
