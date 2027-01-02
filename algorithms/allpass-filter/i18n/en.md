---
schema: algoglyph.i18n/v1
id: allpass-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Most filters are judged by what they take away. This one takes away nothing. It is of use where the time at
which things arrive matters: to thicken an echo, to line up two loudspeakers, to undo the smear of a cable.

## steps

1. Take what stands at the end of the line.
2. Feed in the sample and the gain times that end.
3. Give out the end less the gain times what was just fed in.

```math
u_n = x_n + g\,u_{n-D}, \qquad y_n = u_{n-D} - g\,u_n
```

What is fed in, u, is the sample plus the gain times the end of the line, which was fed in D samples
ago. What goes out, y, is that end less the gain times u.

## complexity-interpretation

Two products and two sums for each sample, whatever the length of the line. Only the memory grows with the
delay.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/allpass-filter) and run the request
below, one click of 16 through a line of two samples with a gain of a half. The values are -8, 0, 12, 0, 6, 0,
3, 0. Their squares add up to 253 of the 256 that came in, and `held` says where the other 3 are.

```json input
{"samples":[16,0,0,0,0,0,0,0],"gain":0.5,"delay":2}
```

## teaching

Let the class square the values of the click by hand and add up. The sum creeps towards 256 and never passes
it. Then ask what is missing after each step, and compare with what is in the line.

## accessibility

The IDE shows the trace as a table, one row per sample with what leaves the line, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.change-without-strength

Explain how a filter can change a sound without changing the strength of any frequency.

## objective.one-click

Write down what one click becomes.

## objective.which-come-late

Read off the gain and the delay which frequencies come latest.

## misconception.does-nothing

It is not a filter that does nothing; clicks are smeared and the ear hears that.

## misconception.delay-of-the-line

The delay of the line is not the delay of the sound; at some frequencies it is several times longer, at others shorter.

## misconception.mixed-is-flat

Mixed with the sound it came from it does change strengths; the notches of a phaser come from that sum.
