---
schema: algoglyph.i18n/v1
id: tpdf-dither
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A sound is rounded to whole steps, and what is lower than half a step is lost. Add the right noise before, and it
stays, in a hiss that no longer knows anything of the sound.

## steps

1. Draw two random numbers from nought to one.
2. Add them up and take one away: noise from one step below to one step above, most often near nought.
3. Put the noise on the sample, counted in steps.
4. Round to the nearest level.

```math
d = u_1 + u_2 - 1, \qquad y = \Delta \left\lfloor \frac{x}{\Delta} + d + \frac{1}{2} \right\rfloor
```

The noise d is the sum of two random numbers less one. The sample x is counted in steps of the size Δ,
takes the noise, and goes to the nearest level.

## complexity-interpretation

Two random numbers, a sum and one rounding for each sample, and no memory at all. The random numbers are the
dearest part.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/tpdf-dither) and run the request below: a
quarter of a step, four times, with four evenly spread numbers. One of the four goes up, so the mean is right. Set
`kind` to none and all four go down.

```json input
{"samples":[0.25,0.25,0.25,0.25],"step":1,"kind":"even","uniforms":[0.125,0,0.375,0,0.625,0,0.875,0]}
```

## teaching

Two dice show seven most often and two or twelve seldom; that is the triangle. Let a class round 2.3 to whole
numbers, each after adding a number of their own from a hat with minus a half to a half. The mean of the class
comes close to 2.3, though nobody has written it.

## accessibility

The IDE shows the trace as a table, one row per sample with the noise, the level, the value and the error, so
nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.error-follows

Explain why the error of plain rounding follows the signal.

## objective.even-mends

Say what the even dither mends and what it leaves.

## objective.price-and-gain

Say what the triangular dither costs in power, and what it buys.

## misconception.not-hidden

Dither does not hide the error under noise; it changes the error itself, so that nothing of the signal is left in
its mean.

## misconception.not-in-every-respect

The error is not independent of the signal in every respect; only its mean and its power are.

## misconception.before-rounding

The noise has to be added before rounding; added after it, it mends nothing.
