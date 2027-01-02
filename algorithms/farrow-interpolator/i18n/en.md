---
schema: algoglyph.i18n/v1
id: farrow-interpolator
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A delay of three and a quarter samples, and at the next sample a little more. The sound has to be read between its
samples, each time at another place, and the filters that do it never change.

## steps

1. Cut the delay into whole samples and a part below one.
2. Go back by the whole samples and take four samples there: two around the place and one more on either side.
3. Let four fixed filters give the coefficients of the cubic through them.
4. Read the cubic at the part, by Horner's rule.

```math
y = \bigl( (c_3 p + c_2)\,p + c_1 \bigr)\,p + c_0
```

The value y is the cubic at the part p: start with the highest coefficient, and three times multiply by
p and add the next one.

## complexity-interpretation

Every sample costs the same, whether the delay stands still or races. Only the memory grows with the longest delay.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator) and run the request
below, one click of 16 delayed by a sample and a half. It comes out as -1, 9, 9, -1: these are the weights of a
place half-way. Change the third delay to 2 and only the third value changes.

```json input
{"samples":[16,0,0,0,0],"delays":[1.5,1.5,1.5,1.5,1.5]}
```

## teaching

Put four dots on squared paper and draw a smooth curve through them by hand. Ask for the height between the two in
the middle, first half-way, then at a quarter. The curve is drawn once; only the finger moves.

## accessibility

The IDE shows the trace as a table, one row per sample with the place, the part, the four coefficients and the
value, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.whole-and-part

Explain how a delay is cut into whole samples and a part, and what each of the two decides.

## objective.filters-stay

Say why the four filters do not have to know the delay.

## objective.which-tones

Say which tones are read well between two samples, and which are not.

## misconception.a-cubic-each

The cubic is not laid through the signal once; every output has a cubic of its own through the four samples around
its place.

## misconception.bends-the-pitch

A moving delay does more than shift the sound; while it changes, it also bends the pitch.

## misconception.not-rounding

More exact arithmetic does not remove the miss for high tones; four samples do not hold enough of them.
