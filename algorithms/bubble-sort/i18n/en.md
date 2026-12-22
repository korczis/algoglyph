---
schema: algoglyph.i18n/v1
id: bubble-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Bubble sort is the sort most people meet first: walk along the list, swap two neighbours whenever
they are out of order, and walk again until nothing moves. It is worth studying because its work
can be read exactly from the input. Every exchange of neighbours removes one inversion, a pair of
keys in the wrong order, so the writes are fixed by the data; and every pass moves each key that
still has a larger key before it exactly one place left, so the number of passes is fixed by the
key that has the most larger keys before it. That is also why a small key near the end, a turtle,
makes it slow: it travels one place per pass.

## steps

1. Let the window be the whole list.
2. Walk the window from the left, comparing each pair of neighbours; exchange them when the right key is strictly smaller (two array writes).
3. The pass has carried the largest key of the window to its end, where it stays: shrink the window by one place.
4. If the pass exchanged nothing, every pair of neighbours is in order: stop.
5. Otherwise repeat from step 2 while the window holds at least two keys.

## complexity-interpretation

The bound counts comparisons and array writes. Pass p compares n − p pairs, so the comparisons
depend only on how many passes run: n − 1 on sorted input (one quiet pass), n(n − 1)/2 on
reversed input, 32,640 at the limit of 256 keys. The exchanges are exactly the inversions of the
input whatever the order of the passes, so the writes are twice the inversions: none on sorted
input, n(n − 1) on reversed. The passes are one more than the largest number of larger keys that
stand before a single key, capped at n − 1: a turtle at the far end of eight keys needs seven.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bubble-sort), choose
**Step** and run the reference request below, then read each pass: where its window ends, its
comparisons and exchanges, and the key it settles. Then move the 1 to the end of an otherwise
sorted list, `[2, 3, 4, 5, 6, 7, 8, 1]`, and watch every pass exchange exactly once.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to write, under each key, how many larger keys stand before it, and to predict the
passes and the exchanges from that row of numbers before running anything; the trace then checks
the prediction row by row. The broken exercise that exchanges equal neighbours still sorts the
list, which is the point: the independent oracle refuses it because the exchanges no longer equal
the inversions, and the sort has lost its stability. Say aloud what the Lean file proves: that its
own list model returns an ascending permutation of the input, and that each reference case comes
out of that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per pass: a light amber band over the window the pass walked, a green
mark at the end of the window where the pass settled its largest key, and a grey band over the
keys already settled. Nothing is said by colour alone: the caption under the picture gives the
pass's number, its window, its comparisons, its exchanges and the key it settled, in words and
numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
pass by pass. The Step slider moves with the arrow keys.

## objective.sorted-one-pass

Count n − 1 comparisons and no writes on Already sorted, where the first pass makes no exchange and the run stops.

## objective.writes-are-inversions

Read the Array writes as twice the inversions of the input: each exchange of neighbours removes exactly one.

## objective.turtle

Watch a small key near the right end, a turtle, move only one place per pass.

## misconception.early-exit

The early exit makes bubble sort competitive; it helps only on nearly sorted input, and elsewhere insertion sort is faster.
