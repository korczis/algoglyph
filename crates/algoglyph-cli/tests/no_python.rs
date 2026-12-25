//! No Python (rule `project.no-python`): no tracked Python file, and no script, workflow or recipe
//! that starts Python. A word in a text is not judged.

use std::path::Path;
use std::process::Command;

const FILES: [&str; 5] = [
    ".py",
    ".pyi",
    ".ipynb",
    "pyproject.toml",
    "requirements.txt",
];
/// Where a command can stand. Pages and texts may quote Python code.
const CODE: [&str; 6] = [".sh", ".yml", ".yaml", ".mjs", "justfile", "package.json"];

fn is_interpreter(word: &str) -> bool {
    let name = word.rsplit('/').next().unwrap_or(word);
    ["python", "pip"].iter().any(|tool| {
        name.strip_prefix(tool)
            .is_some_and(|v| v.chars().all(|c| c.is_ascii_digit() || c == '.'))
    })
}

fn starts(line: &str) -> bool {
    let words: Vec<&str> = line
        .split(|c: char| c.is_whitespace() || "`\"'$();|&=".contains(c))
        .filter(|w| !w.is_empty())
        .collect();
    line.contains("actions/setup-python")
        || (line.starts_with("#!") && words.last().is_some_and(|w| is_interpreter(w)))
        || words.windows(2).any(|w| {
            is_interpreter(w[0])
                && (w[1].starts_with('-') || w[1].ends_with(".py") || w[1] == "install")
        })
}

fn judge(path: &str, text: &str) -> Vec<String> {
    let mut found = vec![];
    if FILES.iter().any(|f| path.ends_with(f)) {
        found.push(format!("{path}: a Python file"));
    }
    let code = CODE.iter().any(|c| path.ends_with(c)) || text.starts_with("#!");
    if code && !path.starts_with(".ai/") {
        let lines = text.lines().enumerate().filter(|(_, l)| starts(l));
        found.extend(lines.map(|(n, _)| format!("{path}:{}: starts Python", n + 1)));
    }
    found
}

#[test]
fn the_repository_holds_no_python() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let git = Command::new("git")
        .args(["ls-files", "-z"])
        .current_dir(&root)
        .output()
        .unwrap();
    let listed = String::from_utf8(git.stdout).unwrap();
    let paths: Vec<&str> = listed
        .split('\0')
        .filter(|p| root.join(p).is_file())
        .collect();
    assert!(paths.len() > 100, "git listed {} files", paths.len());
    let found: Vec<String> = paths
        .iter()
        .flat_map(|p| {
            judge(
                p,
                &std::fs::read_to_string(root.join(p)).unwrap_or_default(),
            )
        })
        .collect();
    assert!(
        found.is_empty(),
        "write it in Rust, Rhai or WASM:\n{}",
        found.join("\n")
    );
}

#[test]
fn a_file_a_call_and_a_shebang_are_refused_and_a_word_is_not() {
    assert_eq!(judge("a/x.py", ""), ["a/x.py: a Python file"]);
    for line in [
        "python3 -m http.server 80",
        "port=\"$(python3 -c 'print(1)')\"",
        "pip install numpy",
        "- uses: actions/setup-python@v5",
    ] {
        assert_eq!(judge("ci.yml", line), ["ci.yml:1: starts Python"], "{line}");
    }
    assert_eq!(
        judge("tool", "#!/usr/bin/env python3\n"),
        ["tool:1: starts Python"]
    );
    assert!(judge("a.sh", "# no Python - ever").is_empty());
    assert!(judge("README.md", "python3 a.py").is_empty());
}
