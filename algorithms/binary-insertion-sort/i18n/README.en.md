---
# Derived by `node scripts/i18n.mjs --write` from algorithms/binary-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/binary-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: binary-insertion-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Binary insertion sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort?file=algorithms%2Fbinary-insertion-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by insertion, finding each key's place in the sorted prefix by binary search: the search stops after the last key not greater than it, the larger keys move one place right, and the key drops into the gap.

## Motivation

Binary insertion sort asks what a faster search buys an insertion sort. The sorted prefix is
ordered, so the place of the next key can be found by binary search instead of a linear walk, and
the comparisons fall from quadratic to about n lg n. The moves do not fall at all: every key
greater than the new one still shifts one place to the right. It is the plainest example of an
algorithm whose two costs answer to different measures, and of why counting "operations" without
saying which ones misleads. It is a good choice where a comparison is expensive and a move is
cheap, such as keys compared through a long string or a callback.

## How it works

A comparison is one probe of the search, so the i-th insertion takes ⌊lg i⌋ or ⌊lg i⌋ + 1 comparisons whatever the order of the keys. The moves are those of straight insertion: a shift is one array write and so is the drop of a key that moved, so `writes` is the inversions plus the keys that move. Equal keys never pass each other: the sort is stable.

Each row of `steps` is one insertion: the key, the slot its search found (after the last key not greater than it), the probes of that search and the keys it shifted. The rows sum to the totals.

### Step by step

1. Treat the first key as a sorted prefix of one.
2. Take the next key and search the sorted prefix by halving it: probe the middle key; if the new key is smaller, keep the left half, otherwise the right half.
3. The search ends at the slot after the last key that is not greater than the new key, so equal keys stay in their input order.
4. Shift every key from that slot to the end of the prefix one place right (one write each) and drop the new key into the gap (one more write, unless it did not move).
5. Repeat until the prefix is the whole list.

## Assumptions

- keys is a list of at most 256 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 256 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `comparisons` | integer |
| `n` | integer |
| `shifts` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, key, shifts, slot, step) |
| `writes` | integer |

## Complexity

**n lg n compares, n²/4 moves**

The bound counts comparisons and array writes separately. The i-th insertion searches i keys, so
it makes ⌊lg i⌋ or ⌊lg i⌋ + 1 probes whatever the order of the keys: on 256 reversed keys that is
Σ(⌊lg i⌋ + 1) = 1,793 comparisons, where straight insertion sort makes 32,640. The writes are
those of straight insertion sort: one per inversion, plus one drop for every key with a larger key
before it, so 32,895 on the same reversed input and none on sorted input. The sort is therefore
O(n log n) in comparisons and O(n²) in writes.

```math
C(n) = \sum_{i=1}^{n-1} \left( \lfloor \lg i \rfloor + 1 \right)
```

On reversed keys every search runs its full length, and the comparisons C add up over the prefixes of i
keys.

## Learning objectives

- Find each insertion point by binary search and watch the Comparisons readout fall far below insertion sort's on the same input.
- See the Array writes stay those of insertion sort, the inversions plus the keys that move, because every larger key still shifts one place.
- Count Σ(⌊lg i⌋ + 1) comparisons on Reversed, where every binary search runs its full length.

## Common misconceptions

- Binary search makes insertion sort n log n; it cuts only the comparisons, and the writes stay quadratic.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, shifts and writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
- **search-before-equal-keys** · Make the search stop before the equal keys instead of after them. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort),
choose **Step** and run the reference request below, then read each insertion: the key, the slot
its search found, the probes and the keys it shifted. Then reverse the list and run it again: the
probes rise only a little, while the shifts jump to n(n − 1)/2. Finally run `[2, 2, 1]` and see the
second 2 land after the first.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `binary-insertion-shifts-equal-inversions`: the shifts equal the inversions of the input, counted by a merge sort
- `binary-insertion-comparisons-are-probes`: the comparisons are the probes of a halving search over i slots ending at each key's rank, summed over the insertions
- `binary-insertion-writes-equal-inversions-plus-moved`: the array writes are the inversions plus one drop for every key with a larger key before it
- `binary-insertion-rows-consistent`: one typed row per key past the first, in order, each replayed against the input: the key, its slot at its rank, the probes to it and the keys it passed; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of binary insertion sort returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.

## Teaching notes

Ask learners to predict the shifts of a list before running it by counting its inversions, and
the probes by counting halvings of the prefix; then let them compare both with insertion sort on
the same input. The broken exercises are chosen so that the output can still look right: when the
search stops before equal keys instead of after them, the list is still sorted, yet the
independent oracle refuses the shift count, because equal keys now pass each other for nothing.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of
the input, and that the model's output on each reference case is the expected list; not that this
Rhai computes that model. The Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey band over the sorted prefix the search ran over, an
amber band over the keys it shifted and a green mark at the slot it found. Nothing is said by
colour alone, as the caption under the picture gives the insertion's number, its key, its slot and
its probe and shift counts as words and numbers. The result's `steps` hold the same rows as data,
so a screen reader can follow the sort insertion by insertion. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-insertion-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/binary-insertion-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort?file=algorithms%2Fbinary-insertion-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.binary-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.binary-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_binary-insertion-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:7f75c0aba135e2b05a1577113621583bd32a2be252d0dd43f12eb460165511ad` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/binary-insertion-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4a20df394615b2d8f57587d142478136bba6d8d67f3318c1447bf2e4d5396708` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
