---
# Derived by `node scripts/i18n.mjs --write` from algorithms/tpdf-dither (i18n/*.md, algorithm.rhai, contract.json), algorithms/tpdf-dither/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: tpdf-dither
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# TPDF dither

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/tpdf-dither?file=algorithms%2Ftpdf-dither%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Noise added before rounding, so that the error no longer follows the signal: neither its mean nor its power.

## Motivation

A sound is rounded to whole steps, and what is lower than half a step is lost. Add the right noise before, and it
stays, in a hiss that no longer knows anything of the sound.

## How it works

Rounding to whole steps leaves an error that depends on where the sample lies between two of them. A quiet tone comes out bent, or not at all. The remedy is to add a little noise first. For every sample there are two of `uniforms`. With `kind` "even" the noise is the first of them less a half, one step wide. With "triangle" it is the sum of both less one, two steps wide, and most often near nought: its density is a triangle, which gave TPDF its name. With "none" nothing is added. `steps` holds the noise in steps, the `level` rounded to, a half going up, its `value` and the `error`, which is the value less the sample as it came. `mean` is the mean of the errors and `power` that of their squares.

### Step by step

1. Draw two random numbers from nought to one.
2. Add them up and take one away: noise from one step below to one step above, most often near nought.
3. Put the noise on the sample, counted in steps.
4. Round to the nearest level.

```math
d = u_1 + u_2 - 1, \qquad y = \Delta \left\lfloor \frac{x}{\Delta} + d + \frac{1}{2} \right\rfloor
```

The noise d is the sum of two random numbers less one. The sample x is counted in steps of the size Δ,
takes the noise, and goes to the nearest level.

## Assumptions

- step is a number from 1e-9 to 1e6, and kind is none, even or triangle.
- samples holds 1 to 4096 numbers, none beyond a million steps.
- uniforms holds two numbers from 0 to just under 1 for every sample.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `kind` | text | `"triangle"` |  | what is added before rounding: none, even or triangle |
| `samples` | list of numbers | `[0.25, 0.25, 0.25, 0.25]` | at most 4096 items | the signal, 1 to 4096 values, none beyond a million steps |
| `step` | number | `1` |  | the height of one step, from 1e-9 to 1e6 |
| `uniforms` | list of numbers | `[0.875, 0.625, 0.25, 0.5, … 8 items]` | at most 8192 items | two numbers from 0 to just under 1 for every sample |

## Output

| Field | Type |
|---|---|
| `mean` | number |
| `power` | number |
| `steps` | list of records (dither, error, level, n, value) |

## Complexity

**O(1) for every sample**

Two random numbers, a sum and one rounding for each sample, and no memory at all. The random numbers are the
dearest part.

## Learning objectives

- Explain why the error of plain rounding follows the signal.
- Say what the even dither mends and what it leaves.
- Say what the triangular dither costs in power, and what it buys.

## Common misconceptions

- Dither does not hide the error under noise; it changes the error itself, so that nothing of the signal is left in its mean.
- The error is not independent of the signal in every respect; only its mean and its power are.
- The noise has to be added before rounding; added after it, it mends nothing.

## Exercises

- **one-number** · Build the triangular noise from one number taken twice, run it and read which property the independent oracle names. The noise is as wide as before, but no longer a triangle.
- **check-lies** · Round down instead of to the nearest level, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/tpdf-dither) and run the request below: a
quarter of a step, four times, with four evenly spread numbers. One of the four goes up, so the mean is right. Set
`kind` to none and all four go down.

```json input
{"samples":[0.25,0.25,0.25,0.25],"step":1,"kind":"even","uniforms":[0.125,0,0.375,0,0.625,0,0.875,0]}
```

## What the independent oracle checks

- `noise-from-its-numbers`: every sample has the noise its two numbers and the kind give
- `nearest-level`: no level lies nearer to the sample with its noise than the one taken, half-way it is the upper one, and value and error belong to it
- `errors-averaged`: mean is the mean of the errors and power that of their squares

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the whole run over fractions, that every sample gets the level within half a step of it with its noise, half-way the upper one; that without dither a sample within half a step of nought has itself, turned over, as its error; and, for random numbers spread evenly over the middles of equal parts of a step and a sample anywhere, that with the even dither the mean error is less than a part while the power follows the sample; that with the triangular dither over an odd count m of parts the mean error is at most half a part and the power lies between a quarter of a step squared and a quarter less 1/(4 m²); and that every reference case has the levels and the two means stated. Nothing proves the passage from evenly spread numbers to random ones, that higher powers of the error still follow the signal, anything about rounding of floats, or that the Rhai script computes this model.

## Teaching notes

Two dice show seven most often and two or twelve seldom; that is the triangle. Let a class round 2.3 to whole
numbers, each after adding a number of their own from a hat with minus a half to a half. The mean of the class
comes close to 2.3, though nobody has written it.

## Accessibility

The IDE shows the trace as a table, one row per sample with the noise, the level, the value and the error, so
nothing depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"kind":"triangle","samples":[0.25,0.25,0.25,0.25],"step":1,"uniforms":[0.875,0.625,0.25,0.5,0.5,0.625,0.125,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.tpdf-dither) · [its plate](https://korczis.github.io/algoglyph/#/p/tpdf-dither) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/tpdf-dither?file=algorithms%2Ftpdf-dither%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"kind":"triangle","samples":[0.25,0.25,0.25,0.25],"step":1,"uniforms":[0.875,0.625,0.25,0.5,0.5,0.625,0.125,0]}' \| just capabilities invoke algoglyph.tpdf-dither -` |
| HTTP | `POST /capabilities/algoglyph.tpdf-dither/invoke` (`just capabilities http`) |
| MCP | `algoglyph_tpdf-dither` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:5fcf92412320ef53426e64c3416cc2dfa499a6f090db2b10c36662019cc4d9cf` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/tpdf-dither/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2d39b1610ad5be149cc1e8cae1181806da6cfdf62b354ccc577fdeeb7e3cfc1e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
