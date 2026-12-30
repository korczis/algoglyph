---
schema: algoglyph.i18n/v1
id: goertzel-algorithm
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A telephone exchange listens for the tones of a keypad, and a radio opens its squelch when it hears
the caller's low tone. Each needs one number from every block of samples: how much of this one
frequency is there. A fast Fourier transform would answer hundreds of questions nobody asked. This
recursion answers the one, with two numbers of memory and one multiplication a sample, so it also
runs where there is room for nothing more.

## steps

1. Turn the asked frequency into radians a sample and take twice the cosine, c.
2. Start from rest: `s₁ = s₂ = 0`.
3. For every sample compute the next value `s` from the last two, then move `s₁` into `s₂` and `s` into `s₁`.
4. After the last one read `power`, the squared magnitude of the transform, off the last two.
5. Scale it: `amplitude` for the height of a tone, `share` for its part of the energy.

```math
\omega = \frac{2 \pi f}{f_s}, \qquad c = 2 \cos \omega, \qquad s_n = x_n + c\,s_{n-1} - s_{n-2}
```

The asked frequency f becomes the angle ω a sample, and c is twice its cosine. Every new value of the
recursion is the sample plus c times the last value less the one before it.

```math
\lvert X(\omega) \rvert^2 = s_1^2 + s_2^2 - c\,s_1 s_2
```

The squared magnitude of the transform at ω comes from the last two values alone: their squares, less c
times their product.

```math
A = \frac{2 \sqrt{P}}{N}, \qquad S = \frac{2 P}{N \sum_n x_n^2}
```

With P for the power and N samples, A is the `amplitude` of the tone, and S is the `share` of the energy
of the block that it carries.

## complexity-interpretation

One frequency costs one multiplication a sample and four at the end, and the memory does not grow
with the block. Asking K frequencies costs K times as much, so the fast transform wins once K passes
a small multiple of the logarithm of the block's length. The block's length is not free either: it
sets how close two tones may lie and still be told apart.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm) and run the
request below: the samples hold two periods of a tone at an eighth of the sample rate, and `share` is
close to 1. Change `frequency` to 1500, one bin further, and the share falls to nothing. Then try 1250,
between the two, and read an answer although no bin lies there.

```json input
{"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7],"sample_rate":8000,"frequency":1000}
```

## teaching

Ask learners what the recursion does with a tone at its own frequency before they run it: it is a
resonator with no loss, so it grows with every period. The broken exercise leaves out the product of
the last two values; the recursion is untouched, yet the answer now depends on where in the period the
block ends. Say aloud what the Lean file proves: the identity between the last two values and the
transform, for every list of samples, in exact arithmetic; it says nothing about rounding.

## accessibility

The IDE shows the trace as a table, one row per sample with the sample and the recursion's value, so
the growth reads as numbers and not only as a line. The result's `power`, `amplitude` and `share` are
single values a screen reader announces. The Step slider moves through the samples with the arrow
keys.

## objective.last-two-values

Read the squared magnitude of a transform at one frequency off a recursion of two values.

## objective.off-the-tone

Predict what the recursion answers when the asked frequency lies off the tone, on a bin and between two.

## objective.one-or-many

Decide from the number of frequencies wanted whether the recursion or a fast transform costs less.

## misconception.must-be-a-bin

The asked frequency need not be a bin of the block; the recursion answers any frequency below half the sample rate.

## misconception.state-is-power

The value the recursion carries is not the power at that moment; it swings and grows with the block, and only the last two values together give the power.

## misconception.longer-is-better

A longer block does not only hear better, it hears narrower; a tone slightly off the asked frequency is lost in it.
