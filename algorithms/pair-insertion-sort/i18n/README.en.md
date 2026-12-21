---
# Derived by `node scripts/i18n.mjs --write` from algorithms/pair-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/pair-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: pair-insertion-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Pair insertion sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort?file=algorithms%2Fpair-insertion-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by inserting them two at a time, as Java's dual-pivot quicksort does on small ranges: order the pair, move the larger key into place shifting the sorted keys two positions right, then continue from there with the smaller key shifting by one, so the keys both pass move once. An odd last key is inserted alone.

## Motivation

Pair insertion sort is the insertion sort that Java's dual-pivot quicksort runs on its small
ranges. It takes the unsorted keys two at a time: once the pair is ordered, the larger key walks the
sorted prefix first and every key it passes moves two places at once, making room for both; the
smaller key then continues from where the larger one stopped, moving keys one place. A key the
pair passes together is moved once instead of twice, so the writes drop while the comparisons stay
those of straight insertion plus one per pair. It is a small, real engineering refinement, and a
clear example of how a stable algorithm turns unstable: an equal pair comes out in reversed order.

## How it works

A comparison is the pair against itself or a key against a sorted one; a shift and a drop are one array write each. On sorted input every pair costs three comparisons and two writes. An equal pair is inserted in reversed order: the sort is unstable.

Each row of `steps` is one insertion: of a pair, at the index of its first key, with the larger and the smaller key, or of the odd last key alone (`single`, both keys the same); with the comparisons and the writes it made. The rows sum to the totals.

### Step by step

1. Treat the first key as a sorted prefix of one.
2. Take the next two keys and compare them once, so that one is the larger and the other the smaller.
3. Walk the prefix from its right end with the larger key, shifting every greater key two places right, until a key that is not greater stops it or the prefix runs out; drop the larger key there.
4. Continue leftwards from that point with the smaller key, shifting every greater key one place right, and drop it into the gap.
5. Repeat with the next pair; when one key is left over at the end, insert it alone as straight insertion does.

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
| `pairs` | integer |
| `sorted` | list of integers |
| `steps` | list of records (at, big, comparisons, single, small, step, writes) |
| `writes` | integer |

## Complexity

**n best, n² average and worst; extra space 1**

The bound counts comparisons and array writes. Each pair costs one comparison of its two keys,
then the larger key compares with every prefix key it passes and with the one that stops it, and
the smaller key does the same over the keys that remain. On already sorted input nothing is passed:
three comparisons and two writes per pair, so 382 comparisons and 254 writes at the limit of 256
keys. Every shift moves a key past a larger key that came before it in the input, so the writes are
the inversions plus the drops: on 256 reversed keys 16,511 comparisons and 16,639 writes, still
quadratic, as for every insertion sort.

## Learning objectives

- Watch the larger key of each pair shift the run two places at once, then the smaller one continue one place at a time.
- Count 3⌊(n − 1)/2⌋ comparisons, one more for even n, and 2⌊(n − 1)/2⌋ array writes on Already sorted: each pair is ordered, then both keys are written back.
- Compare the writes with insertion sort on the same keys in the lab.

## Common misconceptions

- Pair insertion is stable like straight insertion; an equal pair comes out reversed.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the pairs, comparisons and writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the drop of the smaller key so it is written back changed, then run it and read which property the independent oracle names.
- **larger-key-passes-equal-keys** · Let the larger key of each pair move past equal keys too. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort), choose
**Step** and run the reference request below, then read each insertion: where the pair started, its
larger and its smaller key, its comparisons and its writes. Then sort the list first and run it
again: every pair costs three comparisons and two writes, and the last key one comparison. Finally
run `[1, 2, 2]` and see the pair of equal keys go in as one insertion.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `pair-insertion-pairs-are-half`: the pairs are ⌊(n − 1)/2⌋: every key after the first goes in with its neighbour, but an odd last one
- `pair-insertion-comparisons-predicted`: the comparisons are one per pair, plus each key's passes over the larger prefix keys, plus one stop per pass that did not run out of keys
- `pair-insertion-writes-predicted`: the array writes are the shifts (the prefix keys each key passes) plus two drops per pair and one for an odd last key that moved
- `pair-insertion-rows-consistent`: one typed row per pair and one for an odd last key, in order, each replayed against the input: where it starts, its larger and smaller key, its comparisons and writes; the row sums are the totals

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own list model of pair insertion sort returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its pair, comparison and write counts.

## Teaching notes

Ask learners to predict a pair's comparisons and writes before stepping to it, by counting the
prefix keys greater than the larger key and those between the two keys; then let them check the
row. The broken exercises are chosen so that the output can still look right: when the larger key
also passes equal keys, the list is still sorted, yet the independent oracle refuses the comparison
and write counts, because keys now move for nothing. Say aloud what the Lean file proves: that its
own list model returns an ascending permutation of the input, and that the model's output on each
reference case is the expected list; not that this Rhai computes that model. The Rhai is
conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey band over the sorted prefix the keys went into, a
green mark over the one or two positions taken from the input and a thin amber band whose length is
the writes the insertion made. Nothing is said by colour alone, as the caption under the picture
names the insertion's number, the pair or the single key, where it started and its comparison and
write counts as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pair-insertion-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/pair-insertion-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort?file=algorithms%2Fpair-insertion-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.pair-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.pair-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_pair-insertion-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:3cc90c7a0b4df752dc8e75a274864e2461f40c0b91501fb9836b5138a55a5f2d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/pair-insertion-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f24535a3e65ba3121f76d07a27e7b09817175681b1c11d7e08c399f05ab5825e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
