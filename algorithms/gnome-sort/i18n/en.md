---
schema: algoglyph.i18n/v1
id: gnome-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Gnome sort sorts with one position and no nested loop: step forward while the two keys around you
are in order, and when they are not, swap them and step back. It is insertion sort carried out by
exchanges of neighbours, and that makes its work readable from the input alone. Each key that
arrives is carried back past exactly the larger keys before it, one exchange each, and the walk
then pays one comparison for every step back to return to where it was. It is a small lesson in how
a loop's structure can change while the work stays the same.

## steps

1. Start at position 0, where there is nothing to the left: step forward.
2. Compare the key at the position with its left neighbour.
3. If they are in order (the left key is not larger), step forward.
4. Otherwise exchange them (two array writes) and step back one place.
5. Stop when the position walks past the last key.

## complexity-interpretation

The bound counts comparisons and array writes. Every exchange removes one inversion, so the
exchanges are the inversions of the input and the writes twice that: none on sorted input,
n(n − 1) on reversed. A key carried back past e larger keys costs e comparisons on the way back
and e + 1 on the way forward again, one fewer when it reaches position 0, where the step forward is
free. So the comparisons are twice the inversions plus n − 1, less one for every key smaller than
all the keys before it: n − 1 on sorted input and n(n − 1) on reversed.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gnome-sort), choose
**Step** and run the reference request below, then read each key: where it started, where it came
to rest, its exchanges and the comparisons of its walk. Then run `[5, 4, 3]` and watch both keys
travel all the way to position 0.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to write under each key how many larger keys stand before it, and to predict from
that number where the key comes to rest and what its walk costs, before running anything. The
broken exercise that restarts the walk from the left after every exchange still sorts the list; the
independent oracle refuses it because the comparisons no longer follow from the inversions. Say
aloud what the Lean file proves: that its own list model returns an ascending permutation of the
input, and that each reference case comes out of that model as stated; not that this Rhai computes
the model.

## accessibility

The picture draws one row per key: a grey band over the keys the walk has already passed, a
darker amber band over the way the key was carried back and a green mark where it came to rest.
Nothing is said by colour alone: the caption under the picture gives the key, where it started,
where it came to rest, its exchanges and its comparisons, in words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort key by key. The Step
slider moves with the arrow keys.

## objective.writes-are-inversions

Read the Array writes as twice the inversions: each exchange of neighbours removes exactly one.

## objective.comparisons-between

Count the comparisons between twice the inversions and twice the inversions plus n − 1, the extra ones from the walk forward over keys already seen.

## objective.versus-insertion

Compare with insertion sort on Nearly sorted to see the price of exchanges instead of shifts.

## misconception.method-of-its-own

Gnome sort is a method of its own; it removes the same inversions as insertion sort, one exchange each.
