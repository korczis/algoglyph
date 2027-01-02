---
schema: algoglyph.i18n/v1
id: schroeder-reverb
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Nobody hears a room without its echoes, and nobody wants to compute every one of them. The question is how few
parts are enough for the ear to believe in a hall. Schroeder's answer is six short lines.

## steps

1. Give the sample to every comb: each adds its own value of one delay ago, times its gain.
2. Take the mean of the combs.
3. Send it through the allpass filters, one after another.

```math
c_n = x_n + g\,c_{n-D}, \qquad r_n = \frac{1}{K} \sum_{k=1}^{K} c_n^{(k)}
```

A comb adds to the sample its own value of D samples ago times its gain g. What goes on to the allpass
filters, r, is the mean of the K combs.

## complexity-interpretation

One product for each comb and two for each allpass filter, for every sample. The length of the hall costs
nothing: three seconds take the same work as a third of a second. Only the lines need memory.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb) and run the request
below, a click of 16 in two combs of three and four samples. The echoes stand at 3, 4, 6, 8, 9 and 12, and
each has the height that its moment asks for. At 12 both combs sound at once. Now put a 1 into `allpasses`
and set `gain` to 0.5: no moment is empty any more.

```json input
{"samples":[16,0,0,0,0,0,0,0,0,0,0,0,0],"combs":[3,4],"allpasses":[],"decay":0.5,"gain":0}
```

## teaching

Hand every group a comb: one claps every third beat, one every fourth, always more softly. Let the class say
when two of them clap together, and then what would happen with three and six.

## accessibility

The IDE shows the trace as a table, one row per sample with the mean of the combs and the value, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.who-does-what

Say what the combs do for the hall and what the allpass filters do.

## objective.gain-from-the-time

Work out the gain of a comb from its delay and the time the hall should ring.

## objective.no-common-divisor

Explain why the delays should have no common divisor.

## misconception.same-gain

The combs do not get the same gain; the longer one gets the smaller, so that all die away together.

## misconception.allpass-rings

The allpass filters do not make the hall ring longer to speak of; they make it denser.

## misconception.time-is-size

A longer time is not a larger hall; the size is in the delays.
