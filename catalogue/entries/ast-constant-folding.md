---
id: ast-constant-folding
title: Multi-pass constant folding and dead code removal
taxonomy: foundations/recursion
status: planned
engine: tree
schema: algoglyph.entry/v2
tags:
  - compilers
  - constant-folding
  - dead-code
  - syntax-tree
---

Shrinks a syntax tree by propagating constants, evaluating operators on constant operands and pruning branches that cannot run, repeating passes until nothing changes.

Reference to start from: The Rhai Book, Script Optimization. <https://rhai.rs/book/engine/optimize/index.html>

Before the page is built, read what is still open about this source in docs/evidence/security-wing-sources.md.
