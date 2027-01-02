---
schema: algoglyph.i18n/v1
id: counting-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Key-indexed counting sorts without comparing two keys: when the keys are small integers, a key's
value can be used as an address. It is the sort that breaks the n lg n lower bound of comparison
sorting, and it shows exactly why: that bound counts comparisons, and this sort makes none. It is
also stable, equal keys keeping their input order, which is what lets LSD radix sort run it once per
digit and sort long keys a digit at a time. The price is a count table as large as the key range
and a second array as large as the input.

## steps

1. Count how often each key value 0 to R − 1 occurs in the input.
2. Turn the counts into start positions: the run of key v starts after all the smaller keys, at the sum of the counts below v.
3. Take the keys in input order and write each one to the next free slot of its own run in an auxiliary array, moving that run's next slot on by one.
4. Copy the auxiliary array back into the input array.

```math
s_v = \sum_{u < v} c_u
```

The run of the key v starts at s, the sum of the counts c of all smaller keys.

## complexity-interpretation

The bound counts array writes and auxiliary writes. Every key is written once into the auxiliary
array and once back, so any input of n keys costs exactly n auxiliary writes and n array writes,
whatever their order, and no comparison at all. The key range R enters only through the count table
and its prefix sums, n + R operations in all; the plate neither draws nor counts that table. When R
is much larger than n the table dominates, which is why radix sort splits a long key into digits of
a small range.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/counting-sort), choose
**Step** and run the reference request below, then read each placement: the input position, the key
and the slot of the auxiliary row it is written to. Compare the slots of the four keys equal to 3:
they rise in input order. Then sort the keys first and run it again: the counters do not change.

```json input
{"range":6,"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3]}
```

## teaching

Ask learners to write the count table and the start positions of the reference request by hand
before running it, then check every placement row against their start positions. The broken
exercises are chosen so that the output can still look right: distributing the keys from the last
one to the first still yields a sorted list of integers, and only the placement rows show that equal
keys swapped their order, which is how lost stability shows up when nothing but integers is sorted.
Say aloud what the Lean file proves: that its own list model, one run per key value, is ascending and
keeps every key's count, not that this Rhai computes that model, nor anything about its placements;
the Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per key of the input: a grey mark at its input position, a green mark at
the slot of the auxiliary row it is written to, and a line between them. Nothing is said by colour
alone, as the caption under the picture gives the placement's number, the key, its input position
and its slot as words and numbers. The result's `placed` holds the same rows as data, so a screen
reader can follow the distribution key by key. The Step slider moves with the arrow keys.

## objective.read-the-counters

Read the counters on any input of n keys: no comparison, n Auxiliary writes for the distribution and n Array writes for the copy back, 512 of each at 512 keys.

## objective.counts-become-addresses

Explain how the counts, turned into start positions, send every key straight to its own slot of the auxiliary row.

## objective.order-does-not-matter

Explain why the drawn cost does not change with the order of the keys, and where the key range R enters: in the count table, which the plate neither draws nor counts.

## misconception.counting-compares

Counting sort compares keys to find their places; the comparison counter stays at zero on every input, because a key's value is its address.
