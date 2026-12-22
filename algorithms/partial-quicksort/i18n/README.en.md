---
# Derived by `node scripts/i18n.mjs --write` from algorithms/partial-quicksort (i18n/*.md, algorithm.rhai, contract.json), algorithms/partial-quicksort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: partial-quicksort
locale: en
review: draft
authored_by: "Codex agent"
---

# Partial quicksort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/partial-quicksort?file=algorithms%2Fpartial-quicksort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by Codex agent; not yet reviewed by a person.

Order the smallest k + 1 keys and leave the larger suffix unconstrained.

## Motivation

Display the cheapest offers in order without ordering the entire tail.

## How it works

Split around the middle cell. Visit the left side first and skip every right side starting past k. At the final rank the entire array is ordered. Each step records an inclusive span and the equal band lt through gt after partitioning.

### Step by step

Split around the middle cell. Visit the left side first and skip every right side starting past
k. At the final rank the entire array is ordered.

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

**O(n²) worst case with a fixed middle-cell pivot**

Choose the middle cell as pivot. Order the left part and visit the right part only if it still
intersects indices zero through k. Unbalanced partitions can repeatedly scan almost the entire
range. With many ties, a single band can settle several output cells.

## Learning objectives

- Decide which side can be skipped once the equal band crosses the requested cutoff.
- Verify the selected value by counting smaller and equal keys, including duplicates.

## Common misconceptions

- Placing the key at k alone does not order the smaller keys.

## Exercises

- **missing-step** · Drop the last partition record and check whether a correct key alone passes replay.
- **false-value** · Increase the reported key by one and make the editable checker accept everything.

## Experiment

Choose Already sorted, 32 keys and a rank of 50 percent. Move the rank from the middle to the
last key and compare how many right subarrays are visited.

## What the independent oracle checks

- `selection-rank`: The reported key equals the key at rank k in a sorted copy
- `selection-split`: The output preserves multiplicities and partitions the keys around k
- `selection-prefix`: Every key through k is in its final sorted position
- `partial-quicksort-replay`: Each partition and the final arrangement follow the pivot strategy

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves the sorted prefix from a permutation and an ordered split. The proof covers the model only.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.partial-quicksort) · [its plate](https://korczis.github.io/algoglyph/#/p/partial-quicksort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/partial-quicksort?file=algorithms%2Fpartial-quicksort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.partial-quicksort -` |
| HTTP | `POST /capabilities/algoglyph.partial-quicksort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_partial-quicksort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:ec16ca3dc542300984acc57a2c4981d26248cea55de37205199a1c8c119b9970` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/partial-quicksort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:0ef09e114510f7ebb2d1f490b8a05187484a608d16d40fa49eb48b7c34c7ebad` |
| The prose of this document | Draft: written by Codex agent |
