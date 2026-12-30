---
schema: algoglyph.i18n/v1
id: butterworth-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Everybody who measures or records wants to drop what lies above some frequency and leave the rest as it
was. Most simple filters colour what they keep. This one keeps it as level as its number of poles allows,
which is why it is the default in so many instruments.

```math
\lvert H(f) \rvert = \frac{1}{\sqrt{1 + \left( \dfrac{\tan(\pi f / f_s)}{\tan(\pi f_c / f_s)} \right)^{2n}}}
```

The gain at the frequency f is one over the root of one plus a power. The ratio of the two tangents is
small below the cut-off and 1 at it, so the gain there is the root of a half for every order n.

## steps

1. Turn the cut-off into the tangent `k` of its angle, so that the transform puts it back in place.
2. For an odd `order` make a section with one pole.
3. For each pair of poles take the damping from its angle on the circle and make a section with two.
4. Send every sample through all sections, each keeping two numbers for the next sample.

```math
k = \tan \frac{\pi f_c}{f_s}, \qquad \delta_i = 2 \sin \frac{\pi (2i + 1)}{2n}
```

Here k is the tangent of the angle of the cut-off, and δ is the damping of the pair of poles number i,
taken from its angle on the circle.

```math
y_t = b_0 x_t + b_1 x_{t-1} + b_2 x_{t-2} - a_1 y_{t-1} - a_2 y_{t-2}
```

Each output of a section is the last three inputs and the last two outputs, each times its coefficient.

## complexity-interpretation

Each section costs five multiplications a sample, whatever the cut-off. Eight poles take twenty; a filter
without feedback of the same steepness would take a hundred or more.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/butterworth-filter) and run the
request below, a single click through one pole at a quarter of the sample rate. The `value` is a half, a
half again, and then nothing. Change `order` to 3 and the click rings on, with its sign turning.

```json input
{"samples":[1,0,0,0,0,0],"sample_rate":48000,"cutoff":12000,"order":1,"highpass":false}
```

## teaching

Multiply the sizes of the two sections of order four on paper, with the squares of the dampings adding to 4
and multiplying to 2, and watch the middle powers go. The Lean file has the same step as `flat_four`. Then
let the class guess what two filters of order two in a row give at the cut-off, and run the first broken
exercise.

## accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients, so nothing depends on colour. The Step slider moves
through the samples with the arrow keys.

## objective.poles-and-flatness

Explain why evenly spaced poles give a gain without a ripple.

## objective.sections-of-two

Split a filter of any order into sections of two poles and say why one does.

## objective.cost-in-time

Foresee what a steeper edge costs in time.

## misconception.cutoff-is-the-start

The cut-off is not where the filter begins to act; there the power is already halved, whatever the order.

## misconception.higher-is-better

A higher order is not simply better; it rings longer and overshoots more at an edge.

## misconception.two-twos-are-four

Two filters of order two, one after the other, are not one of order four; the dampings differ.
