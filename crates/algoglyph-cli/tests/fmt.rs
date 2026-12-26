//! `algoglyph fmt` (ADR 0040) on every Rhai file of the repository and as a command: the program
//! never changes, a second run changes nothing, and `--check` names what it refuses.
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};
use std::time::Instant;

use algoglyph_runtime::format::{analyse, format};

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn scripts() -> Vec<(String, String)> {
    let out = Command::new("git").args(["ls-files", "--cached", "--others", "--exclude-standard", "*.rhai"]).current_dir(root()).output().unwrap();
    String::from_utf8(out.stdout).unwrap().lines().map(|p| (p.to_string(), std::fs::read_to_string(root().join(p)).unwrap())).collect()
}

fn ink(s: &str) -> String {
    s.chars().filter(|c| !c.is_whitespace()).collect()
}

fn fmt(dir: &Path, args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_algoglyph")).arg("fmt").args(args).current_dir(dir).stdin(Stdio::null()).output().unwrap()
}

/// The tree a script compiles to, without its positions.
fn program(source: &str) -> Option<String> {
    let mut e = rhai::Engine::new();
    e.set_max_expr_depths(0, 0);
    let ast = format!("{:?}", e.compile(source).ok()?);
    let digits = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit());
    // a position prints as `@ 12:5` or `12:5`
    Some(ast.split(|c: char| " (),[]{}@".contains(c)).filter(|t| t.split_once(':').is_none_or(|(a, b)| !digits(a) || !digits(b))).collect::<Vec<_>>().join(" "))
}

#[test]
fn every_script_keeps_its_program_and_formats_once() {
    let all = scripts();
    assert!(all.len() > 70, "found {}", all.len());
    for (path, source) in all {
        let once = format(&source);
        assert_eq!(ink(&once), ink(&source), "{path}");
        assert_eq!(format(&once), once, "{path}");
        assert_eq!(program(&once), program(&source), "{path}");
        // the harder case: a script whose indentation is gone
        let flat: String = source.lines().map(|l| format!("{}\n", l.trim_start())).collect();
        if !source.contains('`') && !source.contains("/*") {
            assert_eq!(format(&flat), once, "{path} without its indentation");
        }
    }
}

#[test]
fn the_command_formats_checks_and_reads_standard_input() {
    let dir = std::env::temp_dir().join(format!("algoglyph-fmt-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let file = dir.join("a.rhai");
    std::fs::write(&file, "fn a() {\n1\n}\n").unwrap();
    let refused = fmt(&dir, &["--check", "a.rhai"]);
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stdout).contains("a.rhai:2: not formatted"));
    assert_eq!(std::fs::read_to_string(&file).unwrap(), "fn a() {\n1\n}\n", "--check writes nothing");
    assert!(fmt(&dir, &["a.rhai"]).status.success());
    assert_eq!(std::fs::read_to_string(&file).unwrap(), "fn a() {\n    1\n}\n");
    assert!(fmt(&dir, &["--check", "a.rhai"]).status.success());
    assert!(fmt(&dir, &["-"]).status.success());
    assert_eq!(fmt(&dir, &["missing.rhai"]).status.code(), Some(2));
    assert_eq!(fmt(&dir, &[]).status.code(), Some(2), "outside a repository there is nothing to find");
    std::fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn every_script_of_the_repository_is_formatted() {
    let out = fmt(&root(), &["--check"]);
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stdout));
}

/// The formatter runs while a reader types, so its cost must grow with the text and no faster.
/// Times are the best of several runs; the bound is loose because a shared runner is noisy.
#[test]
fn the_time_grows_with_the_text() {
    let engine = rhai::Engine::new();
    let unit = scripts().into_iter().max_by_key(|(_, s)| s.len()).unwrap().1;
    let time = |text: &str, f: &dyn Fn(&str)| (0..7).map(|_| { let t = Instant::now(); f(text); t.elapsed().as_secs_f64() }).fold(f64::MAX, f64::min);
    let big = unit.repeat(16);
    let (one, sixteen) = (time(&unit, &|s| { format(s); }), time(&big, &|s| { format(s); }));
    let whole = time(&unit, &|s| { analyse(&engine, s); });
    println!("format: {} bytes in {:.3} ms, {} bytes in {:.3} ms; analyse: {:.3} ms", unit.len(), one * 1e3, big.len(), sixteen * 1e3, whole * 1e3);
    assert!(sixteen < one * 16.0 * 4.0, "16 times the text took {:.1} times as long", sixteen / one);
}
