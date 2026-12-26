---
schema: algoglyph.i18n/v1
id: one-euro-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A measured position is never still: a pointer jitters, a camera's landmark trembles, a satellite fix
jumps by metres while its receiver lies on a table. One fixed low-pass has to choose between a calm
line at rest and a line that keeps up in motion. The One Euro filter lets the speed choose: it costs
a few operations a sample, needs no model of the motion, and is tuned by hand: `min_cutoff` first,
then `beta`.

## steps

1. The first sample passes through and starts the clock. A missing first sample reads as 0.
2. If time does not advance, repeat the last output. If the sample is missing, repeat it too, but move the clock.
3. Estimate the speed as `(x − y) / dt`, from the last output `y`, and smooth it with a low-pass at `d_cutoff`.
4. Open the cutoff: `min_cutoff + beta · |speed|`.
5. Turn the cutoff into a weight, `α = dt / (dt + τ)` with `τ = 1 / (2π · cutoff)`, and move the output by that share: `y + α · (x − y)`.

The weight is always above 0 and below 1, so the output lies between its last value and the sample.

## complexity-interpretation

Each sample of each channel costs the same small number of operations, and the only memory is the
last output, the filtered speed and one clock. That is why the filter suits a live input: the
thousandth sample is as cheap as the first. The package also records every step, so its result
grows with samples times channels; the kernel returns the outputs alone.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/one-euro-filter), choose
**Step** and run the request below, a position about every 15 seconds: rest, then a walk. Read the
weight of each update. Then set `beta` to 0 and run it again: how far behind is the last output now?

```json input
{"min_cutoff":0.005,"beta":0.0001,"d_cutoff":0.05,"t_ms":[0,15000,30200,44900,60000,75100,90000,105300],"channels":[[0,4,-3,2,21,42,60,82],[0,-5,2,1,9,22,30,41]],"missing":[]}
```

## teaching

Let learners tune by hand first: lower `min_cutoff` until the line is calm at rest, then raise `beta`
until it keeps up. Ask why `beta` must change when the same motion is given in millimetres. The first
exercise is worth a discussion: with the speed ignored, a check of the bounds alone would pass, because a
plain low-pass also moves between the last output and the sample; only recomputing the weights, as the
package's own check and the independent oracle do, notices. Lean proves the bounds for a model over the rationals, not for the script.

## accessibility

The picture has one strip per channel: dots for the samples and a line for the output. A held sample
is a hollow dot, so nothing is said by colour alone. The caption under the picture gives the update as
text: channel, sample, what was done, cutoff, weight and output. `steps` holds the same rows as data,
for a screen reader or a table. The Step slider moves with the arrow keys.

## objective.trade

See a plain low-pass trade jitter at rest for lag in motion, and read both off the same run.

## objective.rising-cutoff

Explain how a cutoff that rises with speed loosens that trade.

## objective.two-steps

Tune the filter in two steps, min_cutoff for the jitter at rest, then beta for the lag.

## misconception.steadier-is-better

A steadier line is not a better one; a low-pass steady enough at rest can trail a fast move by a sixth of a second.

## misconception.beta-has-a-unit

beta is not a pure number; it is Hz per unit of speed, so it changes with the units of the signal.
