---
schema: adr/v1
id: adr-0040
kind: adr
title: One Rhai formatter and analyser, in Rust, for the command line and every editor
status: accepted
date: 2026-12-25
tags:
  - rhai
  - editor
  - wasm
  - lean
provenance:
  origin: authored
---

# 40. One Rhai formatter and analyser, in Rust, for the command line and every editor

## Context

The site has three places to write Rhai: the IDE, the hooks and the livebook. Each found an error only
by running the script, none could format, and the papers showed code without colours. The highlighter
gave every function call the class of a variable, so the colour meant for functions never appeared.

## Decision

1. **One module, `algoglyph_runtime::format`.** `algoglyph fmt` calls it natively. The lab module, which
   the site already loads to run scripts, answers `analyse` with the first error, the functions with
   their comments, and the formatted text. Nothing new is downloaded.
2. **The formatter changes white space only:** indentation from the brackets, single blank lines, no
   white space at a line's end. It does not move code between lines or change the spaces inside one.
3. **It is proved.** `proofs/rhai-format.lean` shows, for every rule of indentation, that the other
   characters and the lines that hold code stay the same. Tests compare each script's compiled program
   before and after. `proofs/` is a new root of the Lean gate, for tools that are no algorithm.
4. **One highlighter** for editors, code blocks and papers, so a listing looks as it does in the IDE.

## Rejected

- **A formatter in TypeScript:** the command line and the page would disagree sooner or later.
- **A full pretty-printer:** Rhai's syntax tree drops comments, and a printer that loses one is worse
  than none.
- **A language server:** it needs a process, and the lab already holds the compiler.

## Consequences

- An unfinished script is not formatted; the editor shows its error instead.
- The livebook starts one more worker, the first time a reader enters a cell.
