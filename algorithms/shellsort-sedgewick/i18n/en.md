---
schema: algoglyph.i18n/v1
id: shellsort-sedgewick
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Shellsort's speed is decided by its increments, and choosing them is a research problem in its
own right. Robert Sedgewick's 1986 sequence 1, 8, 23, 77, 281, …, the terms 4^k + 3·2^(k − 1) + 1,
was the first to bring the proved worst case down to O(n^(4/3)) comparisons, below the O(n^(3/2))
of Knuth's 3h + 1. This package is the same gapped insertion sort as the 3h + 1 one with only the
increments changed, so the two can be compared on the same input and the effect of the sequence
read off directly. It is a lesson that an algorithm's constants and parameters, not only its
structure, decide its cost.

## steps

1. Build the increments 4^k + 3·2^(k − 1) + 1 below n (8, 23, 77, 281, …) and use them largest first, then 1.
2. For one increment h, walk the keys from position h to the end; take each key out.
3. Compare it with the key h places before it; while that key is greater, move it h places right (one write) and step h places back.
4. Drop the key into the gap it stopped at (one more write, unless it did not move): the keys h apart are now in order, chain by chain.
5. Repeat with the next smaller increment; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

```math
h_k = 4^k + 3 \cdot 2^{k-1} + 1
```

For k = 1, 2, 3 and so on this gives the increments 8, 23, 77; the last pass takes 1.

## complexity-interpretation

The bound counts comparisons and array writes. On sorted input each pass compares every key once
with the key h before it and moves nothing: Σ (n − h) comparisons over the increments below n,
403 at 128 keys over h = 77, 23, 8, 1. Below nine keys the only increment is 1, so the sort is a
plain insertion sort there. On reversed input at 512 keys it makes 4,664 comparisons and 4,399
writes, where straight insertion sort shifts 130,816 times. Within a pass the shifts are the
inversions of each h-chain. The O(n^(4/3)) bound is a proved worst case; on a given input the
3h + 1 sequence can still do less, as the reversed case shows, and only measurements over many
inputs compare sequences honestly.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick),
choose **Step** and run the reference request below, then read each pass: its increment, its
comparisons, the keys it shifted h places and its writes. Then run the same list in the
[3h + 1 Shellsort](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth) and compare the
passes. Finally reverse a list of 24 keys: the increment 23 joins the sequence and moves the
largest key across the list in one comparison.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to compute the first increments from the formula and to say, for a given n, which of
them are used; then let them split the list into its 8-chains by hand and sort each one. The
independent oracle predicts every pass the same way, chain by chain, from the inversions of each
chain, without running an h-sort. The broken exercises are chosen so that the output can still look
right: when an h-sort lets a key pass an equal one, the list is still sorted, yet the oracle
refuses the shifts, because equal keys now move for nothing. Say aloud what the Lean file proves:
that its own list model returns an ascending permutation of the input, and that the model's output
on each reference case is the expected list; not that this Rhai computes that model, nor its
counts.

## accessibility

The picture draws one row per pass: the increment written as h = …, a grey bar for the comparisons
of its h-sort and a thinner amber bar for the keys it shifted, both on the scale of the busiest
pass. Nothing is said by colour alone, as the caption under the picture gives the pass's number,
its increment and its comparison, shift and write counts as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort pass by pass. The Step
slider moves with the arrow keys.

## objective.compare-sequences

Run the insertion passes of Sedgewick's increments 1, 8, 23, 77, 281, … and compare the counters with those of the 3h + 1 sequence on one input in the lab.

## objective.sorted-cost

Count Σ(n − h) comparisons over its increments h < n and no writes on Already sorted.
