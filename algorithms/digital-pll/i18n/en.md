---
schema: algoglyph.i18n/v1
id: digital-pll
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A stereo station hides a quiet tone at 19 kHz among everything else it sends. The receiver must know that
tone's phase at every moment, because the difference between left and right rides on twice its frequency
and can be read only by a carrier in step with it. Filtering the tone out is not enough: noise would shake
it. A loop that keeps its own oscillator in step averages the noise away and goes on through a short gap.

## steps

1. Turn the sample back by the oscillator's phase; the angle left is the `error`, in turns.
2. Let the frequency take the part `ki` of it.
3. Move the phase on by the frequency and turn it by the part `kp` of the error.
4. Keep the phase within half a turn of zero.
5. After the last sample read off the `frequency` found and how many samples the loop has been `settled`.

```math
f_n = f_{n-1} + k_i e_n, \qquad \varphi_{n+1} = \varphi_n + f_n + k_p e_n
```

The frequency f takes the part `ki` of the error e. The phase φ then moves on by the new frequency and
by the part `kp` of the same error.

## complexity-interpretation

A sample costs a sine, a cosine and an arctangent, which a receiver takes from a table or a short
series, and two numbers are kept. What is dear is not the arithmetic but the rate: the loop cannot be
split into blocks that run side by side, since each sample is turned by what the one before it found.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/digital-pll) and run the request
below, a quarter of a turn a sample with both gains at 1. The first `error` is a quarter of a turn, the
last ones are zero. Then set `ki` to 0.1 and watch how much longer the error takes to go.

```json input
{"i":[1,0,-1,0,1,0,-1,0],"q":[0,1,0,-1,0,1,0,-1],"sample_rate":8000,"kp":1,"ki":1,"start":0}
```

## teaching

Compare the loop to walking beside a friend: matching the place is the first correction, matching the
pace the second. Ask what happens to somebody who only ever corrects the place; the broken exercise is
that walker, always the same distance behind. Then let learners look for the farthest tone the loop still
catches. Say aloud that the Lean file proves how the loop behaves near lock, not that it gets there.

## accessibility

The IDE shows the trace as a table, one row per sample with the phase, the error and the frequency, so
the approach reads as numbers that shrink. `frequency`, `damping` and `settled` are single values a screen
reader announces. The Step slider moves through the samples with the arrow keys.

## objective.two-corrections

Explain why a loop with one correction trails a tone of another frequency, and one with two does not.

## objective.fast-or-calm

Choose the loop's own frequency between a fast catch and a calm phase.

## objective.read-the-damping

Read from the damping whether the loop overshoots.

## misconception.offset-leaves-error

A steady difference of frequency leaves no phase error in this loop; the second gain adds the error up until none is left.

## misconception.larger-gain

A larger gain is not a better loop; it catches faster and passes more of the noise into the phase.

## misconception.error-shrinks

The error does not simply shrink from far away; it wraps round the circle, and the loop slips whole turns first.
