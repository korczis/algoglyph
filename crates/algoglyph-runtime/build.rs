//! Finds the algorithm packages: every `algorithms/<name>/algorithm.rhai` at the repository root
//! is one, by its path alone (nothing lists them). Writes `algorithm_packages.rs`, a slice of
//! `(name, source)` sorted by name, each source embedded with `include_str!` by absolute path, so
//! adding a package never edits a shared file. `Registry::builtin` registers them; one
//! that does not load is refused by name when it is first asked for.
use std::env;
use std::fs;
use std::path::PathBuf;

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
