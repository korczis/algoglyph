---
# Derived by `node scripts/i18n.mjs --write` from algorithms/butterworth-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/butterworth-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: butterworth-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Butterworth filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/butterworth-filter?file=algorithms%2Fbutterworth-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A low-pass or high-pass filter whose gain stays as level as an order allows, and falls without a ripple.

## Motivation

Everybody who measures or records wants to drop what lies above some frequency and leave the rest as it
was. Most simple filters colour what they keep. This one keeps it as level as its number of poles allows,
which is why it is the default in so many instruments.

```math
\lvert H(f) \rvert = \frac{1}{\sqrt{1 + \left( \dfrac{\tan(\pi f / f_s)}{\tan(\pi f_c / f_s)} \right)^{2n}}}
```

The gain at the frequency f is one over the root of one plus a power. The ratio of the two tangents is
small below the cut-off and 1 at it, so the gain there is the root of a half for every order n.

## How it works

The gain at the frequency w, with the cut-off at 1, is 1/√(1 + w^(2·`order`)): level at zero, √½ at the cut-off for every order, and the steeper beyond it the higher the order. Its poles lie evenly on half a circle. Two that mirror each other make a section of second order, with the damping 2·sin(π(2k + 1)/(2·`order`)); an odd order leaves one of first order. The bilinear transform makes each an equation between samples, and bends the frequencies so that half the sample rate stands for infinity; taking tan(π·`cutoff`/`sample_rate`) as the cut-off puts it back where it was asked for. `sections` holds the coefficients, with a0 divided out, the most damped first. The signal goes through one section after another. `steps` holds, for every sample, the value after the first section and the value after the last.

### Step by step

1. Turn the cut-off into the tangent `k` of its angle, so that the transform puts it back in place.
2. For an odd `order` make a section with one pole.
3. For each pair of poles take the damping from its angle on the circle and make a section with two.
4. Send every sample through all sections, each keeping two numbers for the next sample.

```math
k = \tan \frac{\pi f_c}{f_s}, \qquad \delta_i = 2 \sin \frac{\pi (2i + 1)}{2n}
```

Here k is the tangent of the angle of the cut-off, and δ is the damping of the pair of poles number i,
taken from its angle on the circle.

```math
y_t = b_0 x_t + b_1 x_{t-1} + b_2 x_{t-2} - a_1 y_{t-1} - a_2 y_{t-2}
```

Each output of a section is the last three inputs and the last two outputs, each times its coefficient.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.
- sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.
- order is a whole number from 1 to 8.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cutoff` | number | `12000` | from 0.001, to 4990000 | where the gain is the root of a half, from 0.001 to 0.499 of the sample rate |
| `highpass` | yes or no | `false` |  | true keeps what lies above the cut-off, false what lies below |
| `order` | integer | `3` | from 1, to 8 | the number of poles, 1 to 8: 6 dB an octave each |
| `sample_rate` | number | `48000` | from 1, to 10000000 | samples a second, 1 to 1e7 |
| `samples` | list of numbers | `[1, 1, 1, 1, … 8 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `sections` | list of records (a1, a2, b0, b1, b2) |
| `steps` | list of records (first, n, value) |

## Complexity

**O(n · order) for n samples, five multiplications for each section of two poles**

Each section costs five multiplications a sample, whatever the cut-off. Eight poles take twenty; a filter
without feedback of the same steepness would take a hundred or more.

## Learning objectives

- Explain why evenly spaced poles give a gain without a ripple.
- Split a filter of any order into sections of two poles and say why one does.
- Foresee what a steeper edge costs in time.

## Common misconceptions

- The cut-off is not where the filter begins to act; there the power is already halved, whatever the order.
- A higher order is not simply better; it rings longer and overshoots more at an edge.
- Two filters of order two, one after the other, are not one of order four; the dampings differ.

## Exercises

- **same-damping** · Give both sections of a fourth-order filter the damping of the second order, run it and read which property the independent oracle names. The gain at the cut-off falls to a half where it should be the root of a half.
- **check-lies** · The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/butterworth-filter) and run the
request below, a single click through one pole at a quarter of the sample rate. The `value` is a half, a
half again, and then nothing. Change `order` to 3 and the click rings on, with its sign turning.

```json input
{"samples":[1,0,0,0,0,0],"sample_rate":48000,"cutoff":12000,"order":1,"highpass":false}
```

## What the independent oracle checks

- `maximally-flat`: the squared gain is 1 / (1 + w^(2 order)) at every frequency tried, w measured from the cut-off
- `poles-from-the-circle`: the sections multiply to the polynomials of the poles on the circle, the most damped first
- `signal-obeys-the-whole-filter`: the values satisfy the one equation of the whole filter, and first the equation of the first section

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the script's design and loop over any ordered field, that for every order n, low-pass and high-pass, the designed chain divides the square of a tone's strength by 1 + w^(2n), where w is the tangent of the tone's half angle over the cut-off or for a high-pass that turned over, so that at the cut-off half the power is left; that every pole of every section of the design lies inside the unit circle; that a tone times the number a section's two polynomials give for it satisfies the section's equation; that a constant that comes out of a low-pass section as a constant comes out unchanged; that the loop, sample by sample through all sections in the transposed form, gives what each section's equation gives over the whole signal, one after another; that only the output satisfies the equation and that outputs of weighted sums are weighted sums of outputs; and that the filters of order one and three in the reference cases give exactly the fractions stated. The sines are a parameter with one stated property: the turn they belong to has size one, points up, leans to the right in all powers below the n-th and stands straight up in the n-th. Nothing proves that the real sine has this property, that the cut-off number is a tangent, that the output of a tone that starts at the first sample comes ever closer to the steady one, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Multiply the sizes of the two sections of order four on paper, with the squares of the dampings adding to 4
and multiplying to 2, and watch the middle powers go. The Lean file has the same step as `flat_four`. Then
let the class guess what two filters of order two in a row give at the cut-off, and run the first broken
exercise.

## Accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients, so nothing depends on colour. The Step slider moves
through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"cutoff":12000,"highpass":false,"order":3,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.butterworth-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/butterworth-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/butterworth-filter?file=algorithms%2Fbutterworth-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"order":3,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.butterworth-filter -` |
| HTTP | `POST /capabilities/algoglyph.butterworth-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_butterworth-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:30b9280839d9cdf061d19e7c49c6e1067ed988d740b36e7440f890eef7788268` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/butterworth-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:182b89ed4f9231e9c3430620ba6631fc308ade56b2bbcfde754721e39da3f533` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
