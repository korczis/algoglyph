---
schema: knowledge/v1
id: random-comparator-shuffle-is-not-portable
kind: knowledge
class: lesson
title: "xs.sort(() => r() - 0.5) is not a portable shuffle: Node's V8 and Chromium's built different graphs from the same seed in 132 of 500 cases"
description: "Before writing any seeded generator, property test or reader-side digest whose input must be rebuilt in another JavaScript engine (Node and a browser, two browsers)."
status: verified
epistemics: observed
date: 2026-12-09
tags:
  - testing
  - determinism
  - webmcp
  - proof
about: "scripts/lib/mcp-certificates.mjs"
route: project
provenance:
  origin: authored
---

# A random comparator is not a shuffle

The WebMCP paper's property test built 500 seeded digraphs in the reader's browser and compared
the SHA-256 of all tool answers with the digest computed in Node. The topological-sort digest
differed. The generator hid a DAG's order with `perm.sort(() => r() - 0.5)`. A comparator that
ignores its arguments breaks the contract of `Array.prototype.sort`, so the order it yields
depends on the engine's sort, and on how many times and in what order the engine calls the
comparator. In Node's V8 and in Chromium 158's V8, 132 of the 500 seeds built different graphs.
The kernels were right on every one of them. The test input was what differed.

The fix is Fisher–Yates over the same seeded PRNG (`shuffle` in `scripts/lib/mcp-certificates.mjs`),
which consumes the generator identically everywhere. `test/mcp-certificates.test.ts` pins one
permutation and refuses any `sort(() => …)` in `src`, `scripts`, `test` and `examples` (rule
`project.mcp-answers-certified`).
