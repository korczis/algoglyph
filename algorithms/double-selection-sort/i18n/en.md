---
schema: algoglyph.i18n/v1
id: double-selection-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Double selection sort runs selection sort from both ends at once: one scan of the unsorted middle
finds its smallest and its largest key, and both are exchanged to the ends, so the middle shrinks
by two keys a pass. It is a good test of a tempting idea, that finding two extremes at once halves
the work. It halves the passes, but a key that is not a new minimum must still be compared with the
maximum, so the comparisons stay of order n². One case needs care: when the maximum starts where
the minimum is about to go, the first exchange moves it.

## steps

1. Let the middle be the whole list.
2. Scan the middle once: compare each key with the smallest so far and, when it is not smaller, with the largest so far; keep the leftmost minimum and the rightmost maximum.
3. Exchange the minimum to the left end of the middle (two array writes) unless it is already there.
4. If the maximum was at the left end, it has just moved to where the minimum was; exchange it from there to the right end unless it is already there.
5. Shrink the middle by one key at each end and repeat while it holds at least two keys.

## complexity-interpretation

The bound counts comparisons and array writes. The passes are ⌊n/2⌋. A pass over a middle of
length m compares each key after the first once or twice, once when it is a new minimum, so it
makes between m − 1 and 2(m − 1) comparisons. Summed, that is between ⌊n²/4⌋ comparisons, on
reversed input where every key is a new minimum, and 2⌊n²/4⌋ on sorted input. A pass makes at
most two exchanges, so the writes are at most 4⌊n/2⌋.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/double-selection-sort),
choose **Step** and run the reference request below, then read each pass: its middle, the minimum
and maximum it found, its comparisons and exchanges. Then run `[9, 1, 5, 3, 7]`, where the maximum
starts at the left end, and read how the first pass still places it.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the comparisons of sorted and reversed input of the same length before
running them, and to explain why sorted input costs twice as much. The broken exercise that
removes the fix for a maximum at the left end shows why the fix exists: the minimum is then sent to
the right end and the output is no longer sorted, which the independent oracle names. Say aloud what
the Lean file proves: that its own list model returns an ascending permutation of the input, and
that each reference case comes out of that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per pass: grey bands over the keys already placed at both ends, a light
amber band over the middle the pass scanned, a green mark at the minimum and a blue mark at the
maximum it found. Nothing is said by colour alone: the caption under the picture gives the pass's
number, its middle, where it found the minimum and the maximum, its comparisons and its exchanges,
in words and numbers. The result's `steps` hold the same rows as data, so a screen reader can
follow the sort pass by pass. The Step slider moves with the arrow keys.

## objective.two-bands

Watch the two sorted bands close in from both ends, two keys placed per pass.

## objective.comparisons-range

Count between ⌊n²/4⌋ comparisons on Reversed, every key a new minimum, and 2⌊n²/4⌋ on Already sorted, every key also checked against the maximum.

## objective.writes-bound

See the Array writes stay at most 4⌊n/2⌋, two exchanges per pass.

## misconception.halves-comparisons

Finding both extremes in one pass halves the comparisons; it halves the passes, and the comparisons stay of order n².
