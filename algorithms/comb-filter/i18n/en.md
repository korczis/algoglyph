---
schema: algoglyph.i18n/v1
id: comb-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Wherever a sound or a radio wave takes two ways, it meets itself. The comb is what that does to it. Whoever
knows the delay can use it: to take out a hum with all its overtones, to make a string sing, or to remove the
echo again.

## steps

1. Take what stands at the end of the line.
2. Feed in the sample and the back gain times that end.
3. Give out what was fed in and the forward gain times the same end.

```math
u_n = x_n + b\,u_{n-D}, \qquad y_n = u_n + f\,u_{n-D}
```

What is fed in, u, is the sample plus the back gain b times the end of the line, which was fed in D
samples ago. What goes out, y, is u plus the forward gain f times the same end.

## complexity-interpretation

Two products and two sums for each sample, whatever the length of the line. Only the memory grows with the
delay.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/comb-filter) and run the request below,
one click of 16 through a line of two samples that feeds half of its end back. The values are 16, 0, 8, 0, 4,
0, 2, 0. Set `forward` to -0.5 and the click comes out alone.

```json input
{"samples":[16,0,0,0,0,0,0,0],"forward":0,"back":0.5,"delay":2}
```

## teaching

Clap in front of a long wall and count the delay of the echo. Let the class work out which pitches that wall
makes stronger, then set the same delay in the plate and compare.

## accessibility

The IDE shows the trace as a table, one row per sample with what leaves the line, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.where-the-teeth-stand

Say from the length of the line where the teeth stand.

## objective.echo-of-an-echo

Tell one echo from an echo that echoes, by the shape of the teeth.

## objective.undo

Undo a comb with another comb.

## misconception.longer-is-higher

A longer line does not make the teeth higher; it only puts them closer together.

## misconception.doubles-every-pitch

A single echo of full strength does not double every pitch; it removes some completely.

## misconception.full-strength

The echo fed back must be weaker than the sound; at full strength it never ends.
