---
schema: algoglyph.i18n/v1
id: library-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Insertion sort is slow because every insertion moves every larger key. A librarian who leaves a
little space after each book avoids that: a new book only pushes its neighbours as far as the next
empty slot. Library sort (Bender, Farach-Colton and Mosteiro, 2004) is that idea made precise: keep
the sorted keys on a shelf with gaps, find each key's place by binary search, shift only up to the
nearest gap, and spread the shelf out again whenever the number of keys doubles. It is the clearest
example of buying time with space, and of a bound that holds only with high probability, since the
published version inserts the keys in random order.

## steps

1. Make a shelf of 2n + 2 cells, all empty.
2. Before the keys numbered 1, 2, 4, 8, … (counting from 0), rebalance: take the keys on the shelf in order and put the j-th in cell 2j + 1, so a gap follows each.
3. Find the new key's place by a halving search over the used part of the shelf: probe the middle cell, or the first occupied cell after it; keep the half that holds the place, which is after the last key not greater than the new one.
4. If that cell is a gap, put the key there. Otherwise shift the keys from there up to the nearest gap on the right one cell right, or, when there is none, the keys down to the nearest gap on the left one cell left, and put the key in the freed cell.
5. When every key is on the shelf, copy the keys back to the array in shelf order.

## complexity-interpretation

The bound counts probes, array writes and auxiliary writes, the cells of the shelf whose key
changes. The array is written only by the copy back, so there are exactly n array writes on every
input, and exactly ⌊lg(n − 1)⌋ + 1 rebalances. The probes are about lg of the used shelf per key.
The shifts depend on where the gaps are: on Already sorted every key lands in a gap at the right
end and nothing shifts (384 auxiliary writes at 256 keys), while on Reversed every key goes to the
left end, where the gaps run out between rebalances (22,101 auxiliary writes at 256 keys). The
published O(n log n) bound assumes random insertion order; this package inserts in input order,
so that bound is not guaranteed here.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/library-sort), choose
**Step** and run the reference request below, then read each insertion: the key, the cell it landed
in, its probes, the keys it shifted and whether a rebalance came just before it. Then sort the list
first and run it again: no key shifts. Finally reverse it and watch the shifts pile up at the left
end until the next rebalance.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the rebalances and the array writes of any list of n keys before running
it: both follow from n alone. Then ask which inputs make keys shift, and let them check it on
Already sorted and Reversed. The broken exercises are chosen so that the output can still look
right: with the rebalances removed the list is still sorted, since a gap is always left on the
right, yet the independent oracle refuses the rebalance count and the replayed shelf. Say aloud
what the Lean file proves: that its own list model, with the gaps abstracted away, returns an
ascending permutation of the input, and that its output on each reference case is the expected
list; not that this Rhai computes that model, and nothing about the gaps. The Rhai is
conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey band for the whole shelf, a green mark at the cell
the key landed in, an amber band over the keys it shifted and a thin blue line above the row when a
rebalance came first. Nothing is said by colour alone, as the caption under the picture gives the
insertion's number, whether a rebalance came first, the key, its cell, its probes and the keys it
shifted as words and numbers. The result's `steps` hold the same rows as data, so a screen reader
can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## objective.watch-the-strip

Watch the auxiliary strip: each key is placed by binary search and shifts only as far as the nearest gap.

## objective.spread-on-doubling

See the shelf spread out again after 1, 2, 4, 8 and further powers of two insertions, one phase each in the Phase readout.

## objective.n-array-writes

Count exactly n array writes on every input: every shift is an auxiliary write, and the array is written only by the final copy.

## misconception.always-n-log-n

Library sort is n log n on every input; the published bound holds with high probability, not deterministically.
