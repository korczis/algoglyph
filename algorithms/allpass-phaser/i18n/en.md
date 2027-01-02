---
schema: algoglyph.i18n/v1
id: allpass-phaser
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

To take one pitch out of a sound one can build a filter for it. The phaser does it with a detour: it leaves the
sound whole, turns a copy, and lets the two cancel. The turning is easy to move, so the notch moves too.

## steps

1. Find the gain of this moment on the triangle.
2. In every stage add the gain times the old value to what comes in; that is the new value.
3. Pass on the old value less the gain times the new one.
4. Give out the sample and the mix times what leaves the last stage.

```math
u_n = v_n + g_n u_{n-1}, \qquad w_n = u_{n-1} - g_n u_n
```

In one stage the new value u is what comes in, v, plus the gain of this moment times the old value. What
it passes on, w, is the old value less the gain times the new one.

```math
y_n = x_n + m\,c_n
```

What goes out is the sample plus the mix m times c, which leaves the last stage.

## complexity-interpretation

Two products for each stage and sample. There is no delay line, so the memory is one value a stage and does not
depend on how low the notches reach.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/allpass-phaser) and run the request
below, one click of 8 through two stages while the gain goes from 0 to a half and back. The values are 8,
-1.875, 4.875, 4.6875, 2.25 and 0.234375. Set `high` to 0 and only 8 and, two samples later, another 8 are left.

```json input
{"samples":[8,0,0,0,0,0],"stages":2,"low":0,"high":0.5,"period":4,"mix":1}
```

## teaching

Draw a tone as an arrow and let the class turn a second arrow by a quarter turn at a time. They see the sum
grow, vanish and grow again. Then ask how many stages it takes to vanish twice.

## accessibility

The IDE shows the trace as a table, one row per sample with the gain, what leaves the chain and what goes out,
so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.full-strength-cancels

Explain how two sounds of full strength can cancel.

## objective.count-the-notches

Say from the number of stages how many notches there are.

## objective.which-way

Say which way the notches move when the gain grows.

## misconception.chain-alone

The chain alone does nothing to the strength of a tone; only the sum has notches.

## misconception.one-stage-one-notch

One stage is not one notch; it takes two stages for one.

## misconception.evenly-spaced

The notches are not evenly spaced as in a flanger.
