//! The Rhai check `no-python` (rule project.no-python): the repository is clean, and each way of
//! bringing Python in is refused, by the file that holds it.

use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::Value;

fn found(args: &[&str]) -> Vec<(String, String)> {
    let root: PathBuf = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let out = Command::new(env!("CARGO_BIN_EXE_algoglyph"))
        .args(["facts", "--json"])
        .args(args)
        .current_dir(root)
        .output()
        .unwrap();
    let report: Value = serde_json::from_slice(&out.stdout)
        .unwrap_or_else(|e| panic!("{e}: {}", String::from_utf8_lossy(&out.stderr)));
    report["findings"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|f| f["check"] == "no-python")
        .map(|f| {
            (
                f["file"].as_str().unwrap().to_string(),
                f["text"].as_str().unwrap().to_string(),
            )
        })
        .collect()
}

#[test]
fn the_repository_runs_no_python() {
    assert_eq!(found(&[]), vec![]);
}

#[test]
fn a_python_file_and_every_way_to_run_one_are_refused_and_prose_is_not() {
    let dir = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join("no-python");
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    for (name, text) in [
        ("tool.py", "print(1)\n"),
        ("types.pyi", "x: int\n"),
        ("requirements.txt", "numpy\n"),
        ("pyproject.toml", "[project]\n"),
        ("bare", concat!("#!/usr/bin/env ", "python3\nprint(1)\n")),
        ("serve.sh", "python3 -m http.server\n"),
        ("run.yml", "run: python tools/x.py\n"),
        ("setup.yaml", "uses: actions/setup-python@v6\n"),
        ("env.sh", "uv run x\n"),
        ("call.mjs", "spawn('python3', ['x'])\n"),
        (
            "prose.md",
            "It was a Python script: `python3 -m http.server`.\n",
        ),
        (
            "name.ts",
            "// CPython's listsort\nconst python = 'python';\n",
        ),
    ] {
        std::fs::write(dir.join(name), text).unwrap();
    }
    let mut files: Vec<String> = found(&["--fixtures", dir.to_str().unwrap()])
        .into_iter()
        .map(|(f, _)| f.rsplit('/').next().unwrap().to_string())
        .collect();
    files.sort();
    assert_eq!(
        files,
        [
            "bare",
            "call.mjs",
            "env.sh",
            "pyproject.toml",
            "requirements.txt",
            "run.yml",
            "serve.sh",
            "setup.yaml",
            "tool.py",
            "types.pyi"
        ]
    );
}
