//! `algoglyph-rhai-coverage [--json | --search] [id]...`: the coverage of every package under `algorithms/`, or of the
//! named ones; `--search` prints requests that would reach
//! the lines still missed. It measures; `node scripts/algo.mjs complete` judges.
use std::path::Path;
use std::process::ExitCode;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

use algoglyph_rhai_coverage::{measure, search};
use serde_json::{json, Map, Value};

/// A JSON file of the package, or none.
fn read(file: &Path) -> Result<Option<Value>, String> {
    match std::fs::read_to_string(file) {
        Ok(text) => serde_json::from_str(&text).map(Some).map_err(|e| format!("{}: {e}", file.display())),
        Err(_) => Ok(None),
    }
}

fn one(root: &Path, id: &str, searching: bool) -> Result<Value, String> {
    let dir = root.join(id);
    let source = std::fs::read_to_string(dir.join("algorithm.rhai")).map_err(|e| e.to_string())?;
    let (cases, tests) = (read(&dir.join("cases.json"))?, read(&dir.join("tests/requests.json"))?);
    if searching {
        return search(&source, cases.as_ref(), tests.as_ref());
    }
    measure(&source, cases.as_ref(), tests.as_ref()).map(|c| c.json())
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let json_out = args.iter().any(|a| a == "--json");
    let searching = args.iter().any(|a| a == "--search");
    let root = std::env::var("ALGO_ROOT").unwrap_or_else(|_| ".".into());
    let root = Path::new(&root).join("algorithms");
    let mut ids: Vec<String> = args.into_iter().filter(|a| !a.starts_with("--")).collect();
    if ids.is_empty() {
        let Ok(dir) = std::fs::read_dir(&root) else {
            eprintln!("rhai-coverage: no {}", root.display());
            return ExitCode::from(2);
        };
        ids = dir
            .flatten()
            .filter(|e| e.path().join("algorithm.rhai").is_file())
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
    }
    ids.sort();
    let (next, done) = (AtomicUsize::new(0), Mutex::new(Map::new()));
    // half the cores: a workstation and a shared runner have other work
    let workers = std::thread::available_parallelism().map_or(2, |n| n.get().div_ceil(2));
    std::thread::scope(|s| {
        for _ in 0..workers {
            // the engine recurses deeper with the debugger on than a default thread's stack allows
            let work = || {
                while let Some(id) = ids.get(next.fetch_add(1, Ordering::Relaxed)) {
                    let v = one(&root, id, searching).unwrap_or_else(|e| json!({ "error": e }));
                    done.lock().expect("no worker panics holding it").insert(id.clone(), v);
                }
            };
            std::thread::Builder::new().stack_size(64 << 20).spawn_scoped(s, work).expect("a thread");
        }
    });
    let done = done.into_inner().expect("no worker panics holding it");
    if json_out || searching {
        println!("{}", Value::Object(done.clone()));
    } else {
        for (id, v) in &done {
            match v["error"].as_str() {
                Some(e) => println!("{id}: ERROR {e}"),
                None => println!(
                    "{id}: {}/{} lines, missed {}, {} request(s), {} of {} lie(s) accepted{}",
                    v["covered"], v["lines"], v["missed"], v["requests"], v["accepted"], v["lies"],
                    if v["too_long"] == json!([]) { String::new() } else { format!(", too long: {}", v["too_long"]) }
                ),
            }
        }
    }
    if done.values().any(|v| v.get("error").is_some()) { ExitCode::from(1) } else { ExitCode::SUCCESS }
}
