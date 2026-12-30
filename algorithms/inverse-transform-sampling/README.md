---
id: inverse-transform-sampling
title: Inverse transform sampling
taxonomy: inference/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: devroye-variates-1986
    ref: 'Chapter II, section 2, The inversion method, pages 27–39'
    purpose: algorithm-reference
tags:
  - sampling
  - cdf
  - uniform
complexity: O(n) to add up n bars, O(log n) for every value
interaction: Pick a distribution and follow the ways from the left edge to the curve and down. Where the curve is steep many of them land close together, and there the histogram grows.
motivation: A generator gives even numbers and nothing else. The wait for the next call, the energy of a particle, the height of a person are not even. One curve, read sideways, turns the first into any of the others, one number for one value.
bounds:
  model: comparisons to find the bar among n
  best: 'at most ⌈log2 n⌉'
  worst: '⌈log2 n⌉'
relations:
  - type: related_to
    target: rejection-sampling
    reason: The way out when the curve cannot be read sideways, at the price of numbers thrown away.
  - type: related_to
    target: alias-method
    reason: For bars alone a table finds the entry without a search, but neighbouring numbers no longer give neighbouring values.
  - type: related_to
    target: box-muller
    reason: Its radius is drawn by this very method, since the radius has a simple inverse and the bell curve has none.
pedagogy:
  difficulty: introductory
  objectives:
    - Explain why a steep part of the distribution function catches many numbers.
    - Draw values from a few bars by hand.
    - Turn the distribution function of the exponential round with pen and paper.
  misconceptions:
    - It is the distribution function that is turned round, not the density.
    - The method does not make chance; the same numbers always give the same values.
    - A bar without weight does no harm; the function is flat there and the search steps over it.
  exercises:
  - id: whole-forgotten
    prompt: Forget to stretch the number to the whole of the weights, run it and read which property the independent oracle names. All values then come from the first bar.
    input: { edges: [0, 1, 2, 4], weights: [1, 5, 2], uniforms: [0.0625, 0.25, 0.5, 0.75, 0.875] }
    mutations:
    - { find: 'let part = u * whole;', replace: 'let part = u;' }
    violates: [mass-is-the-number]
  - id: check-lies
    prompt: Say of every value that it came from the first bar, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { edges: [0, 1, 2, 4], weights: [1, 5, 2], uniforms: [0.0625, 0.25, 0.5, 0.75, 0.875] }
    mutations:
    - { find: 'bar: low, within', replace: 'bar: 0, within' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [value-in-a-weighted-bar]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The weights are not negative, and at least one is above zero.
  invariants:
    - The share of the mass to the left of a value is the number it was drawn from.
    - A larger number never gives a smaller value.
  limitations:
    - The inverse must be known or searched for; for the bell curve there is no closed one.
    - Between two neighbouring numbers of 53 bits nothing is drawn, which shows only in far tails.
experiments:
  - id: pendulum
    title: Where a pendulum is
    params: { shape: swing }
    observe: The curve is steep at both ends, and the bars pile up there; in the middle the pendulum is fast and seldom met.
  - id: lamp
    title: The turning lamp
    params: { shape: tails }
    observe: Some ways run out of the picture; a few numbers near 0 and 1 give values far away.
  - id: more-numbers
    title: More numbers
    params: { count: 50000 }
    observe: The largest gap falls as one over the root of the count.
claims:
  - id: inverse-undoes-the-function
    statement: The function at the place found gives back the number, to a thousand-millionth.
    readout: Largest error of the inverse itself
    expect: { value: 0, tolerance: 0.000000001 }
  - id: gap-as-chance-has-it
    statement: The largest gap to the distribution, times the root of the count, stays below 2, as chance alone would have it.
    readout: Gap times the root of the numbers
    expect: { value: 1, tolerance: 1 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: edges-and-bar-weights, statement: 'edges holds 2 to 1025 numbers within ±1e6, each at least 0.001 above the one before, and weights one fewer, from 0 to 1e9 and not all 0.' }
  - { id: numbers-to-invert, statement: 'uniforms holds at most 4096 numbers from 0 to just under 1.' }
  oracle: mass-up-to-the-value
  properties:
  - mass-is-the-number
  - value-in-a-weighted-bar
  - sums-before-each-edge
  trace:
    path: steps
    adapter: inverted-numbers
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that for every row of bars and every number below the whole area the mass to the left of the place drawn is that number, that this mass never falls from left to right, that therefore a place at or before x comes from a number of at most the mass up to x and one after x from at least that, that the bars between rising edges hold exactly the weights given, and that every reference case has the values stated. Nothing proves anything about the source of the numbers, about rounding or the search, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.InverseTransformSampling
      title: Inverse transform sampling, the reference cases stated to Lean
      statement: 'Answers {edges} {weights} {grid} {picks} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let part = u * whole;', replace: 'let part = u;' }
    editViolates: mass-is-the-number
    editLabel: the stretch to the whole
    stepWord: Number
    lieViolates: [value-in-a-weighted-bar]
---

Line people up by height along a wall, all with the same room. Point at the wall anywhere, without looking. Whoever stands there is a person drawn at random, and common heights are drawn often, since many people of about that height stand side by side.

**The wall is the function.** The distribution function says for every value what share lies to its left. It rises from 0 to 1. Pointing at the wall is picking a share, and the person there is the value which has that share to its left. The method reads the curve sideways: in at the height, out at the place.

**Why it is right.** A number below the function at x gives a value of at most x, and a number above it one beyond x. Only a number equal to it can go either way: where a gap follows, it gives the far side. One single number has no chance of its own. An even number is at most 0.3 in three cases of ten. So the value is at most x as often as the function says, and that is what it means to have this distribution. For rows of bars Lean proves the step from number to place exactly.

**With pen and paper or by search.** For the wait for a click the function is one less e to the minus x, and turned round it is minus the logarithm of one less the number. For measured data, given as bars, there is a sum to walk along, and a search by halves finds the bar in a few looks.

**One number, one value, in order.** Larger numbers give larger values. Evenly spread or paired numbers therefore keep what is good about them, which no method that throws numbers away can offer. The numbers are an input here, so the same request always gives the same values.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [0.0, 1.0, 2.0, 4.0] | at most 1025 items |
| `uniforms` | json | [0.0625, 0.25, 0.5, 0.75, 0.875] | at most 4096 items |
| `weights` | json | [1.0, 5.0, 2.0] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{"bar":0,"u":0.0625,"value":0.5,"within":0.5}, {"bar":1,"u":0.25,"value":1.2,"within":0.2}, {"bar":1,"u":0.5,"value":1.6,"within":0.6}, {"bar":2,"u":0.75,"value":2.0,"within":0.0}, {"bar":2,"u":0.875,"value":3.0,"within":0.5}] |
| `sums` | [0.0, 1.0, 6.0, 8.0] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["bar", "u", "value", "within"])
- a chart of `sums`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.inverse-transform-sampling) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/inverse-transform-sampling) |
| CLI | `echo '{"edges":[0.0,1.0,2.0,4.0],"uniforms":[0.0625,0.25,0.5,0.75,0.875],"weights":[1.0,5.0,2.0]}' \| just capabilities invoke algoglyph.inverse-transform-sampling -` |
| Rhai | `inverse_transform_sampling(#{ … })` or `invoke("algoglyph.inverse-transform-sampling", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.inverse-transform-sampling/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_inverse-transform-sampling` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
