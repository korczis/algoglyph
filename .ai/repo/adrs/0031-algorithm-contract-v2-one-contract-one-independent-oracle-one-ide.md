---
schema: adr/v1
id: adr-0031
kind: adr
title: "Algorithm Contract v2: one contract per algorithm, an independent oracle outside the editable Rhai, wired to the IDE"
status: accepted
date: 2026-12-10
tags:
  - contract
  - ide
  - rhai
  - lean
  - oracle
  - enforcement
provenance:
  origin: authored
---

# 31. Algorithm Contract v2

## Context

The owner, on 2026-12-10: one contract per algorithm (Rhai, Markdown, Lean, tests, pedagogy,
interactivity), enforced through the `.ai`/Majordomus schema and every front matter, a large part
of the UI generated from it, wired to an interactive in-browser Rhai IDE, so that an algorithm can
be tuned ad hoc, in real time, in the browser. A design proposal (AAC/v2) was pasted as input to
verify. Main already had `algorithms/<id>/algorithm.rhai` (`example`, `meta`, `run`, `check`), a derived
README, an optional `algorithm.lean`, the Rust/WASM lab, the IDE (`src/ide/`) and the rules
`project.algorithm-package` and `project.lean-proofs`.

What the proposal got right: the gap was real (the IDE ran the Rhai but the plate drew from a
separate TypeScript engine); `check()` lives in the editable script, so it cannot be the judge;
Lean proves a model, not the Rhai. What had to be corrected:

- It proposed six sources of truth. There is one authored source (the catalogue entry), one compiled
  artefact (`contract.json`), and the README stays derived.
- A new entry schema version (`algoglyph.entry/v3`) is not justified: the change is additive (two
  optional fields), every v2 entry stays valid, and a reader of v2 ignores nothing it needs. The
  `contract.version` integer carries the contract's own evolution. `entry.yaml` stays at v2.
- "Hot-reload" is not JIT. The edited Rhai is re-executed as an AST in the lab module on each run;
  the UI and docs say so.
- "The real visualisation reflects your edit" cannot hold for the p5 plate in this slice: the plate
  streams random searches from the shared TypeScript engine and has no seam for one traced run. The
  IDE draws the algorithm's own emitted trace through a registered adapter; driving the plate itself
  from a trace is a next slice, not claimed here.
- Lean in the browser is out of scope; the IDE shows what pinned CI proved.

## Decision

1. **Authored once, in the entry.** `catalogue/entries/<id>.md` carries `contract` (version, runtime
   mode, preconditions by validator id, oracle id, property ids, trace path and adapter id, formal
   relation to the Rhai, cases file) and `pedagogy.exercises` (broken variants as exact-once
   mutations with the properties they must violate), beside the existing objectives and
   misconceptions. `catalogue/schema/entry.yaml` gains a `registry` type: an id must resolve in
   `src/contract/registry.mjs`, or the entry is a schema error.
2. **The judge is outside the Rhai.** `src/contract/registry.mjs` holds the validators, properties,
   oracles and trace adapters, plain ES shared by Node and the browser. The oracle re-derives the
   answer (a linear scan, a replay of the trace) and names each violated property. The script's own
   `check()` is shown beside the verdict, labelled untrusted.
3. **`algorithms/<id>/cases.json`**: reference cases written apart from the script, checked against a
   linear scan by the gate and against the Rhai by the tests.
4. **`scripts/lib/contract.mjs` compiles `algorithms/<id>/contract.json`**: declarations, the digest of
   every source, the runtime crate version, the registry ids, the evidence and the epistemic
   statement, with a history of `{version, declarations digest}` that makes a version immutable.
   Changing declarations without raising `contract.version` is refused. The file is content-addressed
   by its own `digest`, is emitted into the build as `contracts/<id>.json` with an index, and is
   bundled for the IDE.
5. **Rule `project.algorithm-contract@1` (blocking)** depends on `project.algorithm-package@1`,
   `project.lean-proofs@1`, `project.derived-facts@1` and `project.no-fake-science@1`. Its validator
   is `scripts/contract.mjs`, run by `npm run verify`, `scripts/verify-all.sh` and CI, with
   `--negative-control` planting each defect on a copy: a missing `run()`, an unbumped change, an
   unknown validator, adapter, oracle or property id, a missing catalogue entry, a stale or authored
   README, a Lean `sorry`, a bridge claimed with no theorem, a case a linear scan contradicts, a stale
   `contract.json`, a rule that claims to be ENFORCED by a file that does not exist or that no gate
   runs. The checks that need the Rhai run (an always-true `check()` caught by the oracle) are in
   `test/contract.test.ts`; the browser ones in `scripts/lib/audit-contract.mjs`, whose pure judge is
   itself proven to refuse doctored observations (`test/contract-audit.test.ts`): a stale result
   shown as new, an edit that does not move the picture, an oracle that names nothing, an
   overclaiming Lean label.
6. **The IDE derives its panel from the contract** (`src/ide/contract-panel.ts`): controls from the
   package's own `example()`, preconditions, Run / Live (debounced) / Step (seek and replay of the
   emitted trace), the oracle's verdict by property, the epistemic status (`model-proved`,
   `conformance-tested`, `not-verified`), the broken variants and reference cases, the pedagogy and
   evidence, a maximisable panel (Escape restores) with its mode and probe in the URL, and a draft
   saved in `localStorage` only (`project.user-data-stays-local`). No app server.
7. **Epistemics.** The status shown is "implementation conformance-tested" when a fresh run passes
   the oracle, with "Lean proves the model, not this Rhai" while `relation_to_rhai` is `model-only`;
   `bridged` needs a theorem `rhai_refines_model` or the gate refuses it.

## Alternatives rejected

- A `v3` entry schema now: it would force a migration of 2100 entries for two optional fields.
- Validators written in Rhai: editable, so not independent.
- A parallel oracle and mutation machinery: the certified-answers work on another branch
  (`scripts/lib/mcp-certificates.mjs`) is the place to share mutants once its import-free core is on
  main; this slice's oracle is the registry's and is judged by its own negative controls.

## Consequences

- binary-search is the first contracted algorithm; `euclid-gcd` and `sort-tapestry` follow as data
  (an entry block, a `cases.json`, registry entries) with no change to the compiler, panel or gate.
- The contract is reachable over MCP and the API: the read-only `algoglyph.contract` capability
  (`crates/algoglyph-runtime/src/contract.rs`; the build embeds every `algorithms/*/contract.json`)
  lists the contracted algorithms and returns one compiled contract by id, on every interface the
  registry serves.
- Next slices: drive the p5 plate from the emitted trace; reuse the certified-answers mutants; a
  Lean bridge proof for one algorithm.
- A contract's registry ids are code: adding one is reviewed like code, with a test.
