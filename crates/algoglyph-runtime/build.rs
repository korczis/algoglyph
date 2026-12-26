//! Finds the algorithm packages: every `algorithms/<name>/algorithm.rhai` at the repository root
//! is one, by its path alone (nothing lists them). Writes `algorithm_packages.rs`, a slice of
//! `(name, source)` sorted by name, each source embedded with `include_str!` by absolute path, so
//! adding a package never edits a shared file. `Registry::builtin` registers them; one
//! that does not load is refused by name when it is first asked for.
//!
//! It also embeds what each package's examples were seen to answer: the output schema that
//! `public/capabilities.json` records, for every package whose source still has the digest
//! recorded beside it (`recorded_outputs.rs`). Listing the tools then runs no example.
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;
use sha2::{Digest, Sha256};

/// The output schema recorded for each package of `found`, as JSON text. A package that is not in
/// the manifest, or whose source changed since, has none: it runs its examples when it loads.
fn recorded(manifest: &Path, found: &[(String, PathBuf)]) -> Vec<(String, String)> {
    let text = fs::read_to_string(manifest).unwrap_or_default();
    let manifest: Value = serde_json::from_str(&text).unwrap_or_default();
    let capabilities = manifest["capabilities"].as_array().cloned().unwrap_or_default();
    let of = |name: &str, digest: &str| {
        let is = |c: &&Value| {
            let origin = &c["cell"]["origin"];
            origin["kind"] == "rhai" && origin["package"] == name && origin["digest"] == digest
        };
        capabilities.iter().find(is).map(|c| c["output_schema"].to_string())
    };
    let mut out = Vec::new();
    for (name, file) in found {
        let source = fs::read(file).expect("a package reads");
        let hex: String = Sha256::digest(&source).iter().map(|b| format!("{b:02x}")).collect();
        if let Some(schema) = of(name, &format!("sha256:{hex}")) {
            out.push((name.clone(), schema));
        }
    }
    out
}

fn main() {
    let manifest = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let root = manifest.join("../../algorithms");
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed={}", root.display());
    let mut found: Vec<(String, PathBuf)> = Vec::new();
    if let Ok(dirs) = fs::read_dir(&root) {
        for d in dirs.flatten() {
            let file = d.path().join("algorithm.rhai");
            if file.is_file() {
                println!("cargo:rerun-if-changed={}", d.path().display());
                println!("cargo:rerun-if-changed={}", file.display());
                let name = d.file_name().to_string_lossy().into_owned();
                found.push((name, file.canonicalize().expect("a package path resolves")));
            }
        }
    }
    found.sort();
    let mut out = String::from("&[\n");
    for (name, file) in &found {
        out.push_str(&format!("    ({name:?}, include_str!({:?})),\n", file.display().to_string()));
    }
    out.push(']');
    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR"));
    fs::write(out_dir.join("algorithm_packages.rs"), out).expect("OUT_DIR is writable");

    // the manifest is this crate's own export (`just capabilities`), which never reads what is
    // recorded here (Registry::computed), so a stale record cannot vouch for itself
    let exported = manifest.join("../../public/capabilities.json");
    println!("cargo:rerun-if-changed={}", exported.display());
    let mut out = String::from("&[\n");
    for (name, schema) in recorded(&exported, &found) {
        out.push_str(&format!("    ({name:?}, {schema:?}),\n"));
    }
    out.push(']');
    fs::write(out_dir.join("recorded_outputs.rs"), out).expect("OUT_DIR is writable");

    // the compiled contracts (scripts/contract.mjs): every `algorithms/<name>/contract.json`, found
    // by its path, embedded the same way, for the `algoglyph.contract` capability
    let mut contracts: Vec<(String, PathBuf)> = Vec::new();
    if let Ok(dirs) = fs::read_dir(&root) {
        for d in dirs.flatten() {
            let file = d.path().join("contract.json");
            if file.is_file() {
                println!("cargo:rerun-if-changed={}", file.display());
                contracts.push((d.file_name().to_string_lossy().into_owned(), file.canonicalize().expect("a contract path resolves")));
            }
        }
    }
    contracts.sort();
    let mut out = String::from("&[\n");
    for (name, file) in &contracts {
        out.push_str(&format!("    ({name:?}, include_str!({:?})),\n", file.display().to_string()));
    }
    out.push(']');
    fs::write(out_dir.join("algorithm_contracts.rs"), out).expect("OUT_DIR is writable");
}
