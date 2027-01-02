---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bin-packing (i18n/*.md, algorithm.rhai, contract.json), algorithms/bin-packing/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bin-packing
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# First fit decreasing

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bin-packing?file=algorithms%2Fbin-packing%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Integer item sizes packed into bins of one capacity by first fit decreasing, as on the plate: sort the items largest first (a stable merge sort, ties in arrival order), then put each into the earliest open bin it fits, opening a new bin when none has room.

## Motivation

Parcels into vans, virtual machines onto servers, files onto disks, cuts from stock lengths: each is
items of given sizes packed into containers of one capacity, as few containers as possible. Finding
the fewest is NP-hard, so practice runs heuristics with proven guarantees. First fit decreasing is
the classic one: sort the items largest first and put each into the first bin with room. It is never
worse than 11/9 of the optimum plus a constant, and it is fast enough to run on every order.

## How it works

`assignment[k]` is the bin of item k in arrival order and `loads` each bin's total. `placements` replays the run in placement order: one fit test per open bin examined, so an item that goes into bin b took a test for each of bins 0 to b and one that opens a bin took as many as were open. `compares` counts the sort's size comparisons and `lower_bound` is ⌈Σ size / capacity⌉, which no packing beats.

### Step by step

1. Sort the item indices by size, largest first, keeping arrival order on ties (a stable merge sort).
2. Take the items in that order.
3. Scan the open bins from the first; the first one with room for the item takes it.
4. If no open bin has room, open a new bin for the item.
5. Report each item's bin, every bin's load, and the lower bound.

```math
B = \left\lceil \frac{\sum_i s_i}{C} \right\rceil
```

The lower bound B is the sum of the sizes s over the capacity C, rounded up.

## Assumptions

- capacity is an integer from 1 to 1,000,000, the package's declared bound.
- sizes is a list of at most 512 integers, each from 1 to the capacity.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `capacity` | integer | `10` | from 1, to 1000000 | the capacity of every bin |
| `sizes` | list of integers | `[6, 5, 5, 4, … 10 items]` | at most 512 items | the item sizes in arrival order, integers from 1 to the capacity |

## Output

| Field | Type |
|---|---|
| `assignment` | list of integers |
| `bins` | integer |
| `compares` | integer |
| `loads` | list of integers |
| `lower_bound` | integer |
| `placements` | list of records (bin, item, opened, size, tests) |
| `tests` | integer |

## Complexity

**next fit O(n); first fit O(n · bins) as scanned here, O(n log n) with a tournament tree; first fit decreasing adds an O(n log n) sort**

The sort makes O(n log n) comparisons, counted in `compares`. The scan as written examines up to
every open bin per item, O(n · bins) fit tests in the worst case, counted in `tests`; a tournament tree
over the free space would find the first bin that fits in O(log n). The lower bound costs one sum and
says how far from the optimum the packing can at most be.

## Learning objectives

- Pack the same items by next fit, which keeps only its newest bin open, first fit, which uses the earliest bin the item fits, and first fit decreasing, which sorts the items largest first and then runs first fit.
- Explain why halves and crumbs cost next fit nearly twice the bins of first fit decreasing, since every half-full bin takes one crumb and then refuses the next half.
- Judge a packing against the lower bound ⌈Σ size / capacity⌉ and against the proven bounds of first fit and first fit decreasing.

## Common misconceptions

## Exercises

- **overfull-bin** · Let the fit test accept one unit over the capacity, then run it and read which property the independent oracle names. Every item still has exactly one bin.
- **check-lies** · The same loose fit test with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bin-packing) and run the
reference request below: ten items into bins of 10. Every bin ends full, so the packing meets the
lower bound and is optimal. Then try the near-thirds example, where first fit decreasing uses four
bins against a lower bound of three, and ask whether three are possible at all.

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

## What the independent oracle checks

- `every-item-once`: every item is assigned to exactly one bin, and the placements place each item once, where the assignment says
- `no-bin-over-capacity`: the loads re-add from the assignment, and no bin is empty or over capacity
- `bins-at-least-volume-bound`: lower_bound is ⌈Σ size / capacity⌉ and the packing uses at least that many bins
- `matches-first-fit-decreasing`: the assignment is the one first fit decreasing gives, re-run with the host's stable sort
- `fit-tests-follow`: an item put into bin k took a fit test for each of bins 0 to k, one that opened a bin as many as were open, and tests is their sum
- `any-two-bins-overflow`: any two bins together exceed the capacity (the any-fit property), so bins < 2·Σ size / capacity + 1

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own list model of first fit decreasing, that no bin exceeds the capacity, that the loads add up to the items, that any two bins overflow one capacity together, that every packing needs at least the volume bound, and that first fit opens one bin at most or fewer than twice as many as any packing. Nothing proves that algorithm.rhai computes that model, nor the sharper 11/9 guarantee; the Rhai is conformance-tested against first fit decreasing re-run with the host's stable sort.

## Teaching notes

Ask learners to pack the items by hand before they run the request, then compare. The broken
exercise lets the fit test accept one unit too many: every item still has exactly one bin, so only
the independent re-addition of the loads against the capacity exposes it. Point out the any-fit
property the certificate checks: no two bins of a first-fit packing would fit together, which is why
it never uses more than twice the optimum. Say aloud that the
Lean file proves both for its own model of first fit, and that nothing proves the script to be that
model.

## Accessibility

The IDE shows the trace as a table, one row per placement in the order the items were placed: the
item, its size, the bin it went into, whether it opened a new bin, and its fit tests. Nothing depends
on colour. The result's `assignment` and `loads` are plain lists a screen reader can follow, and the
Step slider moves through the placements with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bin-packing) · [its plate](https://korczis.github.io/algoglyph/#/p/bin-packing) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bin-packing?file=algorithms%2Fbin-packing%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}' \| just capabilities invoke algoglyph.bin-packing -` |
| HTTP | `POST /capabilities/algoglyph.bin-packing/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bin-packing` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:571ed231182b34eaf69858b8a48c2023427512bb3d20a1a86cc6f40847b3e354` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bin-packing/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:26598e6c95c319a4280447504bdbaaf692547d0e982881787d6406542a5cd614` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
