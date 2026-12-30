---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shellsort-knuth (i18n/*.md, algorithm.rhai, contract.json), algorithms/shellsort-knuth/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shellsort-knuth
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Shellsort, 3h + 1 increments

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth?file=algorithms%2Fshellsort-knuth%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by insertion sorts over keys h apart, for the decreasing increments 1, 4, 13, 40, 121, … (h = 3h + 1, Knuth's sequence) below n: each pass leaves the keys h apart in order, and the last, with h = 1, is a straight insertion sort over keys already nearly in place.

## Motivation

Insertion sort is slow on a list that is far from sorted because every key moves one place at a
time. Shellsort, published by Donald Shell in 1959, lets keys move far first: it insertion-sorts
the keys h apart for a decreasing sequence of increments, so that by the time the increment is 1,
the last pass (a plain insertion sort) finds almost every key near its place. The method is a few
lines long, sorts in place and needs no recursion, which is why it still appears in embedded code
and in the standard libraries of small systems. Its cost depends on the increments; Knuth's
1, 4, 13, 40, 121, …, each three times the last plus one, are easy to generate and give a proved
worst case of O(n^(3/2)) comparisons.

## How it works

`gaps` lists the increments in the order they are used. A comparison is one key against the one h before it; a shift and a drop are one array write each. Sorted input makes no write and n − h comparisons per increment h. The sequence gives O(n^(3/2)) comparisons in the worst case. Long moves make the sort unstable.

Each row of `steps` is one pass, for one increment h below n: the increment, the comparisons of its h-sort, the keys it shifted h places and its array writes (the shifts and the drops). The rows sum to the totals.

### Step by step

1. Build the increments h = 1, 4, 13, 40, … below n and use them largest first.
2. For one increment h, walk the keys from position h to the end; take each key out.
3. Compare it with the key h places before it; while that key is greater, move it h places right (one write) and step h places back.
4. Drop the key into the gap it stopped at (one more write, unless it did not move): the keys h apart are now in order, chain by chain.
5. Repeat with the next smaller increment; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

## Assumptions

- keys is a list of at most 1024 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 1024 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `gaps` | list of integers |
| `n` | integer |
| `shifts` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, gap, shifts, step, writes) |
| `writes` | integer |

## Complexity

**O(n^(3/2)) worst case for this sequence**

The bound counts comparisons and array writes. On sorted input each pass compares every key once
with the key h before it and moves nothing, so the cost is Σ (n − h) comparisons over the
increments below n: 461 at 128 keys. On reversed input the large increments do most of the work:
at 512 keys the sort makes 4,098 comparisons and 3,106 writes, where straight insertion sort
shifts 130,816 times. Within a pass, the shifts are the inversions of each h-chain; a pass cannot
undo the order an earlier, larger pass established, which is why the passes add up to so little.
The O(n^(3/2)) bound is a worst case; no proof of the average case of this sequence is known.

```math
C(n) = \sum_{h < n} (n - h)
```

On sorted keys the comparisons C add up n less h over the increments h.

## Learning objectives

- Watch each h-sort move keys h places at a time, leaving the final 1-sort little to do.
- Count Σ(n − h) comparisons over the increments h < n and no writes on Already sorted.
- Measure the growth of the counters in the lab, the honest test of an increment sequence.

## Common misconceptions

- The average case of the 3h + 1 sequence is proved; there is no proof of it, only of the worst case.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the increments, the comparisons and the writes on eight keys that are already in order; then run it and read every pass of the trace.
- **lose-the-key** · Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
- **doubling-increments** · Build the increments by h = 2h + 1 instead of h = 3h + 1. The output is still sorted, since the last pass is a full insertion sort; run it and read which properties the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth), choose
**Step** and run the reference request below, then read each pass: its increment, its comparisons,
the keys it shifted h places and its writes. Then reverse a list of 14 keys and run it again: the
increment 13 joins the sequence, and its single comparison moves the largest key across the whole
list at once. Finally sort the list first and check that each pass makes n − h comparisons.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `shellsort-knuth-gaps-are-sequence`: the increments are Knuth's (3^k − 1)/2 below n, largest first, ending with 1
- `shellsort-knuth-shifts-equal-chain-inversions`: the shifts are the inversions of every h-chain, pass by pass, each chain then sorted
- `shellsort-knuth-comparisons-predicted`: the comparisons are, in every h-chain, its inversions plus one stop for every key not smaller than all the keys before it
- `shellsort-knuth-writes-are-shifts-plus-moved`: the array writes are the shifts plus one drop for every key with a larger key before it in its chain
- `shellsort-knuth-rows-consistent`: one typed row per increment below n, in order, each replayed against the predicted pass: its increment, comparisons, shifts and writes; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of Shellsort with Knuth's 3h + 1 increments returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its increments, comparison, shift and write counts.

## Teaching notes

Ask learners to split the list into its h-chains by hand for h = 4 and to sort each chain; then let
them run the pass and compare. The independent oracle predicts every pass exactly that way, chain by
chain, from the inversions of each chain, without running an h-sort. The broken exercises are
chosen so that the output can still look right: increments built by h = 2h + 1 still sort, because
the last pass is a full insertion sort, yet the oracle refuses the increments and every pass row.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of the
input, and that the model's output on each reference case is the expected list; not that this Rhai
computes that model, nor its counts.

## Accessibility

The picture draws one row per pass: the increment written as h = …, a grey bar for the comparisons
of its h-sort and a thinner amber bar for the keys it shifted, both on the scale of the busiest
pass. Nothing is said by colour alone, as the caption under the picture gives the pass's number,
its increment and its comparison, shift and write counts as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort pass by pass. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-knuth) · [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-knuth) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth?file=algorithms%2Fshellsort-knuth%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-knuth -` |
| HTTP | `POST /capabilities/algoglyph.shellsort-knuth/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shellsort-knuth` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:665d24b6a69ae490014b5167fe909d393a7ef7e265434b02277b01460914015f` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/shellsort-knuth/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:41193edd50346753e447c21ff52cc1b1e347e4d2fb96942843e8c6a0d0c0ea35` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
