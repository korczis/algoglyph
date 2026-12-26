---
schema: algoglyph.i18n/v1
id: circle-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Circle sort compares keys in mirrored pairs: the first with the last, the second with the second
last, and so on towards the middle, then does the same inside each half, recursively. A whole sweep
of circles is repeated until one exchanges nothing. Its interest is that the shape of a sweep, and
so its comparisons, depends on n alone; only the number of sweeps depends on the keys, and nobody
has proved how many are needed. It is a small, honest example of an algorithm that is easy to run
and still open to analyse.

## steps

1. If there are fewer than two keys, stop.
2. Sweep: over the whole list, compare each key with its mirror from the other end and exchange them when the left one is larger (two array writes); with an odd length, compare the middle key with its right neighbour.
3. Split the range in two halves and sweep each half the same way, down to single keys.
4. If the whole sweep exchanged nothing, the keys are sorted: stop. Otherwise sweep again.

## complexity-interpretation

The bound counts sweeps, comparisons and array writes. One sweep compares ⌈len/2⌉ pairs in every
circle of its halving tree, a number that depends on n only, so the comparisons are the sweeps
times that number: one sweep and (n/2) lg n comparisons on sorted input when n is a power of two,
12 for eight keys. Each exchange is two writes. How many sweeps a worst input needs is not known:
no analysis bounds it, and the contract only checks that the sweeps stop at the first quiet one.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/circle-sort), choose
**Step** and run the reference request below, then read each sweep: its comparisons, always the
same, and its exchanges, falling to none. Then run eight keys in reverse order and watch the first
sweep turn them round.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to compute the comparisons of one sweep by hand, ⌈len/2⌉ for the whole range and then
for each half, before running anything; every row of the trace must show that number. Then ask
what changes from input to input: only the number of rows. The broken exercise that always runs a
second sweep still sorts the list, and the independent oracle refuses its sweep count. Say aloud
why the sweeps end, as the Lean file proves it: every exchange moves a larger key to the right, so the
sum of the keys weighted by their positions grows, and it cannot grow for ever.

## accessibility

The picture draws one row per sweep: a grey band over every position the sweep visited and a
darker amber bar as long as the sweep's exchanges are many. Nothing is said by colour alone: the
caption under the picture gives the sweep's number, its comparisons and its exchanges, in words
and numbers, and says when a sweep found the keys sorted. The result's `steps` hold the same rows as
data, so a screen reader can follow the sort sweep by sweep. The Step slider moves with the arrow
keys.

## objective.sweeps

Count the sweeps in the Phase readout: every sweep makes the same comparisons, so the Comparisons readout is the sweeps times one sweep's.

## objective.sorted-one-sweep

See Already sorted cost one sweep and no writes, (n/2) lg n comparisons when n is a power of two.

## objective.reversed-two-sweeps

Watch Reversed turned round by the very first circle: two sweeps and 2⌊n/2⌋ array writes.

## misconception.logarithmic-sweeps

The number of sweeps is known to be logarithmic; the author claims it without a proof, and no analysis bounds it.
