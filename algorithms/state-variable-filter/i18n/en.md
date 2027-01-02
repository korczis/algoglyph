---
schema: algoglyph.i18n/v1
id: state-variable-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A filter that is never touched can be built in many ways. One that is played like an instrument must keep its
footing while everything about it changes. Two integrators in a ring do.

## steps

1. Take from the sample what the two integrators already bring; divide, and what is left is high.
2. Half a step of the first integrator with high gives band.
3. Half a step of the second integrator with band gives low.
4. Give both integrators the second half of their step.

```math
h = \frac{x - (g + R)\,s_1 - s_2}{1 + g\,(g + R)}, \qquad b = s_1 + g\,h, \qquad l = s_2 + g\,b
```

High, h, is the sample less what the integrators s₁ and s₂ bring, divided by what the ring gives back at
once; g is the pull and R the damping. Band, b, and low, l, are each an integrator and half a step.

```math
s_1 \leftarrow b + g\,h, \qquad s_2 \leftarrow l + g\,b
```

The second half of the step brings each integrator to its value for the next sample.

## complexity-interpretation

Six products and one division for each sample, for three filters at once. The tangent is needed only when the
frequency changes.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/state-variable-filter) and run the
request below, a click of 4 at a quarter of the rate. All three outputs start at 1.3333, a third of the click
each. Set `damping` to 0: the energy is 32 after every sample, and the ring never comes to rest.

```json input
{"samples":[4,0,0,0],"pulls":[1],"damping":1}
```

## teaching

Hang a weight on a spring. Its place is low, its speed is band, and the force left over is high. Let the class
say what the damping is, and what a stiffer spring does.

## accessibility

The IDE shows the trace as a table, one row per sample with the three outputs and the energy, and the picture
has a named lane for each, so nothing depends on colour. The Step slider moves with the arrow keys.

## objective.name-the-outputs

Name the output each integrator gives and what is left for the third.

## objective.damping-at-the-frequency

Say what the damping does at the frequency of the filter.

## objective.moved-every-sample

Explain why the filter may be moved in every sample.

## misconception.simply-add-up

The three outputs do not simply add up to the sound; the middle one counts by the damping.

## misconception.resonance-moves-it

More resonance does not move the frequency; it raises the peak that stands there.

## misconception.pull-is-frequency

The pull is not the frequency; it is the tangent of its angle, and it has no bound at half the rate.
