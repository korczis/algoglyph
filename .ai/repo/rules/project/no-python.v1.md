---
id: project.no-python
version: 1
kind: rule
title: No Python; algorithms are Rust, packages are Rhai, the browser runs WASM
description: The repository holds no Python file, and no script, workflow or recipe starts Python.
statement: Write no Python. An algorithm is a Rust kernel or a Rhai package with its Lean proof, cases, tests and benchmark; the browser runs the kernels as WASM; the build and the browser checks are the Node scripts that exist. Keep crates/algoglyph-cli/tests/no_python.rs green.
status: active
class: blocking
depends_on: []
tags: [language, rust, rhai, wasm, lean]
x-majordomus:
  reviewed_because: the Rust test refuses a Python file and a line that starts Python; a reviewer judges where a new tool belongs
---

# Rationale

The owner on 2026-12-25, verbatim: "nenavidim python, chci vsude kde to je mozne rhai/rust/wasm +
full test bench lean coverage, enforced, always".

# Required behaviour

- Refused: `*.py`, `*.pyi`, `*.ipynb`, `pyproject.toml`, `requirements.txt`, a line of code that starts
  `python` or `pip`, and the action that installs Python. A text may quote Python.
- A reference made once by another implementation stays as recorded data with its version and hash
  (`fixtures/dsp-spectrum/numpy.txt`); the program that made it is not kept.
- A check that needs the built site served uses `scripts/serve-dist.mjs`.

# How it is checked

`cargo test -p algoglyph-cli --test no_python`, part of the workspace tests CI runs on every change.
