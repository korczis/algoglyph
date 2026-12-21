---
schema: algoglyph.i18n/v1
id: heapsort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Heapsort is the sort that is fast in the worst case and needs no second array: no input makes it
take more than 2n⌊lg n⌋ comparisons, and it moves keys only by exchanging them inside the array it
was given. It does so by turning the array into a priority queue, a binary heap laid out level by
level, and then asking that queue for its maximum n − 1 times. It is the clearest place to see how
a data structure changes the cost of an algorithm: the removal phase is the same idea as selection
sort, and the heap is what brings each choice of the maximum from a scan down to lg n.

## steps

1. Read the array as a binary tree: the key at 1-based place k has its children at 2k and 2k + 1.
2. Build a max-heap bottom-up: for every parent from the last one, place ⌊n/2⌋, to the root, sink its key, exchanging it with its larger child while that child is larger.
3. Exchange the maximum at the root with the last key of the heap; that key is now in its final place.
4. Shrink the heap by one and sink the key that replaced the root, to restore the heap.
5. Repeat until one key is left in the heap; the array is then ascending.

## complexity-interpretation

The bound counts comparisons and exchanges, every exchange two array writes. A sink compares the
two children and then the parent with the larger one, so it costs at most two comparisons per level
of a heap of height ⌊lg n⌋: the whole sort makes at most 2n⌊lg n⌋ comparisons (9,216 at the limit of
512 keys). Building the heap bottom-up is cheaper than it looks: most parents sit near the leaves
and sink only a level or two, so the construction makes at most 2n − 2ν(n) − e₂(n) comparisons, less
than 2n. Reversed input is already a heap, costing n − 1 comparisons and no exchange to build, and
keys all equal cost 3n − 6 comparisons in all. Sorted input is not a good case: it is the farthest
from a heap.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/heapsort), choose **Step** and
run the reference request below, then read each removal: the maximum taken off the root, the heap
size left and the comparisons and exchanges its sink took. Then put the keys in descending order and
run it again: the build counts show n − 1 comparisons and no exchange. Finally make every key equal
and check that the comparisons are 3n − 6.

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

## teaching

Ask learners to draw the twelve keys of the reference request as a tree before running it, and to
predict which parents will sink during the construction. The broken exercises are chosen so that the
damage is either loud or quiet: a sink towards the smaller child breaks the heap and the sorted list
with it, while leaving the root exchange out of the total keeps the list sorted and only the counts
refuse it. Say aloud what the Lean file proves: that its own list model of the removal phase returns
an ascending permutation of the input, not that this Rhai computes that model, nor anything about the
heap; the Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per removal: a grey bar over the keys still in the heap, a green mark at the
slot the maximum is exchanged into, and one amber tick for each exchange of its sink. Nothing is said
by colour alone, as the caption under the picture gives the removal's number, the key removed, its
slot, the keys left and its comparison and exchange counts as words and numbers. The result's `steps`
hold the same rows as data, so a screen reader can follow the sort removal by removal. The Step slider
moves with the arrow keys.

## objective.reversed-is-a-heap

Run Reversed: the input is already a max-heap, so the construction makes n − 1 comparisons and no write before the first exchange.

## objective.read-the-comparisons

Read the Comparisons at 512 keys: 7,604 on Random permutation, 7,958 on Already sorted, and never more than 2n⌊lg n⌋ = 9,216 on any input.

## objective.bottom-up-is-linear

Explain why building the heap bottom-up costs fewer than 2n comparisons, while each of the n − 1 removals costs up to two per level.

## misconception.sorted-is-faster

Sorted input makes heapsort faster; at 512 keys Already sorted costs 7,958 comparisons, more than the 7,604 of Random permutation.
