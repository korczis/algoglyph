---
id: bilinear-transform
title: Bilinear transform
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: tustin-time-series-1947
    ref: 'Linear systems treated as series of numbers, with the integral taken by the rule of the trapezium'
    purpose: history
tags:
  - iir
  - mapping
  - prewarp
complexity: O(m²) for a filter of order m
interaction: Move the edge towards half the rate and watch the digital curve bend away from the analog one, yet meet it at the edge. Switch the match off and it misses the edge as well.
motivation: Decades of filters were worked out for coils and capacitors, with tables of what is best. A receiver or a synthesizer made of numbers can have them all, if there is a way across that keeps what was good about them.
bounds:
  model: multiplications for a filter of order m, the last division aside
  best: 3 · (m² + 3 · m) / 2
  worst: 3 · (m² + 3 · m) / 2
relations:
  - type: related_to
    target: butterworth-filter
    reason: Its sections are this transform of the analog Butterworth filter, worked out by hand.
  - type: related_to
    target: chebyshev-filter
    reason: The same for the filter that ripples.
  - type: related_to
    target: state-variable-filter
    reason: Two integrators by the rule of the trapezium are this transform, one integrator at a time.
pedagogy:
  difficulty: intermediate
  objectives:
    - Say what becomes of an integral when it is added up in trapezia.
    - Explain why a filter that settles still settles after the transform.
    - Choose the pull so that one frequency stays where it was.
  misconceptions:
    - The transform does not add an error to the strength; it moves the frequencies, and each keeps the strength it had.
    - Only one frequency can be matched, not the whole curve.
    - A higher rate does not remove the squeeze; it moves it up, out of the way.
  exercises:
  - id: one-sign-turned
    prompt: Take 1 + q for the powers of s below the line as well, run it and read which properties the independent oracle names. What is left below the line has no poles but at half the rate.
    input: { above: [1], below: [1, 1.4, 1], pull: 0.5 }
    mutations:
    - { find: 'low = widen(low, -1.0);', replace: 'low = widen(low, 1.0);' }
    violates: [coefficients-counted-out, sounds-like-the-analog-one, powers-taken-in-turn]
  - id: check-lies
    prompt: Say that the first power was never taken, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { above: [1], below: [1, 1.4, 1], pull: 0.5 }
    mutations:
    - { find: 'steps: steps }', replace: 'steps: [] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [powers-taken-in-turn]
algorithm:
  properties:
    deterministic: true
    online: false
  preconditions:
    - The polynomial below has no coefficient under zero and is no shorter than the one above.
  invariants:
    - After every power both polynomials are the part taken so far, cleared of the same factor.
  limitations:
    - All frequencies up to the highest are squeezed under half the rate, so near the top the curve is not that of the analog filter.
    - One long recursion loses digits when the order is high and the edge low; sections of the second order keep them.
experiments:
  - id: not-matched
    title: The edge not matched
    params: { matched: false }
    observe: The edge ends up at 0.24 of the rate instead of 0.3, and a tone there is weaker than it should be.
  - id: low-edge
    title: An edge far below half the rate
    params: { at: 0.03 }
    observe: The two curves lie on one another nearly everywhere, and an octave stays an octave.
  - id: steep
    title: A filter of the fourth order
    params: { order: 4 }
    observe: The fall is steeper, and steeper still in the digital filter, because it has less room for it.
claims:
  - id: edge-kept
    statement: With the edge matched a tone at it comes out of the digital filter as strong as out of the analog one, to a thousandth.
    readout: Strength at the edge (measured)
    expect: { against: Strength of the analog filter there, tolerance: 0.001 }
  - id: tones-on-the-curve
    statement: Every tone sent through lies on the analog curve read at the frequency that belongs to it.
    readout: Largest miss of a tone
    expect: { below: 0.0001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: analog-fraction, statement: 'below holds 2 to 9 numbers from 0 to 1e6 with the last at least 1e-6, and above 1 to as many within ±1e6.' }
  - { id: pull-of-the-match, statement: 'pull is from 0.001 to 1000.' }
  oracle: binomials-counted
  properties:
  - coefficients-counted-out
  - sounds-like-the-analog-one
  - powers-taken-in-turn
  trace:
    path: steps
    adapter: transformed-coefficients
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the script's loop over any ordered field, that after every power taken both polynomials are the part taken so far with s replaced, cleared of one common factor, with a short polynomial above the line filled up with zeros by the loop; that for a pull above zero and coefficients below the line that are not negative and not all zero the number divided by is above zero; that at every q of the complex plane but -1 the two polynomials returned are the analog ones at the s that belongs to q, times one common number that is not zero, so that for real q the fraction of the two is the same; that the tone with the half angle's tangent t lies on the unit circle and belongs to the analog tone t over pull; that when every pole of the analog filter lies to the left of the axis and the last coefficient below the line is above zero every pole of the digital filter lies inside the unit circle; that both lists returned are as long as the polynomial below the line; and that every reference case has the coefficients stated. Nothing proves that the pull is the tangent of the wanted frequency's angle, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.BilinearTransform
      title: Bilinear transform, the reference cases stated to Lean
      statement: 'Answers {pull_of} {above_of} {below_of} {top} {top_dens} {low} {low_dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'low = widen(low, -1.0);', replace: 'low = widen(low, 1.0);' }
    editViolates: coefficients-counted-out
    editLabel: the sign of the delay
    stepWord: Coefficient
    lieViolates: [powers-taken-in-turn]
---

An analog filter is written with one letter: s. One over s is an integral, a capacitor filling up. A computer has no integral. It has samples, and it has a delay: the sample before.

**Trapezia.** Add up a signal in trapezia, half of the last sample and half of this one, and you have an integral as good as samples allow. Written with the delay `q` that is (1 + q) over (1 - q), times a factor. Turn it over and you have what to put in place of `s`. Arnold Tustin worked with series of numbers in this way in 1947, in a paper about regulators and servo motors.

**Nothing blows up.** An analog filter settles when its poles lie to the left of the axis. The transform takes that whole half of the plane into the unit circle, where the poles of a digital filter must lie to settle. The axis itself, where the pure tones are, goes onto the circle.

**The squeeze.** The axis is endless and the circle is not. All frequencies there are have to fit below half the rate. Low ones hardly move. High ones are pressed together, by the tangent.

**The match.** The factor in front is free. Choose it so that the most important frequency, mostly the edge, lands where it was. That is the `pull`. The curve then has the right strength at the edge, and bends away beyond it.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `above` | json | [1.0] | at most 9 items |
| `below` | json | [1.0, 1.4, 1.0] | at most 9 items |
| `pull` | number | 0.5 | 0.001 to 1000.0 |

## Result of the reference request

| Field | Value |
|---|---|
| `low` | [1.0, -0.7692307692307693, 0.2820512820512821] |
| `steps` | [{"low":1.0,"place":0,"power":2,"top":0.0}, {"low":1.7,"place":0,"power":1,"top":0.0}, {"low":-0.30000000000000004,"place":1,"power":1,"top":0.0}, {"low":1.95,"place":0,"power":0,"top":0.25}, {"low":-1.5,"place":1,"power":0,"top":0.5}, {"low":0.55,"place":2,"power":0,"top":0.25}] |
| `top` | [0.12820512820512822, 0.25641025641025644, 0.12820512820512822] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a chart of `low`
- a table of `steps` (["low", "place", "power", "top"])
- a chart of `top`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bilinear-transform) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bilinear-transform) |
| CLI | `echo '{"above":[1.0],"below":[1.0,1.4,1.0],"pull":0.5}' \| just capabilities invoke algoglyph.bilinear-transform -` |
| Rhai | `bilinear_transform(#{ … })` or `invoke("algoglyph.bilinear-transform", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bilinear-transform/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bilinear-transform` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
