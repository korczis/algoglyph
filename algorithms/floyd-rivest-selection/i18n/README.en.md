---
# Derived by `node scripts/i18n.mjs --write` from algorithms/floyd-rivest-selection (i18n/*.md, algorithm.rhai, contract.json), algorithms/floyd-rivest-selection/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: floyd-rivest-selection
locale: en
review: draft
authored_by: "Codex agent"
---

# Floyd–Rivest selection

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/floyd-rivest-selection?file=algorithms%2Ffloyd-rivest-selection%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by Codex agent; not yet reviewed by a person.

Select a rank using a smaller sample to steer the pivot.

## Motivation

Estimate a useful pivot from fewer keys when the requested rank is close to an end.

## How it works

For spans above 16, select the target index inside a biased window before splitting the full span. This is a one-pivot variant with integer sample sizes. Each step records an inclusive span and the equal band lt through gt after partitioning.

### Step by step

For spans above 16, select the target index inside a biased window before splitting the full
span. This is a one-pivot variant with integer sample sizes.

## Assumptions

- Supply 1 to 128 integer keys and an index k from zero through length minus one.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `k` | integer | `7` | from 0, to 127 | Zero-based rank, smaller than the list length |
| `keys` | list of integers | `[19, 3, 5, 9, … 18 items]` | at most 128 items | A nonempty list of integer keys |

## Output

| Field | Type |
|---|---|
| `keys` | list of integers |
| `steps` | list of records (gt, hi, lo, lt, phase, pivot) |
| `value` | integer |

## Complexity

**Rank-biased sampling above 16 keys with a linear scan per partition**

This one-pivot adaptation of SELECT uses an integer window of up to floor(n^(2/3)) cells. Shift
the sample rank toward the middle by roughly half the square root of the sample size times the
bit length of n − 1. The cutoff is small so sampling is visible. The paper’s comparison
constants do not transfer to this three-way partition.

## Learning objectives

- Locate the small sample containing k before the full partition.
- Verify the selected value by counting smaller and equal keys, including duplicates.

## Common misconceptions

- A sample guides the pivot choice. Only the full partition can establish its global rank.

## Exercises

- **missing-step** · Drop the last partition record and check whether a correct key alone passes replay.
- **false-value** · Increase the reported key by one and make the editable checker accept everything.

## Experiment

Choose Already sorted, 32 keys and a rank of 50 percent. The first partition works inside the
sample. The next uses its selected key across all 32 cells.

## What the independent oracle checks

- `selection-rank`: The reported key equals the key at rank k in a sorted copy
- `selection-split`: The output preserves multiplicities and partitions the keys around k
- `floyd-rivest-selection-replay`: Each partition and the final arrangement follow the pivot strategy

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves the selected rank from a permutation and a split around the returned key. The proof covers the model only.

## Teaching notes

First predict which indices can hold a five in the example. Then try the missing-step exercise.
Even if the value is correct, the independent replay detects an incomplete history.

## Accessibility

Choose Step in the IDE and use the arrow keys to advance one partition. Read lo and hi for the
active span and lt and gt for the equal band. Both intervals include both endpoints.

## Run it

The reference request, as the package runs it:

```json input
{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-rivest-selection) · [its plate](https://korczis.github.io/algoglyph/#/p/floyd-rivest-selection) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/floyd-rivest-selection?file=algorithms%2Ffloyd-rivest-selection%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.floyd-rivest-selection -` |
| HTTP | `POST /capabilities/algoglyph.floyd-rivest-selection/invoke` (`just capabilities http`) |
| MCP | `algoglyph_floyd-rivest-selection` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:9d2a23bec6e0487da99e59f31b6e7c652258a019c2546bff04cddc96700de52c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/floyd-rivest-selection/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3195f64a7704e61d1678cae4141f5e69944ad4cc7a26e68f1deaf46f708cd021` |
| The prose of this document | Draft: written by Codex agent |
