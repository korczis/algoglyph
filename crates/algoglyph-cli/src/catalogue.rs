//! What the gate needs of the catalogue: the ids a route may name. Validation stays with
//! `scripts/lib/catalogue.mjs` (`npm run catalogue -- --check`); this reads the same files by the
//! same conventions (ADR 0004): an entry's id is its file name, or its folder's name for an entry
//! in `algorithms/<id>/README.md` (ADR 0021), a taxonomy key is the path of node ids from the
//! root, a lab is an id of `labs.yaml`.

use std::collections::HashSet;
use std::fs;
use std::path::Path;

use serde_json::Value;

#[derive(Debug, Default)]
pub struct Model {
    pub entries: HashSet<String>,
    pub nodes: HashSet<String>,
    pub labs: HashSet<String>,
}

fn read_yaml(path: &Path) -> Result<Value, String> {
    let text = fs::read_to_string(path).map_err(|e| format!("{}: {e}", path.display()))?;
    crate::yaml::from_str(&text).map_err(|e| format!("{}: {e}", path.display()))
}

/// A YAML scalar as JavaScript's `String(x)` would print it.
fn scalar(value: &Value) -> String {
    match value {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        Value::Bool(b) => b.to_string(),
        _ => String::new(),
    }
}

fn walk(nodes: &Value, prefix: &str, out: &mut HashSet<String>) {
    let Value::Array(list) = nodes else { return };
    for node in list {
        if !node.is_object() {
            continue;
        }
        let id = node.get("id").map(scalar).unwrap_or_default();
        let key = if prefix.is_empty() {
            id
        } else {
            format!("{prefix}/{id}")
        };
        if let Some(children) = node.get("children") {
            walk(children, &key, out);
        }
        out.insert(key);
    }
}

fn is_id(s: &str) -> bool {
    let mut chars = s.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

pub fn load(root: &Path) -> Result<Model, String> {
    let dir = root.join("catalogue");
    let mut model = Model::default();
    let taxonomy = read_yaml(&dir.join("taxonomy.yaml"))?;
    walk(
        taxonomy.get("nodes").unwrap_or(&Value::Null),
        "",
        &mut model.nodes,
    );
    let labs = read_yaml(&dir.join("labs.yaml"))?;
    if let Some(Value::Array(list)) = labs.get("labs") {
        model.labs = list
            .iter()
            .filter_map(|l| l.get("id"))
            .map(scalar)
            .filter(|id| is_id(id))
            .collect();
    }
    let entries = dir.join("entries");
    let listing = fs::read_dir(&entries).map_err(|e| format!("{}: {e}", entries.display()))?;
    for item in listing.flatten() {
        let name = item.file_name().to_string_lossy().into_owned();
        if let Some(id) = name.strip_suffix(".md") {
            model.entries.insert(id.to_string());
        }
    }
    model.entries.extend(folder_entries(root));
    Ok(model)
}

/// The ids whose entry lives in the algorithm's own folder (ADR 0021): `algorithms/<id>/README.md`
/// when it is an entry, not a README derived whole (`folderEntries` in `scripts/lib/folders.mjs`).
fn folder_entries(root: &Path) -> Vec<String> {
    let Ok(listing) = fs::read_dir(root.join(crate::algorithms::ROOT)) else {
        return Vec::new();
    };
    listing
        .flatten()
        .filter(|d| d.path().is_dir())
        .filter(|d| {
            fs::read_to_string(d.path().join("README.md"))
                .is_ok_and(|text| crate::algorithms::is_entry(&text))
        })
        .map(|d| d.file_name().to_string_lossy().into_owned())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_entry_in_its_own_folder_is_an_entry_and_a_derived_readme_is_not() {
        let root = std::env::temp_dir().join(format!("algoglyph-catalogue-{}", std::process::id()));
        let write = |rel: &str, text: &str| {
            let path = root.join(rel);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, text).unwrap();
        };
        write(
            "algorithms/moved/README.md",
            "---\nid: moved\n---\n\n# Moved\n",
        );
        write(
            "algorithms/old/README.md",
            "---\n# Derived by `just algorithms readme`\n---\n",
        );
        write(
            "algorithms/bare/algorithm.rhai",
            "fn run(input) { input }\n",
        );
        write("algorithms/stray.md", "---\nid: stray\n---\n");
        assert_eq!(folder_entries(&root), vec!["moved".to_string()]);
        fs::remove_dir_all(&root).unwrap();
        assert!(
            folder_entries(&root).is_empty(),
            "no algorithms folder, no entries"
        );
    }

    #[test]
    fn the_model_is_read_from_the_yaml_and_a_malformed_file_is_named() {
        let root = std::env::temp_dir().join(format!("algoglyph-model-{}", std::process::id()));
        let write = |rel: &str, text: &str| {
            let path = root.join(rel);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, text).unwrap();
        };
        write(
            "catalogue/taxonomy.yaml",
            "nodes:\n  - id: a\n    children:\n      - id: b\n      - stray\n  - id: 7\n",
        );
        write(
            "catalogue/labs.yaml",
            "labs:\n  - id: maze\n  - id: Not An Id\n",
        );
        write("catalogue/entries/plate.md", "");
        let model = load(&root).unwrap();
        let set = |ids: &[&str]| ids.iter().map(|s| s.to_string()).collect::<HashSet<_>>();
        assert_eq!(model.nodes, set(&["a", "a/b", "7"]));
        assert_eq!(model.labs, set(&["maze"]));
        assert_eq!(model.entries, set(&["plate"]));

        write("catalogue/labs.yaml", "labs: [\n");
        let error = load(&root).unwrap_err();
        assert!(
            error.contains("labs.yaml: ") && error.contains("line 1"),
            "{error}"
        );
        fs::remove_dir_all(&root).unwrap();
    }
}
