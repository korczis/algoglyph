---
schema: algoglyph.i18n/v1
id: halfband-decimation
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Coming down from two million samples to fifty thousand in one step takes a filter of hundreds of
coefficients at the highest rate. In steps of two, each filter is short, each runs at half the rate of the
one before, and half of its coefficients are zero. That is why receivers, sound converters and
image pyramids go down by twos.

## steps

1. Wait for two samples; the `centre` is the one 2K − 1 places before the newest.
2. Take half of it.
3. For every coefficient of `side`, add the two samples at its distance, then multiply once.
4. The half and the `pairs` make the value; the samples at even distances are never read.
5. Read `passes` and `stops`: a constant is to give one and the fastest alternation nothing.

```math
y = \frac{x_c}{2} + \sum_{k=0}^{K-1} h_k \bigl( x_{c-d_k} + x_{c+d_k} \bigr), \qquad d_k = 2k + 1
```

The value is half of the middle sample, plus each of the K coefficients in `side` times the two samples
at its odd distance d.

## complexity-interpretation

A general filter of the same length would multiply almost four times as often. In a chain by twos the
first stage costs as much as all the later ones together, since each runs half as often as the one
before; so the first ones are made short, and only the last is steep.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/halfband-decimation) and run the
request below: a constant of two with the fastest alternation of one laid over it. After the first outputs
every value is 2 and the alternation is gone. Then set `side` to one coefficient, 0.25: still 2. Change it
to 0.2 and read in `passes` and `stops` how much is lost and how much comes through.

```json input
{"samples":[3,1,3,1,3,1,3,1,3,1,3,1],"side":[0.28125,-0.03125]}
```

## teaching

Let learners turn every other sample round on paper and filter both rows; the outputs add up to the middle
sample, and then the side can be crossed out as it cancels. The rest is a consequence. The
broken exercise reaches to the even distances; ask which signal would not show it. Say aloud that the Lean
file proves the law of the two gains for every side, so no design can escape it.

## accessibility

The IDE shows the trace as a table, one row per output with the middle sample, the sum from the pairs and
the value, so each output can be checked by one addition. `passes`, `stops` and `multiplications` are
single values a screen reader announces. The Step slider moves through the outputs with the arrow keys.

## objective.why-zeros

Explain why half of the coefficients are zero when the filter cuts at a quarter of the sample rate.

## objective.gain-of-the-fold

Predict the gain of the tone that folds from the gain of the wanted one.

## objective.count-the-savings

Count the multiplications the zeros and the mirror image save.

## misconception.stops-at-once

The filter does not stop what lies just above the new half rate; there it still passes nearly a half.

## misconception.ripples-apart

The ripple in the band cannot be chosen apart from that in the stopband; the one is the other's mirror image.

## misconception.about-a-half

The middle coefficient is a half exactly, not about a half, whatever the design.
