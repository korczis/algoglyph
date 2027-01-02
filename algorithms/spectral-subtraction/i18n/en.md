---
schema: algoglyph.i18n/v1
id: spectral-subtraction
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A fan, a tape's hiss, an engine: such noise stays the same while a voice comes and goes. It can be learnt in a
pause and taken away from everything that follows.

## steps

1. Cut the signal into frames that overlap by half, fade each in and out, and transform it.
2. Take the mean magnitude of every frequency over the frames in which nobody speaks.
3. Weaken every frequency of every frame by that mean, but never below the floor, and keep its phase.
4. Transform back and add the halves that overlap.

```math
G_k = \max \left( \beta, 1 - \gamma\,\frac{N_k}{\lvert X_k \rvert} \right)
```

The gain G of a frequency is one less the share of its magnitude that is noise, taken γ times (`over`),
but never below the floor β. Here N is the mean magnitude of the noise.

## complexity-interpretation

Every sample lies in two frames, and each frame goes through a transform there and back. So a sample costs about
four times the logarithm of the frame's length, however long the recording is.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction) and run the request
below. The first eight samples are a steady hum, and every frequency of it has magnitude 2. With over at 1 and
no floor, nothing is left of its first six values, and the loud ones after it come through a little weaker.

```json input
{"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18,4,12,0,14],"frame":4,"quiet":8,"over":1,"floor":0}
```

## teaching

Record a fan and then a sentence beside it. Let the class choose how often the noise is taken and vote on what
sounds best. The measured error and the vote need not agree, which is worth a talk.

## accessibility

The IDE shows the trace as a table, one row per frame with its start and its energy before and after, so nothing
depends on colour. The Step slider moves through the frames with the arrow keys.

## objective.learn-in-the-pause

Explain why the noise is learnt where nobody speaks.

## objective.halves-add-to-one

Say why frames under a window that overlap by half give the signal back when nothing is taken.

## objective.noise-against-voice

Weigh the noise that stays against the voice that goes.

## misconception.once-is-not-all

Taking the mean of the noise once does not remove it; its magnitude varies around the mean, and what stands above it stays.

## misconception.phase-stays

The phase is not cleaned; every frequency keeps the phase of the noisy signal.

## misconception.more-is-better

Taking more is not always better; past a point more of the voice is lost than of the noise.
