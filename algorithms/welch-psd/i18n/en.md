---
schema: algoglyph.i18n/v1
id: welch-psd
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A weak station, a machine's worn bearing, a slow swing in a bridge: all of them are a small hill in the spectrum
of something noisy. The hill can only be seen when the ground around it lies still. Averaging makes it lie still.

## steps

1. Cut the signal into segments, each starting a hop after the last.
2. Weigh every segment by the window and transform it.
3. Average the squared sizes of all the transforms.
4. Divide by the rate and by the window's energy, and count the mirror image below zero.

```math
P_k = \frac{2}{f_s \sum_n w_n^2} \cdot \frac{1}{K} \sum_{j=1}^{K} \lvert X_k^{(j)} \rvert^2
```

The density at the frequency k is the mean of the squared sizes over the K segments, over the rate and
the energy of the window w. The 2 counts the mirror image below zero, which the frequency zero and the
last one do not have.

## complexity-interpretation

Each segment costs its length times the logarithm of its length. Halving the hop doubles the segments and so
the work. The whole signal need never be held; one segment at a time is enough.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/welch-psd) and run the request below, three
segments of four samples at 8 samples in a second. The density is 0.458, 0.806 and 0.181 at 0, 2 and 4 hertz.
The places are 2 hertz apart, so the sum times 2 is the power, 2.889. Set `window` to `rect` and the power
is that of the plain segments.

```json input
{"samples":[1,1,3,1,0,-2,1,1],"rate":8,"segment":4,"hop":2,"window":"hann"}
```

## teaching

Let every pupil throw a die ten times and draw how often each face came. The drawings all differ. Then average
the drawings of the whole class. Longer throwing by one pupil would do the same here; ask why it does not for a
spectrum.

## accessibility

The IDE shows the trace as a table, one row per segment with its start, its power and the place of its strongest
frequency, and the density as a list, so nothing depends on colour. The Step slider moves through the segments
with the arrow keys.

## objective.longer-is-not-calmer

Explain why a longer transform does not make a spectrum calmer.

## objective.length-of-a-segment

Weigh the length of the segments between a calm line and sharp peaks.

## objective.what-overlap-wins

Say what the overlap wins back that the window took away.

## misconception.one-long-transform

One transform of the whole signal is not the best spectrum of noise; its values stray by as much as they are high.

## misconception.overlapping-is-independent

Overlapping segments are not independent; twice as many do not calm twice as well.

## misconception.density-is-power

A density is not a power; a tone's height in it grows with the length of the segment, that of noise does not.
