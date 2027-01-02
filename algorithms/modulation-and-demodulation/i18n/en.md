---
schema: algoglyph.i18n/v1
id: modulation-and-demodulation
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A radio wave can carry a number only by being changed, and every change is seen through noise. Which
changes to use, and which bits each of them stands for, decides how much a channel carries and how
often it is misread. Television, mobile networks and wireless links all answer it with the same
square table: two axes, evenly spaced levels, and labels chosen so that the likeliest mistake costs
one bit.

## steps

1. Take `2 · bits_per_axis` bits for a symbol: the first half for the place across, the second for the height.
2. Read each half as a Gray label and undo it, which gives a level from 0 to `levels - 1`.
3. Send the point: each level has its place on the axis, and neighbours are 2 apart.
4. The channel adds `push_i` and `push_q`, in hundredths of half that distance.
5. Read the nearest level on each axis, a value past the edge as the edge, and write its Gray label out as bits.
6. Count the bits that differ from the message in `bit_errors`.

```math
c_l = 2l - (L - 1)
```

With L levels an axis, the level l stands at twice its number less L minus one, so the places are even
about zero and neighbours are 2 apart.

## complexity-interpretation

Because the table is square, the receiver judges each axis by one division, however many points there
are. A table without that shape, such as rings, needs a search over all its points. One more bit an
axis doubles the levels and makes the mean energy about four times as large at the same distance,
six decibels, which is the price of two more bits a symbol.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation) and run the
request below. Every symbol is pushed by 0.6 across and 0.8 down and still read right, because both
stay below 1, half the distance. Set `push_i` to 101: `bit_errors` rises, one bit for each symbol
that is not already at the right edge.

```json input
{"bits_per_axis":2,"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"push_i":60,"push_q":-80}
```

## teaching

Ask learners why the labels in the order of the levels are 00, 01, 11, 10 and not 00, 01, 10, 11.
The broken exercise gives the sender the second order and leaves the receiver the first. The picture
shows every point read right, and bits still come back wrong: the two sides must share the names. Say aloud that the push here is one steady shift, chosen by
hand. Real noise is random, and its error rates are measured on the plate, not proved in Lean.

## accessibility

The IDE shows the trace as a table, one row per symbol with the point sent and the point read, so a
wrong decision reads as two numbers that differ. `bit_errors`, `levels` and `mean_energy` are single
values a screen reader announces. The Step slider moves through the symbols with the arrow keys.

## objective.read-a-modulation

Read a modulation as a table of points, a step of the phase, a tone, a pulse or a waveform made of these.

## objective.price-of-points

Say what more points a symbol cost, by the noise at which each table reaches the same error rate.

## objective.given-or-found

Tell a receiver that is given its carrier and clock from one that finds them, and a lost one from a poor one.

## misconception.count-is-not-shape

The number of points alone does not define a modulation; 16-QAM, 16-PSK and 16-APSK stand the noise differently.

## misconception.spreading-is-gain

Spreading a signal does not make it stronger against white noise; DSSS at the same energy a symbol errs as BPSK does.
