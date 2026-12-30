---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rejection-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/rejection-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rejection-sampling
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Rejection sampling

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/rejection-sampling?file=algorithms%2Frejection-sampling%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Darts thrown evenly at a box, and only those under the curve are kept: their places follow the curve.

## Motivation

Often a curve can be worked out at any place and nothing more is known about it: no inverse, not even its
area. To draw from it exactly all the same, throw even points at a box around it and keep the right ones.

## How it works

The curve runs in straight pieces through `heights`, evenly apart from `low` to `high`, and the box over it is `bound` high. Each try takes two of `uniforms`. The first gives a place `x`, the second a height `y` in the box. If `y` is below the curve at that place, the place is drawn, else the try is thrown away. High parts of the curve keep many of their tries and low parts few, in just the wanted measure. The curve need not have an area of 1. `steps` holds every try with the height of the curve there, `drawn` the places kept, and `chance` the share of the box under the curve, which is the chance of a try to be kept.

### Step by step

1. Put a box around the curve, as high as its highest point or higher.
2. Take one number for a place and one for a height in the box.
3. If the height is below the curve at that place, the place is drawn.
4. If not, throw the try away and take two new numbers.

## Assumptions

- heights holds 2 to 1024 numbers from 0 to 1e6, not all 0 and none above bound, which is at most 1e7.
- low is below high by at least 0.001, and both are within ±1e6.
- uniforms holds an even count of at most 8192 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `bound` | number | `2` |  | the height of the box, no less than any of the heights, at most 1e7 |
| `heights` | list of numbers | `[0, 2, 1]` | at most 1024 items | the heights of the curve, evenly apart from low to high, 2 to 1024 numbers from 0 to 1e6, not all 0 |
| `high` | number | `4` |  | where it ends, above low and within ±1e6 |
| `low` | number | `0` |  | where the curve begins, within ±1e6 |
| `uniforms` | list of numbers | `[0.25, 0.25, 0.125, 0.75, … 10 items]` | at most 8192 items | two numbers from 0 to just under 1 for each try, an even count of at most 8192 |

## Output

| Field | Type |
|---|---|
| `chance` | number |
| `drawn` | list of numbers |
| `steps` | list of records (kept, top, x, y) |

## Complexity

**O(1) for every try, and on average the area of the box over the area of the curve in tries for each value**

A try costs two numbers and one look at the curve. How many tries a value takes is a matter of chance; on
average it is the area of the box over the area under the curve.

```math
N = \frac{M\,(b - a)}{\int_a^b f(x)\,dx}
```

The mean number of tries N is the area of the box, M high and from a to b wide, over the area under the
curve f.

## Learning objectives

- Explain why the places kept follow the curve.
- Work out from two areas how many tries a value costs.
- Say what happens when the curve rises above the box.

## Common misconceptions

- The tries thrown away are not a mistake that spoils the result; under a box that covers the curve, and with even and independent numbers, the values kept follow it exactly.
- The curve need not have an area of 1; only its form counts.
- A higher box is not safer once it covers the curve; it only costs more tries.

## Exercises

- **keep-everything** · Keep every try, run it and read which property the independent oracle names. The values are then as even as the numbers.
- **check-lies** · Draw the place of every try, kept or not, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/rejection-sampling) and run the request
below, a curve that rises to 2 and falls to 1 in a box 2 high. Of the five tries the first, third and fourth
are under the curve and draw 1, 2 and 3. The curve fills 0.625 of the box. Set `bound` to 4 and only the first
is kept.

```json input
{"heights":[0,2,1],"bound":2,"low":0,"high":4,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

## What the independent oracle checks

- `tries-spread-over-the-box`: every try lies where its two numbers put it in the box
- `kept-only-under-the-curve`: a try is kept when it lies under the curve and only then
- `drawn-are-the-kept`: the values drawn are the places of the tries kept, in order
- `chance-is-the-area`: chance is the share of the box that lies under the curve

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions that tries, notes and draws as the script does: that every pair of numbers makes one step and what is drawn are the places of the steps kept, in order; that the curve runs straight between its heights and stays from 0 to the bound when they do; that a try at a place is kept for exactly the second numbers below the curve over the bound; that chance is the area of the pieces over that of the box, the average chance over the middles of any number of equal parts, above 0 and at most 1; that of a place cut into equal cells exactly as many tries are kept as lie under the curve and never more than there are cells, so that tries are missing where the curve stands above the box; that for whole heights an even grid over the whole box draws exactly chance of all its tries; and that every reference case keeps the tries, draws the values and has the chance stated. Nothing proves the integral over all places, how values from even and independent numbers spread, how many tries a value costs, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Draw a hill on squared paper, throw two dice for a square, and keep the throws under the hill. Count the kept
ones column by column beside the hill. Then let the class guess the area of the hill from the share kept.

## Accessibility

The IDE shows the trace as a table, one row per try with its place, its height, the height of the curve and
whether it was kept, and the picture tells kept from thrown away by full and empty marks, so nothing depends
on colour. The Step slider moves through the tries with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"bound":2,"heights":[0,2,1],"high":4,"low":0,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rejection-sampling) · [its plate](https://korczis.github.io/algoglyph/#/p/rejection-sampling) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/rejection-sampling?file=algorithms%2Frejection-sampling%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"bound":2,"heights":[0,2,1],"high":4,"low":0,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}' \| just capabilities invoke algoglyph.rejection-sampling -` |
| HTTP | `POST /capabilities/algoglyph.rejection-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rejection-sampling` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:a5dc0cd4ad0925275cb66aa5d35ff41f499f1aecb51deec14e34e757284700c6` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/rejection-sampling/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:2f8b787dc3d6cc47b56842308f2e714a5fb146458a16b6c17710b5819bd46078` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
