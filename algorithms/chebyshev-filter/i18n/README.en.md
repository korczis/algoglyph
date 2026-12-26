---
# Derived by `node scripts/i18n.mjs --write` from algorithms/chebyshev-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/chebyshev-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: chebyshev-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Chebyshev filter

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter?file=algorithms%2Fchebyshev-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A low-pass or high-pass filter that lets its gain wave within a set `ripple`, and falls the steeper for it.

## Motivation

Two stations lie side by side, and only one is wanted. A level gain is of little use if the neighbour comes
through; a decibel up or down within the band nobody hears. This filter takes that decibel and buys with it
the steepest fall its poles can give.

## How it works

The gain at the frequency w, with the band's edge at 1, is 1/√(1 + e²·T(w)²), where T is the Chebyshev polynomial of the `order` and e² = 10^(`ripple`/10) − 1. Within the band T swings between −1 and 1 and the gain between 1 and its lowest, `ripple` decibels down; beyond it no polynomial of that degree grows faster. The poles lie on an ellipse, at the angles of the Butterworth filter's circle; `width` = sinh(asinh(1/e)/`order`) is half its width. Each mirrored pair makes a section of second order and an odd order leaves one of first order; the bilinear transform turns them into equations between samples, with the edge taken as tan(π·`cutoff`/`sample_rate`). `sections` holds the coefficients, with a0 divided out, the most damped first. `steps` holds, for every sample, the value after the first section and the value after the last.

### Step by step

1. Turn the `ripple` into the weight e of the polynomial, and that into the ellipse's half `width`.
2. Turn the band's edge into the tangent `k` of its angle.
3. For an odd `order` make a section with the pole on the axis; for each mirrored pair make one with two.
4. For an even order turn the first section down by the ripple.
5. Send every sample through all sections, each keeping two numbers for the next sample.

## Assumptions

- samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.
- sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.
- ripple is a number from 0.01 to 6.
- order is a whole number from 1 to 8.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cutoff` | number | `12000` | from 0.001, to 4990000 | the band's edge, where the gain leaves the ripple, from 0.001 to 0.499 of the sample rate |
| `highpass` | yes or no | `false` |  | true keeps what lies above the edge, false what lies below |
| `order` | integer | `3` | from 1, to 8 | the number of poles, 1 to 8 |
| `ripple` | number | `0.9691001300805642` | from 0.01, to 6 | how far the gain may dip within the band, 0.01 to 6 |
| `sample_rate` | number | `48000` | from 1, to 10000000 | samples a second, 1 to 1e7 |
| `samples` | list of numbers | `[1, 1, 1, 1, … 8 items]` | at most 1024 items | the signal, 1 to 1024 values within ±1e6 |

## Output

| Field | Type |
|---|---|
| `sections` | list of records (a1, a2, b0, b1, b2) |
| `steps` | list of records (first, n, value) |
| `width` | number |

## Complexity

**O(n · order) for n samples, five multiplications for each section of two poles**

It costs what any chain of sections costs, five multiplications a section and sample. The gain is in the
order: four poles with a decibel of ripple do nearly what seven do without.

## Learning objectives

- Explain why a polynomial that waves evenly within the band grows the fastest beyond it.
- Relate the ripple allowed to the width of the ellipse on which the poles lie.
- Choose between a level band and a steep edge for a task.

## Common misconceptions

- The edge is not where the power is halved; it is where the gain leaves the ripple.
- The ripple is not a flaw of the arithmetic; it is the price agreed on, and every wave uses all of it.
- An even order does not start at a gain of one; it starts at the bottom of a wave.

## Exercises

- **on-the-circle** · Put the pair of poles at the distance they would have on a circle of the ellipse's width, run it and read which property the independent oracle names.
- **check-lies** · The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter) and run the request
below, a constant through two poles. The `value` rises past its goal and settles towards 0.891, one decibel
under one, because an even order starts at the bottom of a wave. Change `order` to 3 and it settles
towards 1.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":8000,"order":2,"ripple":1,"highpass":false}
```

## What the independent oracle checks

- `waves-within-the-ripple`: the squared gain is 1 / (1 + e² T(w)²) at every frequency tried, w measured from the edge
- `poles-from-the-ellipse`: the sections multiply to the polynomials of the poles on the ellipse, the most damped first
- `signal-obeys-the-rippled-filter`: the values satisfy the one equation of the whole filter, and first the equation of the first section

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any commutative ring, that the squared sizes of the sections' denominators multiply to a constant times 1 + e²T(w)² for the orders two and three, that T is 1 at the edge for every order, that T(w)² and (1 - w²)U(w)² add to 1 for every order so that no wave in the band is higher than another, that the transposed form gives what the equation gives and only the output satisfies it, that outputs of weighted sums are weighted sums of outputs, and that the filters of order one and three in the reference cases give exactly the fractions stated. Nothing proves the sizes above order three, that a section is stable, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw T of the fourth degree between -1 and 1 and count the swings; then square it, weigh it and put it under
one. The waves of the gain are there before any filter is. The Lean file proves with `equal_waves` that they
are all of one height. The first broken exercise puts the poles back on a circle.

## Accessibility

The IDE shows the trace as a table, one row per sample with the value after the first section and after the
last, and the sections as a table of coefficients, so nothing depends on colour. The Step slider moves
through the samples with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"cutoff":12000,"highpass":false,"order":3,"ripple":0.9691001300805642,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.chebyshev-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/chebyshev-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter?file=algorithms%2Fchebyshev-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"order":3,"ripple":0.9691001300805642,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.chebyshev-filter -` |
| HTTP | `POST /capabilities/algoglyph.chebyshev-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_chebyshev-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:b7a5317fe40876435b0f3d4c0ed8ef33c04ebcf4bb3f473875ba7aca48c48e62` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/chebyshev-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:dbac5ee827090d1d97df2cc0f7bc022e4887d54e3b2e7edc98b4b6727d9a0eb8` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
