---
id: project.rhai-is-formatted
version: 1
kind: rule
title: Every Rhai file is formatted by the repository's formatter, which every editor of the site shares
description: One Rust module formats and analyses Rhai for the command line and, compiled to WebAssembly, for every Rhai editor of the site; a file that is not formatted is refused, and Lean proves that formatting changes only white space.
statement: Format Rhai only with crates/algoglyph-runtime/src/format.rs (`algoglyph fmt`, or Format in an editor); keep `algoglyph fmt --check` green over every .rhai file; give every editable Rhai editor the assistance of src/ide/rhai-assist.ts and every code block the highlighter of src/ide/highlighter.ts; and keep proofs/rhai-format.lean proved and the growth of the formatter's time measured.
status: active
class: blocking
depends_on: [project.lean-proofs@1, project.modules-take-hooks@1]
tags: [rhai, format, editor, highlighting, lean, benchmark]
---

# Rationale

The owner asked on 2026-12-25 for the highlighter, formatting and IDE to be taken as far as they go,
integrated, tested, benchmarked and proved (ADR 0040).

# Required behaviour

- A new Rhai editor passes `rhaiAssist(...)`; it does not bring its own error display or formatter.
- A new formatting rule comes with a unit test and leaves every script's compiled program the same.
- A tool that has something to prove gets `proofs/<tool>.lean`. The Lean gate finds it by its folder,
  and its header says what is not proved.

# Failure behaviour

A file that is not formatted fails `tests/fmt.rs` with its first differing line. An editor that shows
no error for a broken script, or does not format, fails the browser gate.

# Verification

`crates/algoglyph-cli/tests/fmt.rs`, the unit tests of `format.rs`, `node scripts/lean.mjs`,
`test/rhai-assist.test.ts`, the editor walk of `scripts/lib/audit-contract.mjs`.
