---
id: project.lean-proofs-are-reviewed
version: 1
kind: rule
title: Another vendor's model reads every proof before it lands
description: A Lean proof that a change adds or edits carries a record of an independent review of exactly that text, by a model of another vendor than its author's, with the verdict STRONG.
statement: Before landing a new or edited Lean proof, algorithms/<id>/algorithm.lean or any .lean file under proofs/, have a model of another vendor judge it with .ai/repo/prompts/review-lean-proof.md, check each finding against the engine and the page, repair what holds, write the record beside the proof for the final text, never edit a verdict, and keep `node scripts/lean-review.mjs --base <trunk>` and its `--negative-control` green.
status: active
class: blocking
depends_on: [project.lean-proofs@1, project.no-fake-science@1]
tags: [lean, proofs, review]
---

# Rationale

The compiler accepts a theorem that says nothing about the algorithm. The owner, 2026-12-27: "ne nejaky
povrchni lean, vzdy se hezky pocradis ostatnimi peerws/nodes/llms/ais aby to byl skutecne silny a
vsepokryvajici lean". The first reviews the same day found proofs of a simplified model, headers that
said more than their theorems, and page texts the engine's own runs contradict. Every one of those
proofs compiled.

# Required behaviour

- **The record lies beside its proof**: `proof-review.yaml` in the folder of `algorithms/<id>/algorithm.lean`
  or `proofs/<subject>/proof.lean`, and `proofs/<tool>.proof-review.yaml` for `proofs/<tool>.lean`. An
  algorithm's `cases.lean` has none: `scripts/contract.mjs` derives it from the reference cases.
- **The record** has `proof` (the SHA-256 of the proof's file), `author` and `reviewer` (each
  `vendor/model`), `reviewed` (a date), `verdict`, `says` (what the reviewer found the main theorem to
  state) and `open` (each point not taken, with `point` and `why`).
- **STRONG lands.** After WEAK or HOLLOW the proof is strengthened and read again.
- **The reviewer can be wrong.** A finding is checked before anything is changed for it. One that does
  not hold goes under `open` with the reason.
- **An edit needs a new reading**, a header's edit too: overstated headers are a common finding.

# Not covered

The gate sees that a record exists and fits the text. It cannot see that the review took place, so an
invented record is a false claim (`project.no-fake-science`). A proof that no change touches is not asked
for a record.

# Verification

`node scripts/lean-review.mjs --base HEAD^1`, `node scripts/lean-review.mjs --negative-control`,
`test/lean-review.test.ts`; the CI job "Lean 4 proofs".
