---
schema: algoglyph.i18n/v1
id: moog-ladder-filter
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A sawtooth straight from the oscillator is harsh and always the same. Send it through a filter that closes while
the note dies away, with a peak that rides on the closing edge, and it becomes the bass of countless records.

## steps

1. Turn the cut-off into the `pull`, and that into the share of its input a stage passes on at once.
2. Ask what the ladder would give in this sample if nothing entered it.
3. With that, solve the loop for what does enter: `fed`.
4. Walk down the four stages, each giving its share of the input and of what it holds.
5. Give every stage the second half of its step.

```math
g = \tan \frac{\pi f_c}{f_s}
```

The pull g is the tangent of the angle of the cut-off, pi times the cut-off over the sample rate.

## complexity-interpretation

Ten products a sample, whatever the resonance. A new cut-off costs a tangent and two divisions besides, which is
why instruments often move it only every few samples.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter) and run the request
below, a click into a ladder with a resonance of 4. After the first few samples the `value` repeats itself, turned over, every
four samples, and never gets smaller. Set `resonance` to 3 and it dies away.

```json input
{"samples":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"sample_rate":48000,"cutoffs":[6000],"resonance":4}
```

## teaching

Let four pupils stand in a row, each copying the arm of the one before with a little delay, and let the first
do the opposite of the last. At one pace the row begins to wave by itself. The first broken exercise puts a delay
into the wire; ask in which direction the peak moves.

## accessibility

The IDE shows the trace as a table, one row per sample with what entered and what left each stage, and the picture
has a named lane for each, so nothing depends on colour. The Step slider moves with the arrow keys.

## objective.why-a-peak

Explain why taking the output off the input makes a peak near the cut-off and nowhere else.

## objective.solved-at-once

Say why the whole loop has to be solved at once, and what a delay in it would do.

## objective.peak-and-bass

Read from the resonance how strong the peak is and how much of the bass is lost.

## misconception.half-power-at-cutoff

The cut-off is not where the power is halved; without resonance the four stages together have lost twelve decibels there.

## misconception.only-a-peak

Resonance does not only add a peak; it takes the bass down as well, to a fifth when the filter sings.

## misconception.steep-means-ringing

Four stages in a row do not ring by themselves, however steep they are; only the way back makes them.
