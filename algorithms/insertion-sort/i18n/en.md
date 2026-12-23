---
schema: algoglyph.i18n/v1
id: insertion-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Insertion sort is how most people sort a hand of cards: take the next card and slide it left until
it sits after a card that is not larger. It is quadratic in the worst case, yet it is the sort the
fast sorts hand their small subarrays to, because its work follows the disorder of the input: on
input that is already nearly in order it does almost nothing. It is also stable and needs no second
array, and every quantity it reports can be predicted from the input alone, which makes it the
clearest place to learn what an inversion is.

## steps

1. Treat the first key as a sorted prefix of length one.
2. Take the next key `key` at position `i` and compare it with the key just left of it.
3. While that key is larger than `key`, shift it one place right (one array write) and compare with the next key to the left.
4. Stop at the first key that is not larger, or at the left end; drop `key` into the gap (one more write, only if anything shifted).
5. Repeat for every position up to the last; the prefix grows by one key each time and stays sorted.

## complexity-interpretation

The bound counts comparisons and array writes. Each shift removes exactly one inversion, a pair of
keys in the wrong order, so the shifts equal the inversions of the input. Each key past the first
also makes one comparison that stops its slide, unless it is smaller than every key before it and
slides to the left end. So already sorted input costs n − 1 comparisons and no write, reversed input
costs n(n − 1)/2 comparisons and n(n − 1)/2 + n − 1 writes (32,640 and 32,895 at the limit of 256
keys), and random input about n²/4 of each.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/insertion-sort), choose
**Step** and run the reference request below, then read each insertion: the key, the comparisons and
shifts it took and the slot it dropped into. Then sort the list in ascending order first and run it
again: every row shows one comparison and no shift. Finally reverse the list and check that the
shifts equal n(n − 1)/2.

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

## teaching

Ask learners to count the inversions of a short list by hand before running it, then compare their
count with `shifts`. The broken exercises are chosen so that the output can still look right: when
equal keys are allowed to pass each other, the list is still sorted, yet the independent oracle
refuses the shift count, which is how a lost stability shows up on plain integers. Say aloud what the
Lean file proves: that its own list model returns an ascending permutation of the input, not that
this Rhai computes that model; the Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey band over the sorted prefix, amber over the keys that
shifted right and a green mark at the slot where the key dropped. Nothing is said by colour alone, as
the caption under the picture gives the insertion's number, its key, the slot and its comparison and
shift counts as words and numbers. The result's `steps` hold the same rows as data, so a screen
reader can follow the sort insertion by insertion. The Step slider moves with the arrow keys.

## objective.count-best-and-worst

Count n − 1 comparisons and no writes on Already sorted, and n(n − 1)/2 comparisons on Reversed.

## objective.writes-are-inversions

Read the Array writes as the inversions plus the keys that move: one shift per inversion and one write that drops each moved key into its slot.

## objective.nearly-sorted

Watch Nearly sorted finish almost at once, since the work follows the inversions.

## misconception.always-quadratic

Insertion sort is quadratic on every input; on nearly sorted input its work is close to linear.
