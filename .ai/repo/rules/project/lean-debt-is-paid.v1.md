---
id: project.lean-debt-is-paid
version: 1
kind: rule
title: Whoever changes an algorithm that owes a Lean proof brings the proof
description: The list of algorithms without a proof may only shrink, and a change to the method or the plate of one that is on it is refused until the same change proves it.
statement: Bring algorithms/<id>/algorithm.lean in the change that touches algorithm.rhai, cases.json or plate/ of an algorithm that config/algorithm-completeness.yaml lists as owing `lean`, never put an algorithm on that list, prove a property the page claims rather than a theorem that only satisfies the gate, and keep `node scripts/lean-debt.mjs --base <trunk>` and its `--negative-control` green.
status: active
class: blocking
depends_on: [project.algorithm-complete@1, project.lean-proofs@1, project.no-fake-science@1]
tags: [lean, proofs, ratchet]
---

# Rationale

On 2026-12-27 most live algorithms had no `algorithm.lean`, `pathfinding-compare` among them.
`project.algorithm-complete` refused a new algorithm without a proof and listed the older ones, but
nothing ever asked for theirs. The owner the same day: "toto je critical fuck-up, must be immediately
fixed, deployed and prevented in future".

# Required behaviour

- **A change pays.** Touching the method (`algorithm.rhai`, `cases.json`) or the plate (`plate/`) of a
  listed algorithm needs its proof in the same change. Derived files do not count as a change.
- **The proof says something.** It states what the page claims (an order, an optimum, a bound, a
  conserved quantity). A trivial theorem written to leave the list is a defect the gate cannot see and
  a reviewer refuses (`project.no-fake-science`).

# Not covered

A change to an engine outside the algorithm's folder (`crates/`, `src/kernels/`) is not seen, and an
algorithm nobody touches keeps its debt: the plan's `IR-*` issues pay those.

# Verification

`node scripts/lean-debt.mjs --base HEAD^1`, `node scripts/lean-debt.mjs --negative-control`,
`test/lean-debt.test.ts`; the CI job "Lean 4 proofs".
