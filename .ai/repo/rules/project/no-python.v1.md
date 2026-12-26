---
id: project.no-python
version: 1
kind: rule
title: The repository runs no Python; its tooling is Rust and Rhai
description: No tracked script, workflow, recipe or source runs Python and no tracked file is a Python program, except one listed with its reason in config/derived-facts.yaml; new tooling is the algoglyph CLI (Rust) with checks and scripts in Rhai, and what the browser runs is wasm; the Rhai check tools/checks/no-python.rhai judges every change through the CLI's tests, which also hold each refused form.
statement: Write new tooling as a subcommand of the algoglyph CLI (crates/algoglyph-cli) or as a Rhai script it discovers, and what the browser computes as a kernel or a package it runs in wasm; never add a Python file or a line that runs Python; list an exception with its reason in config/derived-facts.yaml under the check no-python, and only for a program no gate, build or test runs.
status: active
class: blocking
depends_on: [project.derived-facts@1, project.verify-commands@1]
tags: [tooling, rust, rhai, python]
---

# Rationale

The owner asked for it on 2026-12-25, verbatim: "nenavidim python, chci vsude kde to je mozne
rhai/rust/wasm + full test bench lean coverage, enforced, always" (no Python; Rhai, Rust and wasm
wherever it is possible, with a full test bench and Lean coverage, enforced, always). The
repository already had a Rust CLI and an embedded script language; Python was a second runtime
that four places reached for out of habit, to serve a directory or to read one JSON field.

# Required behaviour

- A directory is served by `algoglyph serve <dir>`: it binds a free loopback port and prints the
  address it bound as its first line, so two jobs on one host never share a port.
- A JSON field in a shell step is read with `jq` or `gh --jq`.
- A check is a Rhai script in `tools/checks/`, found by its file name.
- No Python file stays, a reference generator included. Its output may stay as data that names where
  it came from. Asked on 2026-12-25 what to do with the last one (`numpy.py`, which wrote
  `fixtures/dsp-spectrum/numpy.txt`), the owner chose "Smazat, data nechat" (delete it, keep the
  data), knowing that the values cannot be generated again from the repository. The script is in the
  history at `0af877f8`.

# Failure behaviour

`node scripts/check-facts.mjs` (the pre-commit hook and CI) and `cargo test -p algoglyph-cli` fail
and name the file, the line and the text found. The CI job
that runs the CLI's tests is a `needs` of the deploy. `just facts-rs` gives the same answer at once.

# Verification

`crates/algoglyph-cli/tests/no_python.rs` runs the check over the repository, which must be clean,
and over one planted file for each refused form; prose that names the language must pass.
`test/derived-facts.test.ts` does the same for the Node gate, and
`crates/algoglyph-cli/tests/equivalence.rs` holds the two gates to the same findings.
`crates/algoglyph-cli/tests/serve.rs` holds the server to what the checks need of it.
