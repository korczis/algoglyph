---
schema: algoglyph.i18n/v1
id: selection-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Selection sort is the sort a person does when they look over everything that is left, pick the
smallest and put it next: find the minimum, exchange it into place, repeat. Its comparisons do not
depend on the input at all, so it is the clearest example of an algorithm whose cost is fixed by the
size alone. Its exchanges are the opposite: at most one per position, n − 1 at most, fewer than any
other elementary sort, which is why it still has a use when a write costs much more than a
comparison. It is also the plainest example of an unstable sort: one long exchange can carry a key
past an equal one.

## steps

1. Start at position 0; everything from there to the end is the unsorted rest.
2. Scan the rest once, comparing each key with the smallest found so far; keep the leftmost of tied minima.
3. If that minimum is not already at the position, exchange the two keys (two array writes); otherwise write nothing.
4. Move to the next position; the filled prefix grows by one key and holds the smallest keys in order.
5. Stop when one key is left: it is the largest and already in place.

## complexity-interpretation

The bound counts comparisons and array writes. The pass for position i compares each of the
n − 1 − i keys after it once, so every input costs n(n − 1)/2 comparisons: 32,640 at the limit of
256 keys, sorted or not. A pass exchanges only when the key at its position is not the smallest of
the rest, so the exchanges are the positions that do not already hold their sorted key when the pass
reaches them. On distinct keys that is n minus the number of cycles of the permutation: none on
sorted input, ⌊n/2⌋ on reversed input, n − 1 on a rotation by one, the worst case of 2(n − 1) writes.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/selection-sort), choose
**Step** and run the reference request below, then read each pass: the position it fills, the
minimum it selected, its comparisons and whether it exchanged. Then sort the list in ascending order
first and run it again: the comparisons stay at 66 and no pass exchanges. Finally run `[2, 2, 1]`
and watch the first 2 land behind the second one.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the comparisons of any list of n keys before running it, then to predict
the exchanges by walking the sorted list left to right and asking, at each position, whether the key
already there is the one that belongs. The broken exercises are chosen so that the output can still
look right: when the scan keeps the last of tied minima instead of the first, the list is still
sorted, yet the independent oracle refuses the exchange count, because equal keys are now exchanged
for nothing. Say aloud what the Lean file proves: that its own list model returns an ascending
permutation of the input, not that this Rhai computes that model; the Rhai is conformance-tested by
the oracle and the reference cases.

## accessibility

The picture draws one row per pass: a grey band over the filled prefix, a light amber band over the
rest the pass scanned, a green mark at the position it fills and, when it exchanged, an amber mark
where the minimum came from. Nothing is said by colour alone, as the caption under the picture gives
the pass's number, its key, the position, where the key came from and its comparison count as words
and numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
pass by pass. The Step slider moves with the arrow keys.

## objective.count-every-pair

Count n(n − 1)/2 comparisons on every input, Already sorted included.

## objective.writes-at-most

See the Array writes stay at most 2(n − 1): at most one exchange per position, two writes each.

## misconception.sorted-is-faster

Sorted input makes selection sort faster; it compares exactly as much, and only the writes drop to none.
