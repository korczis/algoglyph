---
schema: adr/v1
id: adr-0042
kind: adr
title: An algorithm is complete, or it is on a list that only shrinks
status: accepted
date: 2026-12-26
tags:
  - coverage
  - tests
  - lean
  - rhai
  - benchmarks
provenance:
  origin: authored
---

# 42. An algorithm is complete, or it is on a list that only shrinks

## Context

The owner asked on 2026-12-26 for every algorithm to have full test coverage, Benchee benchmarks, a
Lean 4 proof, documentation and a Rhai package, enforced from then on. Each part had a gate of its own
(folders, contracts, proofs, papers), and none said what one algorithm still lacks. Nothing measured
which lines of a Rhai package its tests run, or whether its `check` notices a wrong answer. Benchmarks
existed for some folders, with a median and a minimum only.

## Decision

- One verb, `just algo complete`, reads the eight parts of every live algorithm from the repository:
  `tests`, `rhai`, `lines`, `judged`, `lean`, `contract`, `docs`, `bench`.
- `config/algorithm-completeness.yaml` lists what the existing algorithms owe. It only shrinks.
- Line coverage is measured by running the script under Rhai's debugger. That needs Rhai features the
  runtime must not carry, so it is a crate of its own that nothing shipped depends on.
- `judged` is a mutation test: a right result with one place changed must be refused at least once for
  every field.
- "Benchee" is read as its statistics, not as Elixir: a warm-up, samples for a fixed time, calls per
  second, average, deviation, median, 99th percentile and extremes. The repository gains no Elixir.
- What is timed is derived from the registry and the plate, so an algorithm cannot be left out.

## Consequences

- A new algorithm arrives whole or not at all.
- The first list is long. `just algo complete` prints how many algorithms owe each part.
- TypeScript plates are held by the changed-line gate (`scripts/coverage.mjs`), not by this one.
- A benchmark's numbers depend on the machine; they are printed and never compared by a gate.
