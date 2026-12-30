---
schema: algoglyph.i18n/v1
id: stooge-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Stooge sort is in the collection because it is correct and terrible, and both are instructive. Its
correctness is a short proof by induction that depends on rounding the thirds the right way; its
cost is a recurrence, T(n) = 3T(2n/3) + 1, whose exponent log 3 / log 1.5 ≈ 2.71 lies above every
quadratic sort. Three calls on overlapping two thirds look like divide and conquer, yet they lose
to sorts that never divide at all, and the contrast with mergesort's two calls on halves is the
lesson. Its comparisons depend on nothing but n, so every count it reports can be checked against
the recurrence alone.

## steps

1. Compare the first and the last key of the range and swap them if the first is larger.
2. If the range holds fewer than three keys, stop.
3. Let t be a third of the range's length, rounded down.
4. Sort the first two thirds, the range without its last t keys, by the same rule.
5. Sort the last two thirds, the range without its first t keys; the largest t keys now sit at the end.
6. Sort the first two thirds again; the whole range is now ascending.

## complexity-interpretation

The bound counts comparisons, one per call, and swaps. A range of n ≥ 3 keys makes one comparison
and three calls on n − ⌊n/3⌋ keys, so the comparisons are exactly C(n) = 1 + 3·C(n − ⌊n/3⌋), with
C(2) = 1: 364 at ten keys, 3,280 at 24 and 9,841 at the package's limit of 32, on every input.
The master method gives Θ(n^(log 3 / log 1.5)), about n^2.71, and for even n, 1.5n keys cost
exactly 3·C(n) + 1. Every swap puts a strictly larger key after a smaller one, so the swaps never
outnumber the inversions of the input, and Already sorted makes none at all.

```math
C(n) = 1 + 3\,C \left( n - \left\lfloor \frac{n}{3} \right\rfloor \right), \qquad C(2) = 1
```

The comparisons C of n keys are one of its own and those of three calls on what is left without a third.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/stooge-sort), choose **Step**
and run the reference request below, then read each swap: the call that made it, its range and
depth, and the two keys it put in order. Then sort the keys first and run again: the comparisons
stay at 364 and no swap is left. Finally run 24 keys of any order and check that the comparisons
are 3,280.

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

## teaching

Ask learners to compute C(n) by hand for n = 2, 3, 4 and 10 before running anything, and to notice
that the input never enters. The broken exercises are chosen so that one fails loudly and one
quietly: rounding the third up leaves keys out of every second call, and four keys suffice to leave
the middle pair unsorted, while swapping equal ends keeps the list sorted and only the swap count
and its rows give it away. Say aloud what the Lean file proves: that its own list model returns a
permutation of the input and that the comparisons follow the recurrence, and on the reference
cases that the model sorts them; not that the model sorts every input, and not that this Rhai
computes the model; the Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per swap: a grey bar over the range of the call that made it and a green
mark at each of its two ends, where the swapped keys land. Nothing is said by colour alone, as the
caption under the picture gives the swap's number, the call, its depth, its range and the two keys
it put in order as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort swap by swap. The Step slider moves with the arrow keys.

## objective.comparisons-at-24

Read comparisons, counted live at the end of a run at 24 keys: 3,280 of 3,280, C(n) = 1 + 3·C(n − ⌊n/3⌋), whatever the input shape.

## objective.sorted-does-all-the-work

Choose Already sorted: all of the comparisons and no swap.

## objective.growth-exponent

Compare the growth exponent fitted to the kernel with the master theorem's log 3 / log 1.5 = 2.7095 beside it; for even n, 1.5n keys cost exactly 3·C(n) + 1.

## misconception.thirds-like-halves

Recursion on overlapping thirds is as good as mergesort's halves; three calls on two thirds give n^2.7095, worse than every quadratic sort.
