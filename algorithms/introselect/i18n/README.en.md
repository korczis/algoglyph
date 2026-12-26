---
# Derived by `node scripts/i18n.mjs --write` from algorithms/introselect (i18n/*.md, algorithm.rhai, contract.json), algorithms/introselect/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: introselect
locale: en
review: draft
authored_by: "Codex agent"
---

# Introselect

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/introselect?file=algorithms%2Fintroselect%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by Codex agent; not yet reviewed by a person.

Start with quickselect and switch pivots when scans get expensive.

## Motivation

Limit the cost of choosing a cheap pivot repeatedly on a badly ordered input.

## How it works

Each quick partition spends its span from a budget of twice the input length. Before overspending, switch to median of medians for the remaining work. Each step records an inclusive span and the equal band lt through gt after partitioning.

### Step by step

Each quick partition spends its span from a budget of twice the input length. Before
overspending, switch to median of medians for the remaining work.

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

**O(n) worst case with a cumulative scan budget**

Quickselect spends at most twice the original length in scanned keys. A scan that would exceed
this allowance switches permanently to median of medians. That selection costs linear work in
the remaining length.

## Learning objectives

- Predict the switch by adding the lengths of the active ranges.
- Verify the selected value by counting smaller and equal keys, including duplicates.

## Common misconceptions

- A logarithmic depth limit can spend linear work at each level before the fallback.

## Exercises

- **missing-step** · Drop the last partition record and check whether a correct key alone passes replay.
- **false-value** · Increase the reported key by one and make the editable checker accept everything.

## Experiment

Choose Already sorted, 32 keys and a rank of 50 percent. The first scans cost 32 and 31 keys.
The next span exceeds the one remaining credit.

## What the independent oracle checks

- `selection-rank`: The reported key equals the key at rank k in a sorted copy
- `selection-split`: The output preserves multiplicities and partitions the keys around k
- `introselect-replay`: Each partition and the final arrangement follow the pivot strategy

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.introselect) · [its plate](https://korczis.github.io/algoglyph/#/p/introselect) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/introselect?file=algorithms%2Fintroselect%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.introselect -` |
| HTTP | `POST /capabilities/algoglyph.introselect/invoke` (`just capabilities http`) |
| MCP | `algoglyph_introselect` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e379bef69e78952a3460ec6b36f1b9b136b0ee5530e9eed009bfa00e01b9c71a` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/introselect/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:7d5f965e8bcdbc21de031c5f2e3814a5df889a629504378f00b6fb39881509ab` |
| The prose of this document | Draft: written by Codex agent |
