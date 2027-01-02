---
schema: algoglyph.i18n/v1
id: dynamic-range-compressor
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A whisper and a shout can be a thousand times apart in size. A radio in a moving car has room for perhaps
thirty times between the noise of the road and the limit of its loudspeaker. Something has to bring the two
ends together, and do it without being heard.

## steps

1. Read the sample's level in decibels.
2. Take the part of it above the threshold and find how much of that the ratio does not let through.
3. Move the reduction in force towards that, by the attack's share if it has to grow, else by the release's.
4. Multiply the sample by the gain of the reduction in force.

```math
r = (L - T) \left( 1 - \frac{1}{R} \right), \qquad h_n = k\,h_{n-1} + (1 - k)\,r_n
```

Above the threshold T a level L asks for the reduction r, the part over T less what the ratio R lets
through; below T it asks for none. The reduction in force h keeps the share k of itself, that of the
attack or of the release, and takes the rest from r.

## complexity-interpretation

One logarithm, one power and a few products for every sample, and one number remembered. The logarithm and
the power are the dear part, so real devices read both from tables.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor) and run the
request below: two soft samples, four loud ones 20 dB higher, and three soft ones. `asked` jumps to 15 dB
and back; `held` goes 7.5, 11.25, 13.125, 14.0625 and then falls by a quarter at each sample. Set both
shares to 0 and the two columns are the same.

```json input
{"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20,"ratio":4,"attack":0.5,"release":0.75}
```

## teaching

Draw the curve first, as a line that bends at the threshold, and let the class read off what goes out for
ten levels. Only then add time. Ask what is heard when the attack is long, and when the release is short.

## accessibility

The IDE shows the trace as a table, one row per sample with its level, the reduction asked for, the one in
force and the value, so nothing depends on colour. The Step slider moves through the samples with the arrow
keys.

## objective.read-the-curve

Read what goes out for any level off a threshold and a ratio.

## objective.attack-and-release

Tell what attack and release each do to the start and the end of a loud passage.

## objective.time-to-share

Turn a time in milliseconds into the share kept from sample to sample.

## misconception.makes-soft-louder

A compressor does not make soft sounds louder; it turns loud ones down, and a fixed gain afterwards lifts everything.

## misconception.attack-is-a-delay

The attack time is not a delay before it acts; it acts at once and has gone 63 % of the way by then.

## misconception.ratio-divides-the-level

A ratio of four does not divide the level by four, only the part of it above the threshold, in decibels.
