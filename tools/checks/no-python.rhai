// no-python: a Python file, or a line that runs Python. The repository's tooling is Rust, Rhai and
// what the browser runs (rule project.no-python); a static server is `algoglyph serve`, a JSON field
// is read with `gh --jq` or `jq`.
//
// A check of the algoglyph CLI, discovered by its file name (see plate-number.rhai). It judges what
// can run something: scripts, workflows, recipes and sources. Prose may name the language.

fn check(file) {
    let name = file.path.split("/").pop();
    if [".py", ".pyi", ".ipynb"].some(|end| file.path.ends_with(end)) || name in ["pyproject.toml", "requirements.txt"] {
        return [#{ line: 1, text: file.path }];
    }
    if file.path.ends_with(".md") || file.path.ends_with(".html") || file.path.ends_with(".json") {
        return [];
    }
    let pattern = `^#!.*\bpython[\d.]*|\bpython[23]?(?:\.\d+)?\s+(?:-|\S+\.py\b)|\b(?:pip3?|uv|uvx|pipx)\s+(?:run|install|sync)\b|\bactions/setup-python\b|\b(?:spawn|exec\w*|spawnSync)\(\s*['"]python`;
    let found = [];
    for line in file.lines {
        for m in find_all(line.text, pattern, "gi") {
            found.push(#{ line: line.number, text: m.text });
        }
    }
    found
}
