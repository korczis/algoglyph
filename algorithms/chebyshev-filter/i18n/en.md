---
schema: algoglyph.i18n/v1
id: chebyshev-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Two stations lie side by side, and only one is wanted. A level gain is of little use if the neighbour comes
through; a decibel up or down within the band nobody hears. This filter takes that decibel and buys with it
the steepest fall its poles can give.

## steps

1. Turn the `ripple` into the weight e of the polynomial, and that into the ellipse's half `width`.
2. Turn the band's edge into the tangent `k` of its angle.
3. For an odd `order` make a section with the pole on the axis; for each mirrored pair make one with two.
4. For an even order turn the first section down by the ripple.
5. Send every sample through all sections, each keeping two numbers for the next sample.

```math
k = \tan \frac{\pi f_c}{f_s}
```

Here k is the tangent of the angle of the band's edge, which is `cutoff` over `sample_rate` as a part of
half a turn.

## complexity-interpretation

It costs what any chain of sections costs, five multiplications a section and sample. The gain is in the
order: four poles with a decibel of ripple do nearly what seven do without.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter) and run the request
below, a constant through two poles. The `value` rises past its goal and settles towards 0.891, one decibel
under one, because an even order starts at the bottom of a wave. Change `order` to 3 and it settles
towards 1.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":8000,"order":2,"ripple":1,"highpass":false}
```

## teaching

Draw T of the fourth degree between -1 and 1 and count the swings; then square it, weigh it and put it under
one. The waves of the gain are there before any filter is. The Lean file proves with `equal_waves` that they
are all of one height. The first broken exercise puts the poles back on a circle.

## accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients, so nothing depends on colour. The Step slider moves
through the samples with the arrow keys.

## objective.even-waves-grow-fastest

Explain why a polynomial that waves evenly within the band grows the fastest beyond it.

## objective.ripple-and-ellipse

Relate the ripple allowed to the width of the ellipse on which the poles lie.

## objective.level-or-steep

Choose between a level band and a steep edge for a task.

## misconception.edge-is-half-power

The edge is not where the power is halved; it is where the gain leaves the ripple.

## misconception.ripple-is-an-error

The ripple is not a flaw of the arithmetic; it is the price agreed on, and every wave uses all of it.

## misconception.even-starts-at-one

An even order does not start at a gain of one; it starts at the bottom of a wave.
