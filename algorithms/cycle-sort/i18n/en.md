---
schema: algoglyph.i18n/v1
id: cycle-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Cycle sort minimises one thing: array writes. It finds each key's final place by counting the
keys smaller than it, writes it there, picks up the key it displaced and carries on until the cycle
closes. Every key out of place is written exactly once, straight to where it belongs, and a key
already in place is never touched, so the writes equal the positions where the input and the
sorted list differ. That matters where writing is expensive, such as flash memory, and it comes at
a clear price: counting places costs at least n(n − 1)/2 comparisons on every input.

## steps

1. Take start position 0 and pick up its key.
2. Count the keys after the start that are smaller: start plus that count is the key's place; move past keys equal to it already there.
3. If the place is the start itself, the key is already in place: go to the next start.
4. Otherwise write the key to its place (one array write), pick up the key that was there and find its place the same way.
5. Repeat until a key's place is the start: the cycle is closed. Then go to the next start, up to the second last.

## complexity-interpretation

The bound counts comparisons and array writes. Each start counts the keys after it, so every
input costs at least n(n − 1)/2 comparisons, exactly that on sorted input where no cycle opens;
following a cycle repeats the count for every key it moves. The writes need no simulation: they are
the positions where the input differs from its sorted order, never more than n. Reversed input
breaks into cycles of two, each key trading places with its mirror: eight keys take eight writes in
four cycles.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cycle-sort), choose
**Step** and run the reference request below, then read each start: the key it held, the writes of
its cycle and its comparisons. Then run `[2, 3, 4, 5, 1]`: one cycle of five writes.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to write the sorted list under the input and circle the positions that differ: that
is every write the sort will make, before it runs. Then follow one cycle by hand from its start.
The broken exercise that stops skipping equal keys still sorts the list, yet writes a key onto an
equal one, and the independent oracle refuses the write count. Say aloud what the Lean file proves:
that its own list model returns an ascending list with every key as often as the input, and that
each reference case comes out of that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per start position: a grey band over the positions before the start, a
light amber band over the rest, a darker amber bar as long as the cycle's writes and a green mark at
the start. Nothing is said by colour alone: the caption under the picture gives the start, its key,
the writes of its cycle or that the key was already in place, and its comparisons, in words and
numbers. The result's `steps` hold the same rows as data, so a screen reader can follow the sort
start by start. The Step slider moves with the arrow keys.

## objective.writes-out-of-place

Read the Array writes as the number of keys out of place: each is written once, straight to its final position, and never more than n.

## objective.comparisons-quadratic

Count at least n(n − 1)/2 comparisons on every input, and exactly that with no write on Already sorted.

## objective.reversed-cycles

See Reversed break into cycles of two, each key trading places with its mirror, while Random permutation forms long cycles.

## misconception.few-writes-little-work

Few writes mean little work; the comparisons stay quadratic on every input, Already sorted included.
