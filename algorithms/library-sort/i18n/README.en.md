---
# Derived by `node scripts/i18n.mjs --write` from algorithms/library-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/library-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: library-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Library sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/library-sort?file=algorithms%2Flibrary-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by insertion into a shelf with gaps, like books on a library shelf that leaves space: a binary search over the occupied cells finds each key's place after the equal keys, and an insertion only shifts keys up to the nearest gap. After 1, 2, 4, … keys the shelf is rebalanced, the keys spread out with a gap after each.

## Motivation

Insertion sort is slow because every insertion moves every larger key. A librarian who leaves a
little space after each book avoids that: a new book only pushes its neighbours as far as the next
empty slot. Library sort (Bender, Farach-Colton and Mosteiro, 2004) is that idea made precise: keep
the sorted keys on a shelf with gaps, find each key's place by binary search, shift only up to the
nearest gap, and spread the shelf out again whenever the number of keys doubles. It is the clearest
example of buying time with space, and of a bound that holds only with high probability, since the
published version inserts the keys in random order.

## How it works

The shelf has 2n + 2 cells. Keys are inserted in input order (the published algorithm inserts in random order for its high-probability bound; this one is deterministic). A comparison is one probe of the search; the shelf's cells are auxiliary writes, counted as the cells whose key changes from one insertion to the next; the copy back is n array writes, and there are ⌊lg(n − 1)⌋ + 1 rebalances.

Each row of `steps` is one insertion: the key, the cell it landed in, the probes of its search, the keys it shifted towards the nearest gap and whether the shelf was rebalanced just before it. The rows sum to the totals.

### Step by step

1. Make a shelf of 2n + 2 cells, all empty.
2. Before the keys numbered 1, 2, 4, 8, … (counting from 0), rebalance: take the keys on the shelf in order and put the j-th in cell 2j + 1, so a gap follows each.
3. Find the new key's place by a halving search over the used part of the shelf: probe the middle cell, or the first occupied cell after it; keep the half that holds the place, which is after the last key not greater than the new one.
4. If that cell is a gap, put the key there. Otherwise shift the keys from there up to the nearest gap on the right one cell right, or, when there is none, the keys down to the nearest gap on the left one cell left, and put the key in the freed cell.
5. When every key is on the shelf, copy the keys back to the array in shelf order.

## Assumptions

- keys is a list of at most 256 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 256 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `aux_writes` | integer |
| `comparisons` | integer |
| `n` | integer |
| `rebalances` | integer |
| `sorted` | list of integers |
| `steps` | list of records (cell, comparisons, key, moved, rebalanced, step) |
| `writes` | integer |

## Complexity

**n log n with high probability; extra space (1 + ε) n**

The bound counts probes, array writes and auxiliary writes, the cells of the shelf whose key
changes. The array is written only by the copy back, so there are exactly n array writes on every
input, and exactly ⌊lg(n − 1)⌋ + 1 rebalances. The probes are about lg of the used shelf per key.
The shifts depend on where the gaps are: on Already sorted every key lands in a gap at the right
end and nothing shifts (384 auxiliary writes at 256 keys), while on Reversed every key goes to the
left end, where the gaps run out between rebalances (22,101 auxiliary writes at 256 keys). The
published O(n log n) bound assumes random insertion order; this package inserts in input order,
so that bound is not guaranteed here.

## Learning objectives

- Watch the auxiliary strip: each key is placed by binary search and shifts only as far as the nearest gap.
- See the shelf spread out again after 1, 2, 4, 8 and further powers of two insertions, one phase each in the Phase readout.
- Count exactly n array writes on every input: every shift is an auxiliary write, and the array is written only by the final copy.

## Common misconceptions

- Library sort is n log n on every input; the published bound holds with high probability, not deterministically.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the rebalances and the array writes on eight keys that are already in order; then run it and read every row of the trace, the probes and the cells included.
- **lose-the-key** · Break the copy back so a key is written to the array changed, then run it and read which property the independent oracle names.
- **never-spread** · Stop the shelf from ever being rebalanced. The output is still sorted, since a gap is always left on the right; run it and read which properties the independent oracle refuses.
- **check-lies** · The same broken copy back with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/library-sort), choose
**Step** and run the reference request below, then read each insertion: the key, the cell it landed
in, its probes, the keys it shifted and whether a rebalance came just before it. Then sort the list
first and run it again: no key shifts. Finally reverse it and watch the shifts pile up at the left
end until the next rebalance.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `library-rebalances-are-powers-of-two`: the rebalances are ⌊lg(n − 1)⌋ + 1, one before the keys numbered 1, 2, 4, … (none below two keys)
- `library-writes-are-the-copy-back`: the array writes are the n keys copied back from the shelf (none below two keys)
- `library-shelf-replayed`: the probes, the cell and the keys moved of every insertion, and the auxiliary writes, equal a replay of the documented shelf
- `library-rows-consistent`: one typed row per key when there are two or more, in input order, its rebalance flag on the powers of two, and the shelf after it ascending; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of library sort (insertion at the upper bound, the shelf's gaps abstracted away) returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its gaps, probes, rebalances or write counts.

## Teaching notes

Ask learners to predict the rebalances and the array writes of any list of n keys before running
it: both follow from n alone. Then ask which inputs make keys shift, and let them check it on
Already sorted and Reversed. The broken exercises are chosen so that the output can still look
right: with the rebalances removed the list is still sorted, since a gap is always left on the
right, yet the independent oracle refuses the rebalance count and the replayed shelf. Say aloud
what the Lean file proves: that its own list model, with the gaps abstracted away, returns an
ascending permutation of the input, and that its output on each reference case is the expected
list; not that this Rhai computes that model, and nothing about the gaps. The Rhai is
conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey band for the whole shelf, a green mark at the cell
the key landed in, an amber band over the keys it shifted and a thin blue line above the row when a
rebalance came first. Nothing is said by colour alone, as the caption under the picture gives the
insertion's number, whether a rebalance came first, the key, its cell, its probes and the keys it
shifted as words and numbers. The result's `steps` hold the same rows as data, so a screen reader
can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.library-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/library-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/library-sort?file=algorithms%2Flibrary-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.library-sort -` |
| HTTP | `POST /capabilities/algoglyph.library-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_library-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:42fd42f17679d148aa825227baf13ffc0c924de684645142f4da8485e028b6b6` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/library-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2b4df3ce3cbe9973c4720726bfefa87fd99d92d7bfb48f17468a021609a23d2d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
