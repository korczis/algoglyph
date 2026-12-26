---
# Derived by `node scripts/i18n.mjs --write` from algorithms/median-of-medians (i18n/*.md, algorithm.rhai, contract.json), algorithms/median-of-medians/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: median-of-medians
locale: en
review: draft
authored_by: "Codex agent"
---

# Median of medians

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/median-of-medians?file=algorithms%2Fmedian-of-medians%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by Codex agent; not yet reviewed by a person.

Select a rank with a pivot chosen from groups of five.

## Motivation

Find a percentile even when the input order is chosen to defeat quickselect.

## How it works

Order each group by adjacent exchanges and collect its lower median. Recursively select the middle of that prefix, then partition around it. Each step records an inclusive span and the equal band lt through gt after partitioning.

### Step by step

Order each group by adjacent exchanges and collect its lower median. Recursively select the
middle of that prefix, then partition around it.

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

**O(n) worst case with groups of five**

At least half the full groups on each side contribute three keys on that side, up to rounding
and one incomplete group. The recursive sizes are at most n/5 and 7n/10 plus constants. Their
sum contracts, so linear work per level gives a linear total.

## Learning objectives

- Track each lower median into the front of the active range and find the pivot in that prefix.
- Verify the selected value by counting smaller and equal keys, including duplicates.

## Common misconceptions

- The median of the medians need not be the median of the original list.

## Exercises

- **missing-step** · Drop the last partition record and check whether a correct key alone passes replay.
- **false-value** · Increase the reported key by one and make the editable checker accept everything.

## Experiment

Choose Already sorted, 32 keys and a rank of 50 percent. Compare the small ranges used to
collect medians with the wider partition they prepare.

## What the independent oracle checks

- `selection-rank`: The reported key equals the key at rank k in a sorted copy
- `selection-split`: The output preserves multiplicities and partitions the keys around k
- `median-of-medians-replay`: Each partition and the final arrangement follow the pivot strategy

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.median-of-medians) · [its plate](https://korczis.github.io/algoglyph/#/p/median-of-medians) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/median-of-medians?file=algorithms%2Fmedian-of-medians%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.median-of-medians -` |
| HTTP | `POST /capabilities/algoglyph.median-of-medians/invoke` (`just capabilities http`) |
| MCP | `algoglyph_median-of-medians` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:f92bf2d8eb72e3be9a9689a50623819bcadb5ea01fdb4fef0810f36a44234e8b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/median-of-medians/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:df95e69bd56d51b3f34d2868b4e36ba5bafd8f5f7f7db0184611145cf99b3518` |
| The prose of this document | Draft: written by Codex agent |
