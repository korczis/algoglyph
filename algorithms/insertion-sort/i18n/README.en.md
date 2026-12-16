---
# Derived by `node scripts/i18n.mjs --write` from algorithms/insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: insertion-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Insertion sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/insertion-sort?file=algorithms%2Finsertion-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by taking each key in turn and sliding it left into the sorted prefix: larger keys move one place right to make room, and the key drops into the gap.

## Motivation

Insertion sort is how most people sort a hand of cards: take the next card and slide it left until
it sits after a card that is not larger. It is quadratic in the worst case, yet it is the sort the
fast sorts hand their small subarrays to, because its work follows the disorder of the input: on
input that is already nearly in order it does almost nothing. It is also stable and needs no second
array, and every quantity it reports can be predicted from the input alone, which makes it the
clearest place to learn what an inversion is.

## How it works

Each row of `steps` is one insertion: the key, the comparisons it took, the keys it shifted and the slot it landed in. A shift is one array write and so is the drop of a key that moved, so `writes` is the inversions plus the keys that move, and the comparisons lie between the inversions and the inversions plus n − 1. Already sorted input takes n − 1 comparisons and no write; reversed input takes n(n − 1)/2 comparisons. Equal keys never pass each other: the sort is stable.

### Step by step

1. Treat the first key as a sorted prefix of length one.
2. Take the next key `key` at position `i` and compare it with the key just left of it.
3. While that key is larger than `key`, shift it one place right (one array write) and compare with the next key to the left.
4. Stop at the first key that is not larger, or at the left end; drop `key` into the gap (one more write, only if anything shifted).
5. Repeat for every position up to the last; the prefix grows by one key each time and stays sorted.

## Assumptions

- keys is a list of at most 256 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[5, 2, 9, 1, … 10 items]` | at most 256 items | the integer keys to sort, in their input order |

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

**about n²/4 compares on random keys, n on sorted**

The bound counts comparisons and array writes. Each shift removes exactly one inversion, a pair of
keys in the wrong order, so the shifts equal the inversions of the input. Each key past the first
also makes one comparison that stops its slide, unless it is smaller than every key before it and
slides to the left end. So already sorted input costs n − 1 comparisons and no write, reversed input
costs n(n − 1)/2 comparisons and n(n − 1)/2 + n − 1 writes (32,640 and 32,895 at the limit of 256
keys), and random input about n²/4 of each.

## Learning objectives

- Count n − 1 comparisons and no writes on Already sorted, and n(n − 1)/2 comparisons on Reversed.
- Read the Array writes as the inversions plus the keys that move: one shift per inversion and one write that drops each moved key into its slot.
- Watch Nearly sorted finish almost at once, since the work follows the inversions.

## Common misconceptions

- Insertion sort is quadratic on every input; on nearly sorted input its work is close to linear.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, shifts and writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
- **equal-keys-pass** · Make the slide pass equal keys by stopping only at a strictly smaller key. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/insertion-sort), choose
**Step** and run the reference request below, then read each insertion: the key, the comparisons and
shifts it took and the slot it dropped into. Then sort the list in ascending order first and run it
again: every row shows one comparison and no shift. Finally reverse the list and check that the
shifts equal n(n − 1)/2.

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `shifts-equal-inversions`: the shifts equal the inversions of the input, counted by a merge sort
- `comparisons-equal-inversions-plus-stops`: the comparisons equal the inversions plus one stop for every key past the first that is not smaller than all keys before it
- `writes-equal-shifts-plus-moved`: the array writes equal the inversions plus the keys that have a larger key before them
- `insertion-rows-consistent`: one typed row per key past the first, in order, each replayed against the input, and the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of insertion sort returns an ascending permutation of its input with the same length and the same count of every key; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.

## Teaching notes

Ask learners to count the inversions of a short list by hand before running it, then compare their
count with `shifts`. The broken exercises are chosen so that the output can still look right: when
equal keys are allowed to pass each other, the list is still sorted, yet the independent oracle
refuses the shift count, which is how a lost stability shows up on plain integers. Say aloud what the
Lean file proves: that its own list model returns an ascending permutation of the input, not that
this Rhai computes that model; the Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey band over the sorted prefix, amber over the keys that
shifted right and a green mark at the slot where the key dropped. Nothing is said by colour alone, as
the caption under the picture gives the insertion's number, its key, the slot and its comparison and
shift counts as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.insertion-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/insertion-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/insertion-sort?file=algorithms%2Finsertion-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[5,2,9,1,5,6,3,8,7,4]}' \| just capabilities invoke algoglyph.insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_insertion-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:34f735110ca149a5e93879df0f76fb50713c8f4035e75af0adff177378f32c20` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/insertion-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:7b875ff0c35d7339e386282921e6176aa62d247492ab943967ebf168d8476951` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
