---
# Derived by `node scripts/i18n.mjs --write` from algorithms/goertzel-algorithm (i18n/*.md, algorithm.rhai, contract.json), algorithms/goertzel-algorithm/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: goertzel-algorithm
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# The Goertzel algorithm

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm?file=algorithms%2Fgoertzel-algorithm%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

How much of one frequency a block of samples holds, without a whole Fourier transform: a two-term recursion runs over the samples, and its last two values give |X(ω)|².

## Motivation

A telephone exchange listens for the tones of a keypad, and a radio opens its squelch when it hears
the caller's low tone. Each needs one number from every block of samples: how much of this one
frequency is there. A fast Fourier transform would answer hundreds of questions nobody asked. This
recursion answers the one, with two numbers of memory and one multiplication a sample, so it also
runs where there is room for nothing more.

## How it works

With ω = 2π·`frequency`/`sample_rate` and c = 2·cos ω, every sample takes one multiplication: s[n] = x[n] + c·s[n−1] − s[n−2], from rest. After the last one, `power` = s₁² + s₂² − c·s₁·s₂, which is |Σ x[n]·e^(−jωn)|² at exactly this frequency, on a bin of the block's transform or between two. `amplitude` = 2·√power/N is the height of a sine at that frequency, and `share` = 2·power/(N·Σx²) the part of the block's energy it holds: 1 for that sine alone over whole periods. `steps` holds every s[n]. The cosine is computed here from its series after an exact range reduction, with the four arithmetic operations only, so every machine gets the same bits.

### Step by step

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

## Assumptions

- samples is a list of 2 to 512 numbers within ±1e6, the package's declared bounds.
- sample_rate is a number from 1 to 1e9 and frequency a number from 1e-6 to below half the sample rate.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `frequency` | number | `1000` | from 0.000001, to 500000000 | the frequency asked about, in Hz, above 0 and below half the sample rate |
| `sample_rate` | number | `8000` | from 1, to 1000000000 | samples a second |
| `samples` | list of numbers | `[0, 7, 10, 7, … 16 items]` | at most 512 items | the block, 2 to 512 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `amplitude` | number |
| `coefficient` | number |
| `power` | number |
| `share` | number |
| `steps` | list of records (n, s, x) |

## Complexity

**O(N) for one frequency, one multiplication a sample**

One frequency costs one multiplication a sample and four at the end, and the memory does not grow
with the block. Asking K frequencies costs K times as much, so the fast transform wins once K passes
a small multiple of the logarithm of the block's length. The block's length is not free either: it
sets how close two tones may lie and still be told apart.

## Learning objectives

- Read the squared magnitude of a transform at one frequency off a recursion of two values.
- Predict what the recursion answers when the asked frequency lies off the tone, on a bin and between two.
- Decide from the number of frequencies wanted whether the recursion or a fast transform costs less.

## Common misconceptions

- The asked frequency need not be a bin of the block; the recursion answers any frequency below half the sample rate.
- The value the recursion carries is not the power at that moment; it swings and grows with the block, and only the last two values together give the power.
- A longer block does not only hear better, it hears narrower; a tone slightly off the asked frequency is lost in it.

## Exercises

- **forgotten-cross-term** · Leave the product of the last two values out of the power, then run it and read which properties the independent oracle names. The recursion itself is still right.
- **check-lies** · The same power without its product, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm) and run the
request below: the samples hold two periods of a tone at an eighth of the sample rate, and `share` is
close to 1. Change `frequency` to 1500, one bin further, and the share falls to nothing. Then try 1250,
between the two, and read an answer although no bin lies there.

```json input
{"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7],"sample_rate":8000,"frequency":1000}
```

## What the independent oracle checks

- `power-is-the-transform`: power is |Σ x[n]·e^(−jωn)|², summed by its definition with the host's sine and cosine
- `coefficient-is-twice-the-cosine`: coefficient is 2·cos ω
- `readings-follow-from-power`: amplitude is 2·√power/N and share is 2·power/(N·Σx²), 0 for an empty block
- `steps-are-the-recursion`: there is one step a sample, in order, each s[n] = x[n] + c·s[n−1] − s[n−2] from rest, and the last two give the power

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over every commutative ring, that the power read from the recursion's last two values is the transform of the samples at that one frequency times the transform at the opposite one, which for real samples is its squared magnitude, for every list of samples and whether or not the frequency is a bin; and that each reference case has the power stated. Nothing proves that twice the cosine is the sum of the two turns, which is known analysis, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Ask learners what the recursion does with a tone at its own frequency before they run it: it is a
resonator with no loss, so it grows with every period. The broken exercise leaves out the product of
the last two values; the recursion is untouched, yet the answer now depends on where in the period the
block ends. Say aloud what the Lean file proves: the identity between the last two values and the
transform, for every list of samples, in exact arithmetic; it says nothing about rounding.

## Accessibility

The IDE shows the trace as a table, one row per sample with the sample and the recursion's value, so
the growth reads as numbers and not only as a line. The result's `power`, `amplitude` and `share` are
single values a screen reader announces. The Step slider moves through the samples with the arrow
keys.

## Run it

The reference request, as the package runs it:

```json input
{"frequency":1000,"sample_rate":8000,"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.goertzel-algorithm) · [its plate](https://korczis.github.io/algoglyph/#/p/goertzel-algorithm) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm?file=algorithms%2Fgoertzel-algorithm%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"frequency":1000,"sample_rate":8000,"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7]}' \| just capabilities invoke algoglyph.goertzel-algorithm -` |
| HTTP | `POST /capabilities/algoglyph.goertzel-algorithm/invoke` (`just capabilities http`) |
| MCP | `algoglyph_goertzel-algorithm` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:a94f865414682592113b24db83b2852a41a5945779b3b9e853a1b7ae2112f75f` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/goertzel-algorithm/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:37f931ef9cfa2552126f783aa64869b89eb6256ca64fbf22f5999ef7de1809ee` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
