---
schema: algoglyph.i18n/v1
id: elliptic-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A band of frequencies is sold by the hertz, and the gap between two channels carries nothing. The filter that
needs the narrowest gap is the one that lets its gain wave on both sides of it. This is that filter.

## steps

1. Turn the `ripple` and the `loss` into one small number, how the two depths compare.
2. From its nome take the root of the `order`: that is the nome of the `selectivity`, and so the gap is known.
3. Walk Landen's steps down, take an order-th part where everything is a sine, and walk up again: the zeros and
   the lone pole.
4. For every mirrored pair make a section with two poles and two zeros; an odd order leaves one with a single pole.
5. Send every sample through all sections, each keeping two numbers for the next sample.

## complexity-interpretation

It costs what any chain of sections costs, five multiplications a section and sample. The zeros need no extra
work, since every section has room for them; they only put it to use. The elliptic functions are needed once, when the filter is
designed.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/elliptic-filter) and run the request
below. `stop` says where the fifty decibels are reached. Raise `order` by one at a time and watch `stop` come
closer to the edge of 6000, or set `loss` to 100 and watch it move away.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":6000,"order":3,"ripple":1,"loss":50,"highpass":false}
```

## teaching

Draw the gain of a Chebyshev filter and ask what is bought by the ninety decibels far from the edge. Then trade
them in. The Lean file proves with `band_turned_over` that the waves beyond the gap are the waves of the band
seen from the other side. The first broken exercise takes the zeros off their places.

## accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients. The picture has a named lane for each of the two, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.zero-on-the-circle

Explain what a zero on the unit circle does to a tone, and why the gain comes up again beyond it.

## objective.three-fix-the-fourth

Relate the order, the ripple, the loss and the width of the gap, any three of which fix the fourth.

## objective.elliptic-or-gentler

Choose between this filter and a gentler one when the shape of the wave matters.

## misconception.keeps-falling

Beyond the edge the gain does not keep falling; it comes back to the same loss again and again.

## misconception.stop-at-the-edge

The stop band does not begin at the edge; between the two lies a gap in which nothing is promised.

## misconception.loss-is-free

More loss is not free; at the same order it is paid for with a wider gap.
