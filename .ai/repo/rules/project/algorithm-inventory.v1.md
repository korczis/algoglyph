---
id: project.algorithm-inventory
version: 1
kind: rule
title: Every algorithm-like entity is inventoried by script, each dimension real, partial, missing or not applicable, and legacy debt stays visible
description: scripts/inventory.mjs derives, from files only, the status of every package and every catalogue entry on independent dimensions (catalogue, rhai, runtime-checker, contract, lean, tests, pedagogy, doc-en, doc-cs, trace, visualization, smart-cell, wasm, mcp); the committed inventory, the migration ledger and the frozen baseline must match the tree; a partial or not-applicable status carries its reason.
statement: Never hand-type an algorithm's status, coverage or proof level; docs/evidence/inventory.json and migration-ledger.json are trunk-owned (rule project.trunk-derived, ADR 0035): every CI build regenerates them before this gate, a package pull request never carries them, and a derive pull request (npm run derive) refreshes main's copies; never rewrite inventory-baseline.json (it is the before-snapshot); never remove a legacy entry from the ledger by exclusion, only by migrating it; never sum the dimensions into one percentage.
status: active
class: blocking
depends_on: [project.algorithm-contract@1, project.algorithm-package@1, project.derived-facts@1]
tags: [inventory, ledger, coverage, derived, migration]
---

# Rationale

ADR 0032. The universal contract migrates 2100 catalogue entries; 35 are Rhai packages. Without a
derived inventory, progress is a claim. Each dimension has its own denominator, so "CS coverage"
is packages with a CS file over packages, never blended with proof or test counts.

# Required behaviour

- The inventory is a pure function of the tree; a status is `real` only when the evidence exists
  and says what the dimension claims, `partial` and `n/a` carry a reason, `missing` is visible debt.
- `lean` is structural here (definitions, theorems, bridge theorem, shortcuts); whether the file
  compiles is the Lean gate's verdict (`project.lean-proofs`), never inferred by the inventory.
- The ledger lists, per package, the dimensions that block `migrated`, and every live entry that
  still has no Rhai package.

# Failure behaviour

`node scripts/inventory.mjs` exits 1 naming each stale file (in CI the build has just written them, so on a pull request it judges the statuses; on main the trunk check of rule project.trunk-derived judges staleness), status without reason, and a missing
baseline. `--negative-control` plants each defect and requires its refusal. ENFORCED by `scripts/inventory.mjs`.

# Verification

`node scripts/inventory.mjs` and `--negative-control` in `npm run verify` and CI;
`npx vitest run test/inventory.test.ts`.
