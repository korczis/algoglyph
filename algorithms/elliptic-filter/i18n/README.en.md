---
# Derived by `node scripts/i18n.mjs --write` from algorithms/elliptic-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/elliptic-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: elliptic-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Elliptic filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/elliptic-filter?file=algorithms%2Felliptic-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A low-pass or high-pass filter that waves on both sides of its edge, and so has the narrowest gap between what passes and what is stopped.

## Motivation

A band of frequencies is sold by the hertz, and the gap between two channels carries nothing. The filter that
needs the narrowest gap is the one that lets its gain wave on both sides of it. This is that filter.

## How it works

Within the band the gain waves between one and `ripple` decibels less; from the place `stop` on it waves between nothing and `loss` decibels less. No filter with as many poles gets from one to the other faster. The gain at the frequency w, with the band's edge at 1, is 1/√(1 + e²·R(w)²), where R is a fraction of two polynomials and e² = 10^(`ripple`/10) − 1. R waves between −1 and 1 within the band and, turned over, once more beyond it. Its zeros and poles are values of Jacobi's elliptic functions, found by Landen's steps, which turn them into sines a few steps away. `selectivity` is the edge over the start of the stop band, as the bilinear transform bends them; `stop` is that start in hertz. Each mirrored pair of poles makes a section of second order with a pair of zeros on the unit circle, and an odd `order` leaves a section of first order. `sections` holds the coefficients, with a0 divided out, the most damped first. `steps` holds, for every sample, the value after the first section and the value after the last.

### Step by step

1. Turn the `ripple` and the `loss` into one small number, how the two depths compare.
2. From its nome take the root of the `order`: that is the nome of the `selectivity`, and so the gap is known.
3. Walk Landen's steps down, take an order-th part where everything is a sine, and walk up again: the zeros and
   the lone pole.
4. For every mirrored pair make a section with two poles and two zeros; an odd order leaves one with a single pole.
5. Send every sample through all sections, each keeping two numbers for the next sample.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.
- sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.
- ripple is a number from 0.01 to 6 and loss one from 20 to 120.
- order is a whole number from 1 to 8.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cutoff` | number | `12000` | from 0.001, to 4990000 | the band's edge, where the gain leaves the ripple, from 0.001 to 0.499 of the sample rate |
| `highpass` | yes or no | `false` |  | true keeps what lies above the edge, false what lies below |
| `loss` | number | `40` | from 20, to 120 | how far down everything in the stop band must be, 20 to 120 |
| `order` | integer | `3` | from 1, to 8 | the number of poles, 1 to 8 |
| `ripple` | number | `0.5` | from 0.01, to 6 | how far the gain may dip within the band, 0.01 to 6 |
| `sample_rate` | number | `48000` | from 1, to 10000000 | samples a second, 1 to 1e7 |
| `samples` | list of numbers | `[1, 1, 1, 1, … 8 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `sections` | list of records (a1, a2, b0, b1, b2) |
| `selectivity` | number |
| `steps` | list of records (first, n, value) |
| `stop` | number |

## Complexity

**O(n · order) for n samples, five multiplications for each section of two poles**

It costs what any chain of sections costs, five multiplications a section and sample. The zeros need no extra
work, since every section has room for them; they only put it to use. The elliptic functions are needed once, when the filter is
designed.

## Learning objectives

- Explain what a zero on the unit circle does to a tone, and why the gain comes up again beyond it.
- Relate the order, the ripple, the loss and the width of the gap, any three of which fix the fourth.
- Choose between this filter and a gentler one when the shape of the wave matters.

## Common misconceptions

- Beyond the edge the gain does not keep falling; it comes back to the same loss again and again.
- The stop band does not begin at the edge; between the two lies a gap in which nothing is promised.
- More loss is not free; at the same order it is paid for with a wider gap.

## Exercises

- **zeros-moved** · Take the zeros off their places by adding where the section subtracts, run it and read which properties the independent oracle names.
- **check-lies** · The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/elliptic-filter) and run the request
below. `stop` says where the fifty decibels are reached. Raise `order` by one at a time and watch `stop` come
closer to the edge of 6000, or set `loss` to 100 and watch it move away.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":6000,"order":3,"ripple":1,"loss":50,"highpass":false}
```

## What the independent oracle checks

- `narrowest-gap`: the stop band begins where the order, the ripple and the loss let it, and no sooner
- `zeros-and-poles-of-cd`: the sections multiply to the polynomials of the zeros and poles, the most damped first
- `signal-obeys-the-elliptic-filter`: the values satisfy the one equation of the whole filter, and first the equation of the first section

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any commutative ring, that the fraction of the third order has the same square above and below at the band's edge, that the square of its lower part exceeds that of its upper part by (1 - w²)(w² - s²)² so that within the band no wave passes one, that its values at a frequency and at that frequency's image beyond the gap multiply to one number so that the stop band is the band turned over, that the squared sizes of the two denominators of the third order multiply to the weighed sum of the squares of its parts, that a tone at a zero on the unit circle leaves the upper part of its section as nothing, that the transposed form gives what the equation gives and only the output satisfies it, that outputs of weighted sums are weighted sums of outputs, and that the filters of order one and three in the reference cases give exactly the fractions stated. Nothing proves the fraction of any other order, that no filter has a narrower gap, that a section is stable, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw the gain of a Chebyshev filter and ask what is bought by the ninety decibels far from the edge. Then trade
them in. The Lean file proves with `band_turned_over` that the waves beyond the gap are the waves of the band
seen from the other side. The first broken exercise takes the zeros off their places.

## Accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients. The picture has a named lane for each of the two, so nothing
depends on colour. The Step slider moves through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"cutoff":12000,"highpass":false,"loss":40,"order":3,"ripple":0.5,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.elliptic-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/elliptic-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/elliptic-filter?file=algorithms%2Felliptic-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"loss":40,"order":3,"ripple":0.5,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.elliptic-filter -` |
| HTTP | `POST /capabilities/algoglyph.elliptic-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_elliptic-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:39877edcf296e8268312f1c456072cc5e1a2c191dcb9ddcd158d0f5677113411` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/elliptic-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3f7c68ae03a132800da7bcadc0a65d166be15d7029fe6d6527cf982b1c3bb5e0` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
