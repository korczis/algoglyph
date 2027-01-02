---
schema: algoglyph.i18n/v1
id: zero-phase-filtfilt
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

When did the heart beat, when did the ground begin to shake? A filter cleans the curve and shifts it. Run it
back over the recording and the shift is gone.

## steps

1. Take the first value off every sample.
2. Send the samples through all sections, from the first to the last.
3. Give back the first value times the gain of the whole row.
4. Do the same from the last sample to the first, with the last value of the result and each section turned over.

```math
y_n = b_0 x_n + b_1 x_{n-1} + b_2 x_{n-2} - a_1 y_{n-1} - a_2 y_{n-2}
```

One section gives the last three inputs and the last two outputs, each times one of its five numbers.

## complexity-interpretation

Twice the work of filtering once, and room for the whole recording. The length of the delay that is taken back
does not matter.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt) and run the request
below, one click of 8 in the middle. The first pass leaves 4, 2, 1 and a half behind the click and nothing before
it. After both there is something on both sides. Set `settled` to false and compare the last samples.

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

## teaching

Draw a click on a strip of paper and smear it to the right with a finger. Turn the strip round and smear it to
the right again. The blot is wider now, and its middle is where the click was.

## accessibility

The IDE shows the trace as a table, one row per sample with the value after one pass and after both, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.delay-taken-back

Explain how a second pass from the end takes back the delay of the first.

## objective.strength-squared

Say what two passes do to the strength of a tone at the edge.

## objective.start-of-their-own

Say why the ends of a recording need a start of their own.

## misconception.not-one-pass

The two passes do not leave the strength as one pass has it; it is squared, so the edge lies lower.

## misconception.not-live

It cannot be done live, because the second pass starts at the last sample.

## misconception.both-sides

No delay does not mean no trace of an event before it; an edge is blurred to both sides.
