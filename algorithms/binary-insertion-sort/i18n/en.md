---
schema: algoglyph.i18n/v1
id: binary-insertion-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Binary insertion sort asks what a faster search buys an insertion sort. The sorted prefix is
ordered, so the place of the next key can be found by binary search instead of a linear walk, and
the comparisons fall from quadratic to about n lg n. The moves do not fall at all: every key
greater than the new one still shifts one place to the right. It is the plainest example of an
algorithm whose two costs answer to different measures, and of why counting "operations" without
saying which ones misleads. It is a good choice where a comparison is expensive and a move is
cheap, such as keys compared through a long string or a callback.

## steps

1. Treat the first key as a sorted prefix of one.
2. Take the next key and search the sorted prefix by halving it: probe the middle key; if the new key is smaller, keep the left half, otherwise the right half.
3. The search ends at the slot after the last key that is not greater than the new key, so equal keys stay in their input order.
4. Shift every key from that slot to the end of the prefix one place right (one write each) and drop the new key into the gap (one more write, unless it did not move).
5. Repeat until the prefix is the whole list.

## complexity-interpretation

The bound counts comparisons and array writes separately. The i-th insertion searches i keys, so
it makes ⌊lg i⌋ or ⌊lg i⌋ + 1 probes whatever the order of the keys: on 256 reversed keys that is
Σ(⌊lg i⌋ + 1) = 1,793 comparisons, where straight insertion sort makes 32,640. The writes are
those of straight insertion sort: one per inversion, plus one drop for every key with a larger key
before it, so 32,895 on the same reversed input and none on sorted input. The sort is therefore
O(n log n) in comparisons and O(n²) in writes.

```math
C(n) = \sum_{i=1}^{n-1} \left( \lfloor \lg i \rfloor + 1 \right)
```

On reversed keys every search runs its full length, and the comparisons C add up over the prefixes of i
keys.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort),
choose **Step** and run the reference request below, then read each insertion: the key, the slot
its search found, the probes and the keys it shifted. Then reverse the list and run it again: the
probes rise only a little, while the shifts jump to n(n − 1)/2. Finally run `[2, 2, 1]` and see the
second 2 land after the first.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the shifts of a list before running it by counting its inversions, and
the probes by counting halvings of the prefix; then let them compare both with insertion sort on
the same input. The broken exercises are chosen so that the output can still look right: when the
search stops before equal keys instead of after them, the list is still sorted, yet the
independent oracle refuses the shift count, because equal keys now pass each other for nothing.
Say aloud what the Lean file proves: that its own list model returns an ascending permutation of
the input, and that the model's output on each reference case is the expected list; not that this
Rhai computes that model. The Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey band over the sorted prefix the search ran over, an
amber band over the keys it shifted and a green mark at the slot it found. Nothing is said by
colour alone, as the caption under the picture gives the insertion's number, its key, its slot and
its probe and shift counts as words and numbers. The result's `steps` hold the same rows as data,
so a screen reader can follow the sort insertion by insertion. The Step slider moves with the
arrow keys.

## objective.fewer-comparisons

Find each insertion point by binary search and watch the Comparisons readout fall far below insertion sort's on the same input.

## objective.writes-unchanged

See the Array writes stay those of insertion sort, the inversions plus the keys that move, because every larger key still shifts one place.

## objective.reversed-full-search

Count Σ(⌊lg i⌋ + 1) comparisons on Reversed, where every binary search runs its full length.

## misconception.n-log-n

Binary search makes insertion sort n log n; it cuts only the comparisons, and the writes stay quadratic.
