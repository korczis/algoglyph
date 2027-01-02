---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shellsort-sedgewick (i18n/*.md, algorithm.rhai, contract.json), algorithms/shellsort-sedgewick/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shellsort-sedgewick
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Shellsort, Sedgewick increments

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick?file=algorithms%2Fshellsort-sedgewick%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by insertion sorts over keys h apart, for Sedgewick's 1986 increments 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) below n, largest first; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

## Motivation

Shellsort's speed is decided by its increments, and choosing them is a research problem in its
own right. Robert Sedgewick's 1986 sequence 1, 8, 23, 77, 281, …, the terms 4^k + 3·2^(k − 1) + 1,
was the first to bring the proved worst case down to O(n^(4/3)) comparisons, below the O(n^(3/2))
of Knuth's 3h + 1. This package is the same gapped insertion sort as the 3h + 1 one with only the
increments changed, so the two can be compared on the same input and the effect of the sequence
read off directly. It is a lesson that an algorithm's constants and parameters, not only its
structure, decide its cost.

## How it works

`gaps` lists the increments in the order they are used. A comparison is one key against the one h before it; a shift and a drop are one array write each. Sorted input makes no write and n − h comparisons per increment h. The sequence gives O(n^(4/3)) comparisons in the worst case. Long moves make the sort unstable.

Each row of `steps` is one pass, for one increment h below n: the increment, the comparisons of its h-sort, the keys it shifted h places and its array writes (the shifts and the drops). The rows sum to the totals.

### Step by step

1. Build the increments 4^k + 3·2^(k − 1) + 1 below n (8, 23, 77, 281, …) and use them largest first, then 1.
2. For one increment h, walk the keys from position h to the end; take each key out.
3. Compare it with the key h places before it; while that key is greater, move it h places right (one write) and step h places back.
4. Drop the key into the gap it stopped at (one more write, unless it did not move): the keys h apart are now in order, chain by chain.
5. Repeat with the next smaller increment; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

```math
h_k = 4^k + 3 \cdot 2^{k-1} + 1
```

For k = 1, 2, 3 and so on this gives the increments 8, 23, 77; the last pass takes 1.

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

**O(n^(4/3)) worst case**

The bound counts comparisons and array writes. On sorted input each pass compares every key once
with the key h before it and moves nothing: Σ (n − h) comparisons over the increments below n,
403 at 128 keys over h = 77, 23, 8, 1. Below nine keys the only increment is 1, so the sort is a
plain insertion sort there. On reversed input at 512 keys it makes 4,664 comparisons and 4,399
writes, where straight insertion sort shifts 130,816 times. Within a pass the shifts are the
inversions of each h-chain. The O(n^(4/3)) bound is a proved worst case; on a given input the
3h + 1 sequence can still do less, as the reversed case shows, and only measurements over many
inputs compare sequences honestly.

## Learning objectives

- Run the insertion passes of Sedgewick's increments 1, 8, 23, 77, 281, … and compare the counters with those of the 3h + 1 sequence on one input in the lab.
- Count Σ(n − h) comparisons over its increments h < n and no writes on Already sorted.

## Common misconceptions

## Exercises

- **count-the-sorted-case** · Before you run it, predict the increments, the comparisons and the writes on eight keys that are already in order; then run it and read every pass of the trace.
- **lose-the-key** · Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
- **equal-keys-pass** · Make each h-sort move a key past an equal one too, by stopping only at a strictly smaller key. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick),
choose **Step** and run the reference request below, then read each pass: its increment, its
comparisons, the keys it shifted h places and its writes. Then run the same list in the
[3h + 1 Shellsort](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth) and compare the
passes. Finally reverse a list of 24 keys: the increment 23 joins the sequence and moves the
largest key across the list in one comparison.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `shellsort-sedgewick-gaps-are-sequence`: the increments are Sedgewick's 4^k + 3·2^(k − 1) + 1 below n, largest first, ending with 1
- `shellsort-sedgewick-shifts-equal-chain-inversions`: the shifts are the inversions of every h-chain, pass by pass, each chain then sorted
- `shellsort-sedgewick-comparisons-predicted`: the comparisons are, in every h-chain, its inversions plus one stop for every key not smaller than all the keys before it
- `shellsort-sedgewick-writes-are-shifts-plus-moved`: the array writes are the shifts plus one drop for every key with a larger key before it in its chain
- `shellsort-sedgewick-rows-consistent`: one typed row per increment below n, in order, each replayed against the predicted pass: its increment, comparisons, shifts and writes; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of Shellsort with Sedgewick's increments returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its increments, comparison, shift and write counts.

## Teaching notes

Ask learners to compute the first increments from the formula and to say, for a given n, which of
them are used; then let them split the list into its 8-chains by hand and sort each one. The
independent oracle predicts every pass the same way, chain by chain, from the inversions of each
chain, without running an h-sort. The broken exercises are chosen so that the output can still look
right: when an h-sort lets a key pass an equal one, the list is still sorted, yet the oracle
refuses the shifts, because equal keys now move for nothing. Say aloud what the Lean file proves:
that its own list model returns an ascending permutation of the input, and that the model's output
on each reference case is the expected list; not that this Rhai computes that model, nor its
counts.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-sedgewick) · [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-sedgewick) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick?file=algorithms%2Fshellsort-sedgewick%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-sedgewick -` |
| HTTP | `POST /capabilities/algoglyph.shellsort-sedgewick/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shellsort-sedgewick` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:2f1dd2ff4d2f5da11853083a47a55d8d99e431732bd4724e86294943a80ab75e` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/shellsort-sedgewick/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:096fea14e56e6c26fa1bb31e288e4981cdee286d26508dcaed5f7c255c14012d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
