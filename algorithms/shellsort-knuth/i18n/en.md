---
schema: algoglyph.i18n/v1
id: shellsort-knuth
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Insertion sort is slow on a list that is far from sorted because every key moves one place at a
time. Shellsort, published by Donald Shell in 1959, lets keys move far first: it insertion-sorts
the keys h apart for a decreasing sequence of increments, so that by the time the increment is 1,
the last pass (a plain insertion sort) finds almost every key near its place. The method is a few
lines long, sorts in place and needs no recursion, which is why it still appears in embedded code
and in the standard libraries of small systems. Its cost depends on the increments; Knuth's
1, 4, 13, 40, 121, …, each three times the last plus one, are easy to generate and give a proved
worst case of O(n^(3/2)) comparisons.

## steps

1. Build the increments h = 1, 4, 13, 40, … below n and use them largest first.
2. For one increment h, walk the keys from position h to the end; take each key out.
3. Compare it with the key h places before it; while that key is greater, move it h places right (one write) and step h places back.
4. Drop the key into the gap it stopped at (one more write, unless it did not move): the keys h apart are now in order, chain by chain.
5. Repeat with the next smaller increment; the last pass, with h = 1, is a straight insertion sort over keys already nearly in place.

## complexity-interpretation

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

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth), choose
**Step** and run the reference request below, then read each pass: its increment, its comparisons,
the keys it shifted h places and its writes. Then reverse a list of 14 keys and run it again: the
increment 13 joins the sequence, and its single comparison moves the largest key across the whole
list at once. Finally sort the list first and check that each pass makes n − h comparisons.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to split the list into its h-chains by hand for h = 4 and to sort each chain; then let
them run the pass and compare. The independent oracle predicts every pass exactly that way, chain by
chain, from the inversions of each chain, without running an h-sort. The broken exercises are
chosen so that the output can still look right: increments built by h = 2h + 1 still sort, because
the last pass is a full insertion sort, yet the oracle refuses the increments and every pass row.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of the
input, and that the model's output on each reference case is the expected list; not that this Rhai
computes that model, nor its counts.

## accessibility

The picture draws one row per pass: the increment written as h = …, a grey bar for the comparisons
of its h-sort and a thinner amber bar for the keys it shifted, both on the scale of the busiest
pass. Nothing is said by colour alone, as the caption under the picture gives the pass's number,
its increment and its comparison, shift and write counts as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort pass by pass. The Step
slider moves with the arrow keys.

## objective.long-moves

Watch each h-sort move keys h places at a time, leaving the final 1-sort little to do.

## objective.sorted-cost

Count Σ(n − h) comparisons over the increments h < n and no writes on Already sorted.

## objective.measure-growth

Measure the growth of the counters in the lab, the honest test of an increment sequence.

## misconception.average-proved

The average case of the 3h + 1 sequence is proved; there is no proof of it, only of the worst case.
