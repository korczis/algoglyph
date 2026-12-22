---
schema: algoglyph.i18n/v1
id: pair-insertion-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Pair insertion sort is the insertion sort that Java's dual-pivot quicksort runs on its small
ranges. It takes the unsorted keys two at a time: once the pair is ordered, the larger key walks the
sorted prefix first and every key it passes moves two places at once, making room for both; the
smaller key then continues from where the larger one stopped, moving keys one place. A key the
pair passes together is moved once instead of twice, so the writes drop while the comparisons stay
those of straight insertion plus one per pair. It is a small, real engineering refinement, and a
clear example of how a stable algorithm turns unstable: an equal pair comes out in reversed order.

## steps

1. Treat the first key as a sorted prefix of one.
2. Take the next two keys and compare them once, so that one is the larger and the other the smaller.
3. Walk the prefix from its right end with the larger key, shifting every greater key two places right, until a key that is not greater stops it or the prefix runs out; drop the larger key there.
4. Continue leftwards from that point with the smaller key, shifting every greater key one place right, and drop it into the gap.
5. Repeat with the next pair; when one key is left over at the end, insert it alone as straight insertion does.

## complexity-interpretation

The bound counts comparisons and array writes. Each pair costs one comparison of its two keys,
then the larger key compares with every prefix key it passes and with the one that stops it, and
the smaller key does the same over the keys that remain. On already sorted input nothing is passed:
three comparisons and two writes per pair, so 382 comparisons and 254 writes at the limit of 256
keys. Every shift moves a key past a larger key that came before it in the input, so the writes are
the inversions plus the drops: on 256 reversed keys 16,511 comparisons and 16,639 writes, still
quadratic, as for every insertion sort.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort), choose
**Step** and run the reference request below, then read each insertion: where the pair started, its
larger and its smaller key, its comparisons and its writes. Then sort the list first and run it
again: every pair costs three comparisons and two writes, and the last key one comparison. Finally
run `[1, 2, 2]` and see the pair of equal keys go in as one insertion.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict a pair's comparisons and writes before stepping to it, by counting the
prefix keys greater than the larger key and those between the two keys; then let them check the
row. The broken exercises are chosen so that the output can still look right: when the larger key
also passes equal keys, the list is still sorted, yet the independent oracle refuses the comparison
and write counts, because keys now move for nothing. Say aloud what the Lean file proves: that its
own list model returns an ascending permutation of the input, and that the model's output on each
reference case is the expected list; not that this Rhai computes that model. The Rhai is
conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey band over the sorted prefix the keys went into, a
green mark over the one or two positions taken from the input and a thin amber band whose length is
the writes the insertion made. Nothing is said by colour alone, as the caption under the picture
names the insertion's number, the pair or the single key, where it started and its comparison and
write counts as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## objective.two-places-at-once

Watch the larger key of each pair shift the run two places at once, then the smaller one continue one place at a time.

## objective.sorted-closed-form

Count 3⌊(n − 1)/2⌋ comparisons, one more for even n, and 2⌊(n − 1)/2⌋ array writes on Already sorted: each pair is ordered, then both keys are written back.

## objective.compare-with-insertion

Compare the writes with insertion sort on the same keys in the lab.

## misconception.stable-like-insertion

Pair insertion is stable like straight insertion; an equal pair comes out reversed.
