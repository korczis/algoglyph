---
schema: algoglyph.i18n/v1
id: comb-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Comb sort keeps bubble sort's compare-and-exchange but starts with keys far apart. The first pass
compares keys a gap of about n/1.3 apart, and the gap shrinks by the factor 1.3 before every pass,
so small keys near the end jump forward early instead of creeping one place per pass. When the gap
reaches 1 the passes are plain bubble passes, repeated until one exchanges nothing. It shows how
much of a simple sort's cost comes from keys that have far to travel, and why a well-chosen
sequence of gaps can remove most of it; the factor 1.3 itself is an empirical choice.

## steps

1. Start with the gap equal to n.
2. Shrink the gap to ⌊10g/13⌋, but never below 1.
3. Compare every key with the key one gap further on and exchange them when the first is larger (two array writes).
4. If the gap is greater than 1, go back to step 2.
5. At gap 1, repeat the pass until one exchanges nothing; then stop.

```math
g \leftarrow \max \left( 1, \left\lfloor \frac{10g}{13} \right\rfloor \right)
```

The gap g shrinks to ten thirteenths of itself, rounded down, and never below 1.

## complexity-interpretation

The bound counts comparisons and array writes. A pass with gap g compares the n − g pairs that
are g apart, so the comparisons are the sum of n − g over the gaps passed. The gaps until the first
1 follow from n alone, so sorted input costs exactly one pass per gap and no write: 16 keys pass at
12, 9, 6, 4, 3, 2 and 1. Only the number of extra passes at gap 1 depends on the data. Exchanges
across a gap jump over the keys between, so the sort is unstable and the writes are not tied to
the inversions.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/comb-sort), choose
**Step** and run the reference request below, then read each pass: its gap, its comparisons and
its exchanges. Then sort the list first and run it again: one pass per gap, no exchange.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to write the gap sequence of their list before running it, starting at n and taking
⌊10g/13⌋ each time, and to predict the comparisons as the sum of n − g; the trace checks both. The
broken exercise that shrinks the gap by 1.2 still sorts the list, and the independent oracle
refuses it by its gaps, which are part of the contract. Say aloud what the Lean file proves: that
its own model returns an ascending permutation of the input, and that each reference case comes out
of that model as stated; not that this Rhai computes the model.

## accessibility

The picture draws one row per pass: a band over the keys that start a compared pair, light amber
when the pass exchanged and grey when it was quiet, with a green mark as wide as the gap. Nothing is
said by colour alone: the caption under the picture gives the pass's number, its gap, its
comparisons and its exchanges, in words and numbers. The result's `steps` hold the same rows as
data, so a screen reader can follow the sort pass by pass. The Step slider moves with the arrow
keys.

## objective.shrinking-gap

Watch long exchanges across a wide gap give way to short ones as the gap shrinks by the factor 1.3.

## objective.sorted-per-gap

Count on Already sorted one pass of n − g comparisons per gap g and no writes at all.

## objective.phase-passes

Count the passes in the Phase readout, one per gap, and the extra passes at gap 1 that the final bubble phase needs.

## misconception.optimal-factor

The shrink factor 1.3 is an analysed optimum; it is a common empirical choice.
