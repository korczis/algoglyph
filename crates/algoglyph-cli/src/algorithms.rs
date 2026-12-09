//! Algorithm packages on the command line (`algoglyph algorithms`): list them, write each one's
//! README from its script (`--check` refuses a stale one), or scaffold a new package.
//!
//! A package is `algorithms/<name>/algorithm.rhai` and nothing else that is authored; its README
//! is derived: the front matter from the capability's descriptor and Smart Cell card (id, version,
//! digests, parameters, views, entry), the prose from the script's `//!` block, the result from
//! running the reference request. Editing the README by hand is refused by `readme --check`.
use std::fmt::Write as _;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use algoglyph_runtime::script::{self, ScriptCapability};
use algoglyph_runtime::{cell, tool_name, Capability};
use clap::Subcommand;
use serde_json::{json, Value};

/// The directory of the packages, from the repository root.
pub const ROOT: &str = "algorithms";
/// The published site, whose pages a README links.
pub const SITE: &str = "https://korczis.github.io/algoglyph/";

#[derive(Debug, Subcommand)]
pub enum Action {
    /// List the packages: name, capability id, version, catalogue entry, source digest.
    List,
    /// Write algorithms/<name>/README.md for every package; --check refuses a stale one instead.
    Readme {
        #[arg(long)]
        check: bool,
        #[arg(long, default_value = ROOT)]
        root: PathBuf,
    },
    /// Scaffold algorithms/<name>/algorithm.rhai for the catalogue entry <entry>.
    New {
        name: String,
        #[arg(long)]
        entry: String,
        #[arg(long)]
        title: String,
        #[arg(long, default_value = ROOT)]
        root: PathBuf,
    },
}

fn load() -> Result<Vec<ScriptCapability>, String> {
    script::packages()
        .iter()
        .map(|(name, source)| ScriptCapability::new(script::BUILTIN_PREFIX, name, source).map_err(|e| format!("algorithms/{name}: {e}")))
        .collect()
}

/// A value for a table cell: short, one line, a long list cut with its length.
fn short(v: &Value) -> String {
    match v {
        Value::Array(a) if a.len() > 6 => {
            let head: Vec<String> = a.iter().take(4).map(short).collect();
            format!("[{}, … {} items]", head.join(", "), a.len())
        }
        Value::Array(a) => format!("[{}]", a.iter().map(short).collect::<Vec<_>>().join(", ")),
        Value::Object(m) if m.len() > 4 => format!("{{ {} fields }}", m.len()),
        other => other.to_string(),
    }
    .replace('|', "\\|")
}

fn range(p: &Value) -> String {
    match (p.get("min"), p.get("max"), p.get("options"), p.get("max_items")) {
        (_, _, Some(o), _) => format!("one of {}", short(o)),
        (Some(a), Some(b), _, _) => format!("{a} to {b}"),
        (Some(a), None, _, _) => format!("from {a}"),
        (None, Some(b), _, _) => format!("up to {b}"),
        (_, _, _, Some(n)) => format!("at most {n} items"),
        _ => String::new(),
    }
}

fn view_words(v: &Value) -> String {
    let kind = v["kind"].as_str().unwrap_or("value");
    match kind {
        "readouts" => format!("readouts of {}", v["keys"].as_array().map(|k| k.iter().map(|x| format!("`{}`", x.as_str().unwrap_or(""))).collect::<Vec<_>>().join(", ")).unwrap_or_default()),
        "compare" => format!("a comparison of {} by {}", short(&v["of"]), short(&v["fields"])),
        "table" => format!("a table of `{}` ({})", v["key"].as_str().unwrap_or(""), short(&v["columns"])),
        k => format!("a {k} of `{}`", v["key"].as_str().unwrap_or("")),
    }
}

/// The README of one package, derived whole.
pub fn readme(c: &ScriptCapability) -> String {
    let d = c.descriptor();
    let card = cell::card(c);
    let origin = c.origin();
    let entry = origin["entry"].as_str().unwrap_or("");
    let views: Vec<&str> = card["views"].as_array().map(|v| v.iter().filter_map(|x| x["kind"].as_str()).collect()).unwrap_or_default();
    let front = json!({
        "id": d.id,
        "contract_version": d.contract_version,
        "title": d.title,
        "summary": d.summary,
        "entry": entry,
        "source": script::SOURCE_FILE,
        "digest": origin["digest"],
        "contract_digest": card["contract_digest"],
        "check": origin["check"],
        "params": card["params"].as_array().map(|ps| ps.iter().map(|p| p["path"].clone()).collect::<Vec<_>>()).unwrap_or_default(),
        "views": views,
    });
    let yaml = serde_yaml::to_string(&front).expect("front matter serialises");
    let mut s = String::new();
    s.push_str("---\n");
    s.push_str("# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.\n");
    s.push_str(&yaml);
    s.push_str("---\n\n");
    let _ = writeln!(s, "# {}\n", d.title);
    let _ = writeln!(s, "{}\n", d.summary);
    for n in &c.docs().notes {
        let _ = writeln!(s, "{n}\n");
    }
    s.push_str("## Parameters\n\nInferred from the reference request (`fn example()`), bounded by `fn meta()`.\n\n");
    s.push_str("| Parameter | Type | Default | Range |\n|---|---|---|---|\n");
    for p in card["params"].as_array().into_iter().flatten() {
        let _ = writeln!(s, "| `{}` | {} | {} | {} |", p["path"].as_str().unwrap_or(""), p["type"].as_str().unwrap_or(""), short(&p["default"]), range(p));
    }
    s.push_str("\n## Result of the reference request\n\n| Field | Value |\n|---|---|\n");
    if let Some(m) = c.reference_output().as_object() {
        for (k, v) in m {
            let _ = writeln!(s, "| `{k}` | {} |", short(v));
        }
    }
    let _ = writeln!(
        s,
        "\n{}\n",
        if origin["check"] == true {
            "The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise."
        } else {
            "The package has no `fn check(input, output)`."
        }
    );
    s.push_str("## Views\n\nInferred from the shape of the result; a Smart Cell draws them.\n\n");
    for v in card["views"].as_array().into_iter().flatten() {
        let _ = writeln!(s, "- {}", view_words(v));
    }
    let example = d.examples[0].input.to_string();
    let rhai_fn = tool_name(d.id.strip_prefix("algoglyph.").unwrap_or(&d.id)).replace('-', "_");
    s.push_str("\n## Run it\n\nOne contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.\n\n");
    s.push_str("| Where | How |\n|---|---|\n");
    let _ = writeln!(s, "| Browser | [a Smart Cell of it]({SITE}#/book/cell/{}) |", d.id);
    if !entry.is_empty() {
        let _ = writeln!(s, "| Catalogue | [its plate]({SITE}#/p/{entry}) |");
    }
    let _ = writeln!(s, "| CLI | `echo '{example}' \\| just capabilities invoke {} -` |", d.id);
    let _ = writeln!(s, "| Rhai | `{rhai_fn}(#{{ … }})` or `invoke(\"{}\", #{{ … }})` |", d.id);
    let _ = writeln!(s, "| HTTP | `POST /capabilities/{}/invoke` on `just capabilities http` |", d.id);
    let _ = writeln!(s, "| MCP | the tool `{}` of `algoglyph capabilities mcp` |", tool_name(&d.id));
    s
}

fn scaffold(entry: &str, title: &str) -> String {
    format!(
        r#"//! # {title}
//!
//! One sentence: what it computes and how.
//!
//! Reading notes: what the result's fields mean, what to look for.

fn example() {{
    #{{ n: 10 }}
}}

fn meta() {{
    #{{
        entry: "{entry}",
        params: #{{ n: #{{ min: 1, max: 1000 }} }},
    }}
}}

fn run(input) {{
    let total = 0;
    for i in 1..=input.n {{
        total += i;
    }}
    #{{ total: total }}
}}

// Independent of `run`: the same number by another route.
fn check(input, output) {{
    output.total == input.n * (input.n + 1) / 2
}}
"#
    )
}

fn write_or_check(path: &Path, want: &str, check: bool, stale: &mut Vec<String>) -> Result<(), String> {
    let have = std::fs::read_to_string(path).unwrap_or_default();
    if have == want {
        return Ok(());
    }
    if check {
        stale.push(path.display().to_string());
        return Ok(());
    }
    std::fs::write(path, want).map_err(|e| format!("{}: {e}", path.display()))?;
    println!("wrote {}", path.display());
    Ok(())
}

pub fn run(action: &Action) -> Result<ExitCode, String> {
    match action {
        Action::List => {
            for c in load()? {
                let d = c.descriptor();
                let o = c.origin();
                println!("{}\t{}\tv{}\t{}\t{}", c.name(), d.id, d.contract_version, o["entry"].as_str().unwrap_or("-"), o["digest"].as_str().unwrap_or(""));
            }
        }
        Action::Readme { check, root } => {
            let mut stale = Vec::new();
            let packages = load()?;
            for c in &packages {
                write_or_check(&root.join(c.name()).join("README.md"), &readme(c), *check, &mut stale)?;
            }
            if !stale.is_empty() {
                for s in &stale {
                    eprintln!("algoglyph: {s} is stale; run `just algorithms readme`");
                }
                return Ok(ExitCode::from(1));
            }
            if *check {
                println!("algorithms: {} README files current", packages.len());
            }
        }
        Action::New { name, entry, title, root } => {
            if !script::valid_name(name) {
                return Err(format!("'{name}' is not a package name: lowercase words joined by hyphens"));
            }
            let dir = root.join(name);
            let file = dir.join(script::SOURCE_FILE);
            if file.exists() {
                return Err(format!("{} exists", file.display()));
            }
            let text = scaffold(entry, title);
            ScriptCapability::new(script::BUILTIN_PREFIX, name, &text).map_err(|e| format!("the scaffold does not load: {e}"))?;
            std::fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
            std::fs::write(&file, text).map_err(|e| format!("{}: {e}", file.display()))?;
            println!("wrote {}; then `just algorithms readme` and `just capabilities`", file.display());
        }
    }
    Ok(ExitCode::SUCCESS)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_scaffold_is_a_package_that_loads_and_passes_its_check() {
        let c = ScriptCapability::new(script::BUILTIN_PREFIX, "sum-to-n", &scaffold("e", "Sum to n")).unwrap();
        assert_eq!(c.descriptor().title, "Sum to n");
        assert_eq!(c.reference_output()["total"], 55);
    }

    #[test]
    fn a_readme_is_derived_from_the_script_and_names_every_interface() {
        let (name, source) = script::packages().iter().find(|(n, _)| *n == "euclid-gcd").expect("euclid-gcd ships");
        let c = ScriptCapability::new(script::BUILTIN_PREFIX, name, source).unwrap();
        let r = readme(&c);
        assert!(r.starts_with("---\n# Derived by"));
        assert!(r.contains("id: algoglyph.euclid-gcd"));
        assert!(r.contains("entry: euclid-gcd"));
        assert!(r.contains(&format!("digest: {}", cell::digest(source.as_bytes()))));
        assert!(r.contains("| `gcd` | 21 |"));
        for w in ["#/book/cell/algoglyph.euclid-gcd", "#/p/euclid-gcd", "euclid_gcd(", "algoglyph_euclid-gcd", "POST /capabilities/"] {
            assert!(r.contains(w), "the README names {w}");
        }
    }
}
