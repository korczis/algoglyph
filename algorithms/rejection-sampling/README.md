---
id: rejection-sampling
title: Rejection sampling
taxonomy: inference/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: von-neumann-digits-1951
    ref: 'The proposal to accept a number only when a second one falls below the wanted curve'
    purpose: history
  - id: devroye-variates-1986
    ref: 'Chapter II, section 3, The rejection method, pages 40 and following'
    purpose: algorithm-reference
tags:
  - sampling
  - envelope
  - exact
complexity: O(1) for every try, and on average the area of the box over the area of the curve in tries for each value
interaction: Raise the box and watch the marks thin out. The histogram keeps its form and fills more slowly, and the share kept falls just as the area does.
motivation: Many curves can be computed at any place but not turned round, and often not even their area is known. This method asks for nothing but the height at one place, and still draws from the curve itself, as long as the box covers it and the numbers are even and independent.
bounds:
  model: tries for one value, for a box of area B over a curve of area A
  best: '1'
  worst: 'no limit; B / A on average'
relations:
  - type: related_to
    target: ziggurat
    reason: The same idea with a stack of flat boxes that fits the bell curve so closely that hardly a try is lost.
pedagogy:
  difficulty: introductory
  objectives:
    - Explain why the places kept follow the curve.
    - Work out from two areas how many tries a value costs.
    - Say what happens when the curve rises above the box.
  misconceptions:
    - The tries thrown away are not a mistake that spoils the result; under a box that covers the curve, and with even and independent numbers, the values kept follow it exactly.
    - The curve need not have an area of 1; only its form counts.
    - A higher box is not safer once it covers the curve; it only costs more tries.
  exercises:
  - id: keep-everything
    prompt: Keep every try, run it and read which property the independent oracle names. The values are then as even as the numbers.
    input: { heights: [0, 2, 1], bound: 2, low: 0, high: 4, uniforms: [0.25, 0.25, 0.125, 0.75, 0.5, 0.875] }
    mutations:
    - { find: 'let kept = (y - top).sign() < 0;', replace: 'let kept = true;' }
    violates: [kept-only-under-the-curve]
  - id: check-lies
    prompt: Draw the place of every try, kept or not, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { heights: [0, 2, 1], bound: 2, low: 0, high: 4, uniforms: [0.25, 0.25, 0.125, 0.75, 0.5, 0.875] }
    mutations:
    - { find: 'if kept { drawn.push(x); }', replace: 'drawn.push(x);' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [drawn-are-the-kept]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The curve is nowhere below 0 and nowhere above the bound.
  invariants:
    - The tries kept are those under the curve, so they are spread evenly over the area under it.
  limitations:
    - How many numbers a value costs is not known beforehand.
    - A curve with one sharp peak leaves most of a flat box empty.
    - In many dimensions a box around a hill is nearly all empty, and the method becomes useless.
experiments:
  - id: half-circle
    title: Half a circle
    params: { curve: circle }
    observe: The share kept is a quarter of pi; four times it is pi, measured with darts.
  - id: loose-box
    title: A box five times too high
    params: { loose: 5 }
    observe: The places kept have the same form, at five times the price.
  - id: slit
    title: The light behind a slit
    params: { curve: slit }
    observe: The narrow middle takes most of the values; the box around it is mostly empty.
claims:
  - id: share-is-the-area
    statement: The share of the tries kept is the share of the box under the curve, within one and a half points in a hundred.
    readout: Kept (measured)
    expect: { against: Of the box under the curve, tolerance: 1.5 }
  - id: places-fit-the-curve
    statement: The places kept fit the curve as well as chance allows; the chi-square per degree of freedom is near 1.
    readout: Misfit of the places kept
    expect: { value: 1, tolerance: 1.2 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: curve-inside-the-box, statement: 'heights holds 2 to 1024 numbers from 0 to 1e6, not all 0 and none above bound, which is at most 1e7.' }
  - { id: ends-of-the-box, statement: 'low is below high by at least 0.001, and both are within ±1e6.' }
  - { id: two-numbers-a-try, statement: 'uniforms holds an even count of at most 8192 numbers from 0 to just under 1.' }
  oracle: side-of-the-curve
  properties:
  - tries-spread-over-the-box
  - kept-only-under-the-curve
  - drawn-are-the-kept
  - chance-is-the-area
  trace:
    path: steps
    adapter: tries-in-the-box
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions that tries, notes and draws as the script does: that every pair of numbers makes one step and what is drawn are the places of the steps kept, in order; that the curve runs straight between its heights and stays from 0 to the bound when they do; that a try at a place is kept for exactly the second numbers below the curve over the bound; that chance is the area of the pieces over that of the box, the average chance over the middles of any number of equal parts, above 0 and at most 1; that of a place cut into equal cells exactly as many tries are kept as lie under the curve and never more than there are cells, so that tries are missing where the curve stands above the box; that for whole heights an even grid over the whole box draws exactly chance of all its tries; and that every reference case keeps the tries, draws the values and has the chance stated. Nothing proves the integral over all places, how values from even and independent numbers spread, how many tries a value costs, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.RejectionSampling
      title: Rejection sampling, the reference cases stated to Lean
      statement: 'Answers ({low}) ({high}) {bound} {heights} {grid} {picks} {kept} {nums} {dens} {chance_of}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let kept = (y - top).sign() < 0;', replace: 'let kept = true;' }
    editViolates: kept-only-under-the-curve
    editLabel: which tries are kept
    stepWord: Try
    lieViolates: [drawn-are-the-kept]
---

Rain falls evenly on a yard with a pond in it. The drops that hit the pond are spread evenly over the pond, whatever its shape. Nobody has to know the shape beforehand; it is enough to see for each drop whether it made a splash.

**The curve as a pond.** Draw the curve and a box around it. Two even numbers give a point in the box. A point under the curve is kept, any other is thrown away. The points kept are spread evenly under the curve, so more of them stand where the curve is high. Forget their height, and their places follow the curve.

**Only the form counts.** Nowhere is the area of the curve needed. A curve known only up to a factor, as is common in statistics and physics, will do. John von Neumann proposed the method for the first electronic computers.

**The price.** On average a value costs as many tries as the box is larger than the area under the curve. A snug box is cheap. A box five times too high gives the same values at five times the price.

**The box must cover the curve.** Where the curve stands above the box, too few points are kept, and nothing in the result shows it. Lean proves both sides for columns of cells: the exact share under a bound that holds, and the shortage under one that does not. The script refuses such a curve.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `bound` | number | 2.0 |  |
| `heights` | json | [0.0, 2.0, 1.0] | at most 1024 items |
| `high` | number | 4.0 |  |
| `low` | number | 0.0 |  |
| `uniforms` | json | [0.25, 0.25, 0.125, 0.75, … 10 items] | at most 8192 items |

## Result of the reference request

| Field | Value |
|---|---|
| `chance` | 0.625 |
| `drawn` | [1.0, 2.0, 3.0] |
| `steps` | [{"kept":true,"top":1.0,"x":1.0,"y":0.5}, {"kept":false,"top":0.5,"x":0.5,"y":1.5}, {"kept":true,"top":2.0,"x":2.0,"y":1.75}, {"kept":true,"top":1.5,"x":3.0,"y":1.0}, {"kept":false,"top":1.25,"x":3.5,"y":1.75}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `chance`
- a chart of `drawn`
- a table of `steps` (["kept", "top", "x", "y"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rejection-sampling) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/rejection-sampling) |
| CLI | `echo '{"bound":2.0,"heights":[0.0,2.0,1.0],"high":4.0,"low":0.0,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}' \| just capabilities invoke algoglyph.rejection-sampling -` |
| Rhai | `rejection_sampling(#{ … })` or `invoke("algoglyph.rejection-sampling", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.rejection-sampling/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_rejection-sampling` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
