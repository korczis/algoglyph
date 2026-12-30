---
schema: algoglyph.i18n/v1
id: flanger-chorus
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A single voice is thin. Two people singing the same line are never quite together and never quite in tune, and
that is what makes them sound full. One moving delay is enough to make the second singer.

## steps

1. Find the delay of this moment on the triangle.
2. Read the line that far back; between two samples take their weighted mean.
3. Feed in the sample and the feedback times the reading.
4. Give out the sample and the mix times the reading.

```math
c_n = (1 - p)\,u_{n-d} + p\,u_{n-d-1}, \qquad u_n = x_n + b\,c_n, \qquad y_n = x_n + m\,c_n
```

The copy c is the weighted mean of two neighbours in the line, d whole samples back and p of a sample
more. The sample plus the feedback b times the copy is fed in, and the sample plus the mix m times the
copy goes out.

## complexity-interpretation

Four products for each sample, whatever the delay: two to read between the samples and one for each gain.
Finding the place on the triangle is not counted. The memory needed grows with the longest delay; the script keeps every sample.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/flanger-chorus) and run the request
below, two clicks and a delay that grows from one sample to three. The values are 8, 4, 8, 4, 8, 0, 8, 0. The
first click is read twice in halves and once whole; the second, while the delay shrinks again, only once.

```json input
{"samples":[8,0,0,0,8,0,0,0],"delay":1,"sweep":2,"period":8,"mix":1,"feedback":0}
```

## teaching

Play one noise from two telephones and move one of them slowly away. Let the class hear the notches glide,
then work out for one tone at which distances it vanishes.

## accessibility

The IDE shows the trace as a table, one row per sample with the delay, the copy, what is fed in and what goes
out, so nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## objective.raised-or-cancelled

Say from the delay and the pitch of a tone whether the tone is raised or cancelled.

## objective.between-samples

Read a line between two of its samples.

## objective.delay-and-pitch

Explain why a moving delay changes the pitch.

## misconception.duller-copy

The copy is not weaker or duller; the notches come from the sum of two sounds of the same strength.

## misconception.another-circuit

A chorus is not another circuit; it is the same one with a longer delay.

## misconception.length-of-the-delay

It is not the length of the delay that puts the copy out of tune, but how fast the length changes.
