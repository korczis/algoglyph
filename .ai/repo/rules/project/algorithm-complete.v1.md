---
id: project.algorithm-complete
version: 1
kind: rule
title: An algorithm is complete, or it is on a list that only shrinks
description: A live algorithm has tests, a Rhai package whose every statement line its own requests run and whose check judges every field of the result, a Lean theorem with no open goal, a compiled contract, documentation in both languages and benchmarks; what the older ones still owe is listed per algorithm and may only shrink.
statement: Bring a new algorithm in whole (tests/, algorithm.rhai, tests/requests.json for the lines its examples and cases do not reach, algorithm.lean, contract.json, i18n/, benches/), never add an entry to the owed list of config/algorithm-completeness.yaml, exempt a part only with a written reason that is true, reach a line with a request or delete it before calling it unreachable, and keep `node scripts/algo.mjs complete` and its `--negative-control` green.
status: active
class: blocking
depends_on: [project.algorithm-folder@1, project.algorithm-package@1, project.lean-proofs@1, project.algorithm-contract@1, project.bilingual-algorithm-docs@1, project.no-fake-science@1]
tags: [coverage, tests, lean, rhai, benchmarks, ratchet]
---

# Rationale

The owner, 2026-12-26, verbatim: "systematicky pokryj vsechny algoritmy 100 % test coverage, benchee
benchmarks, lean4, docs + rhai / enforce from now on" (ADR 0042).

# Required behaviour

- **Every line runs.** `crates/algoglyph-rhai-coverage` runs a package on its `example()`, its
  `meta().examples`, `cases.json` and `tests/requests.json`. A line none of them reaches gets a request
  there, or a lie `check` must refuse, or is deleted as dead. `unreachable` is for a safeguard a theorem
  rules out, with the reason; one that is reached is refused.
- **The check judges.** The tool changes one place of a right result at a time. A field about which
  `check` accepts every such lie is not judged, and the algorithm owes `judged`.
- **Benchmarks run.** `bench('<id>')` times the package on each example and the plate. CI shows that every
  one runs; no gate compares a time.
- **The list only shrinks.** `just algo complete --write` takes out what is there now and adds nothing.

# Failure behaviour

An algorithm the list does not name and that lacks a part, a part listed that is no longer owed, an
exemption without a reason or no longer needed, and a request or lie that does not hold each exit 1.

# Verification

`node scripts/algo.mjs complete`, `node scripts/algo.mjs complete --negative-control`,
`cargo test -p algoglyph-rhai-coverage`, `node scripts/algo.mjs bench --all --smoke`,
`test/algo-complete.test.ts`, `test/bench-harness.test.ts`.
