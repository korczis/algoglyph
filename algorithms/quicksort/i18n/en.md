---
schema: algoglyph.i18n/v1
id: quicksort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Sorting is the most common thing done with data before it is searched, merged or shown. Quicksort
sorts in place, with no second array, and on random input it needs about 1.39 n lg n comparisons,
which is why it has been the default sort of so many libraries. It is also the clearest example of
an algorithm whose average and worst cases differ: with the rightmost key as the pivot, input that
is already sorted costs n²/2 comparisons.

## steps

1. Take the subarray `lo..hi`; if it holds fewer than two keys, it is sorted.
2. Take the rightmost key as the pivot `v`.
3. Scan from the left for a key not smaller than `v` and from the right for a key not larger; exchange them.
4. When the scans cross, exchange the pivot into the place where they met: everything left of it is not larger, everything right of it is not smaller.
5. Sort the two sides the same way, the smaller side first, so the pending stack stays near lg n deep.

## complexity-interpretation

The bound counts key comparisons. A balanced pivot halves the problem and gives about 1.39 n lg n
comparisons on average; a pivot that is always the largest key peels off one key per partition and
gives (n − 1)(n + 4)/2, which is 131,838 for 512 sorted keys. Taking the smaller side first keeps the
stack of pending subarrays near lg n, whatever the input.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quicksort), choose **Step** and
run the reference request below, then read each partition: the subarray, the pivot and the place it
ends. Then sort the list in ascending order first and compare the number of comparisons with the
random case: the worst case appears. Finally add a repeated key and check that the output still holds
every key as often as the input does.

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

## teaching

Ask learners to predict where the pivot ends before each partition, and why sorted input is the
worst case for this pivot rule. The first broken exercise writes the pivot back changed: the result
may still look sorted, yet the independent oracle names the lost multiset of keys. Say aloud what
is proved and what is not: Lean proves its own model of quicksort and that an accepted output is the
sorted input; the script itself is conformance-tested by a reference sort, a multiset count and the
documented worst-case bound, and that is a weaker claim than a proof.

## accessibility

The picture draws one row per partition: a grey band over the subarray and a green mark where the pivot
ended. Nothing is said by colour alone, as the caption under the picture gives the partition's range,
pivot, final place and its comparison and exchange counts as words and numbers. The result's `steps`
hold the same rows as data, so a screen reader can follow the sort partition by partition. The Step
slider moves with the arrow keys.

## objective.partition

Partition a subfile around a pivot and say where the pivot ends up.

## objective.bad-pivot

Explain why a bad pivot makes the comparisons quadratic.

## misconception.always-nlogn

Quicksort is always n log n; with this pivot rule sorted input is its worst case.

## misconception.pivot-stays

The pivot ends where it started; it is swapped into the place its rank gives, between the two sides.

## misconception.equal-keys

Equal keys may be dropped or doubled by an exchange; the multiset of keys never changes.
