---
# Derived by `node scripts/i18n.mjs --write` from algorithms/heapsort (i18n/*.md, algorithm.rhai, contract.json), algorithms/heapsort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: heapsort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Heapsort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/heapsort?file=algorithms%2Fheapsort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys in place: build a max-heap bottom-up by sinking every parent from the last one to the root, then repeatedly exchange the maximum at the root with the last key of the heap, shrink the heap by one and sink the key that replaced the root.

## Motivation

Heapsort is the sort that is fast in the worst case and needs no second array: no input makes it
take more than 2n⌊lg n⌋ comparisons, and it moves keys only by exchanging them inside the array it
was given. It does so by turning the array into a priority queue, a binary heap laid out level by
level, and then asking that queue for its maximum n − 1 times. It is the clearest place to see how
a data structure changes the cost of an algorithm: the removal phase is the same idea as selection
sort, and the heap is what brings each choice of the maximum from a scan down to lg n.

## How it works

`heap` is the array once the construction is done: every parent at least as large as its children, the largest keys towards the left. Each row of `steps` is one removal: the maximum taken off, the heap size left and the comparisons and exchanges its sink took. A comparison is two children against each other or a parent against its larger child; every exchange is two array writes. Reversed input is already a heap, so the construction makes n − 1 comparisons and no exchange; any input costs at most 2n⌊lg n⌋ comparisons, and keys all equal 3n − 6.

### Step by step

1. Read the array as a binary tree: the key at 1-based place k has its children at 2k and 2k + 1.
2. Build a max-heap bottom-up: for every parent from the last one, place ⌊n/2⌋, to the root, sink its key, exchanging it with its larger child while that child is larger.
3. Exchange the maximum at the root with the last key of the heap; that key is now in its final place.
4. Shrink the heap by one and sink the key that replaced the root, to restore the heap.
5. Repeat until one key is left in the heap; the array is then ascending.

## Assumptions

- keys is a list of at most 512 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[19, 7, 42, 3, … 12 items]` | at most 512 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `build_comparisons` | integer |
| `build_exchanges` | integer |
| `comparisons` | integer |
| `exchanges` | integer |
| `heap` | list of integers |
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, exchanges, heap_size, removed) |
| `writes` | integer |

## Complexity

**2 n lg n compares worst case, in place**

The bound counts comparisons and exchanges, every exchange two array writes. A sink compares the
two children and then the parent with the larger one, so it costs at most two comparisons per level
of a heap of height ⌊lg n⌋: the whole sort makes at most 2n⌊lg n⌋ comparisons (9,216 at the limit of
512 keys). Building the heap bottom-up is cheaper than it looks: most parents sit near the leaves
and sink only a level or two, so the construction makes at most 2n − 2ν(n) − e₂(n) comparisons, less
than 2n. Reversed input is already a heap, costing n − 1 comparisons and no exchange to build, and
keys all equal cost 3n − 6 comparisons in all. Sorted input is not a good case: it is the farthest
from a heap.

## Learning objectives

- Run Reversed: the input is already a max-heap, so the construction makes n − 1 comparisons and no write before the first exchange.
- Read the Comparisons at 512 keys: 7,604 on Random permutation, 7,958 on Already sorted, and never more than 2n⌊lg n⌋ = 9,216 on any input.
- Explain why building the heap bottom-up costs fewer than 2n comparisons, while each of the n − 1 removals costs up to two per level.

## Common misconceptions

- Sorted input makes heapsort faster; at 512 keys Already sorted costs 7,958 comparisons, more than the 7,604 of Random permutation.

## Exercises

- **reversed-is-a-heap** · Before you run it, predict the construction's comparisons and exchanges on twelve keys in descending order; then run it and read the build counts and every removal row.
- **sink-to-the-smaller-child** · Break the sink so a parent moves towards its smaller child, then run it and read which properties the independent oracle names.
- **forget-the-root-exchange** · Leave the exchange of the root with the last key out of the running total, as if only the sink's exchanges cost writes. The list is still sorted; run it and read which counts the oracle refuses.
- **check-lies** · The same broken sink with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/heapsort), choose **Step** and
run the reference request below, then read each removal: the maximum taken off the root, the heap
size left and the comparisons and exchanges its sink took. Then put the keys in descending order and
run it again: the build counts show n − 1 comparisons and no exchange. Finally make every key equal
and check that the comparisons are 3n − 6.

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `heap-is-max-heap`: the heap after the construction holds the input's keys, every parent at least as large as its children
- `heap-removals-replay`: one typed row per removal, the i-th taking the i-th largest key from a heap of n − i keys, and the rows with the construction sum to the totals
- `heap-work-matches-reference`: the comparisons and exchanges, of the construction and in all, equal those of a reference heapsort written apart from the package
- `heap-within-bounds`: at most 2n⌊lg n⌋ comparisons in all, and at most 2n − 2ν(n) − e₂(n) in the construction
- `heap-writes-twice-exchanges`: every exchange is two array writes, and there is no other write

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of heapsort's removal phase, which takes the largest key left and places it after the rest, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its heap, its sink or its counts.

## Teaching notes

Ask learners to draw the twelve keys of the reference request as a tree before running it, and to
predict which parents will sink during the construction. The broken exercises are chosen so that the
damage is either loud or quiet: a sink towards the smaller child breaks the heap and the sorted list
with it, while leaving the root exchange out of the total keeps the list sorted and only the counts
refuse it. Say aloud what the Lean file proves: that its own list model of the removal phase returns
an ascending permutation of the input, not that this Rhai computes that model, nor anything about the
heap; the Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per removal: a grey bar over the keys still in the heap, a green mark at the
slot the maximum is exchanged into, and one amber tick for each exchange of its sink. Nothing is said
by colour alone, as the caption under the picture gives the removal's number, the key removed, its
slot, the keys left and its comparison and exchange counts as words and numbers. The result's `steps`
hold the same rows as data, so a screen reader can follow the sort removal by removal. The Step slider
moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.heapsort) · [its plate](https://korczis.github.io/algoglyph/#/p/heapsort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/heapsort?file=algorithms%2Fheapsort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}' \| just capabilities invoke algoglyph.heapsort -` |
| HTTP | `POST /capabilities/algoglyph.heapsort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_heapsort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:4711e495d695c34514c17142d569591cc58ce559aa70497d65580b8651f0c380` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/heapsort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:178ad1e1354f39c50de7fc0c97a54edb6ad652132247742c25191e3c8a88d6a1` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
