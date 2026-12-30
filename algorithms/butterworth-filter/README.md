---
id: butterworth-filter
title: Butterworth filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: butterworth-1930
    ref: 'The response 1/√(1 + x^(2n)) and the filter as a chain of stages of two'
    purpose: algorithm-reference
tags:
  - iir
  - butterworth
  - lowpass
  - highpass
complexity: O(n · order) for n samples, five multiplications for each section of two poles
interaction: Raise the order and the edge of the band gets steeper, while the square wave starts to overshoot. Move the cut-off, or keep the highs instead.
motivation: The filter to reach for when nothing in the band may be favoured. Loudspeaker crossovers, measuring instruments and the stage before a converter use it, since what it lets through it leaves level.
bounds:
  model: multiplications for n samples
  best: 5n
  worst: 20n
relations:
  - type: related_to
    target: biquad-filters
    reason: Each of its sections is one, with a damping the order dictates.
  - type: related_to
    target: window-method-fir
    reason: The other way to a filter, with no feedback, exact timing and many more multiplications.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why evenly spaced poles give a gain without a ripple.
    - Split a filter of any order into sections of two poles and say why one does.
    - Foresee what a steeper edge costs in time.
  misconceptions:
    - The cut-off is not where the filter begins to act; there the power is already halved, whatever the order.
    - A higher order is not simply better; it rings longer and overshoots more at an edge.
    - Two filters of order two, one after the other, are not one of order four; the dampings differ.
  exercises:
  - id: same-damping
    prompt: Give both sections of a fourth-order filter the damping of the second order, run it and read which property the independent oracle names. The gain at the cut-off falls to a half where it should be the root of a half.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, highpass: false }
    mutations:
    - { find: 'let damping = 2.0 * sin(PI() * (2 * i + 1) / (2 * input.order));', replace: 'let damping = sqrt(2.0);' }
    violates: [maximally-flat, poles-from-the-circle]
  - id: check-lies
    prompt: The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, highpass: false }
    mutations:
    - { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [signal-obeys-the-whole-filter]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The cut-off lies from 0.001 to 0.499 of the sample rate.
  invariants:
    - Before each sample every section keeps two numbers, which are all it knows of the past.
  limitations:
    - It shifts different frequencies by different times; run it forwards and backwards where that matters.
    - The gain near half the sample rate falls faster than the analogue filter's, for the transform squeezes all above into the band.
    - No other filter without a ripple is as level at zero, but one that may ripple is steeper for the same order.
experiments:
  - id: one-pole
    title: One pole
    params: { order: 1 }
    observe: The corner of the square wave is rounded and never overshoots; an octave up, seven decibels are gone.
  - id: eight-poles
    title: Eight poles
    params: { order: 8 }
    observe: An octave up fifty decibels are gone, and every edge overshoots by a sixth and rings.
  - id: highs
    title: The highs
    params: { high: true }
    observe: The square wave leaves only its edges, and the gain is the mirror of the low-pass.
claims:
  - id: root-of-a-half
    statement: Measured on white noise, the gain at the cut-off is the root of a half, within half a decibel.
    readout: Gain at the cut-off (measured)
    expect: { against: By the law, tolerance: 0.5 }
  - id: same-at-every-order
    statement: The gain at the cut-off is -3.01 dB for eight poles as for one.
    readout: By the law
    expect: { value: -3.01, tolerance: 0.005 }
    setup:
      params: { order: 8 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-filter, statement: 'samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.' }
  - { id: cutoff-below-half-the-rate, statement: 'sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.' }
  - { id: one-to-eight-poles, statement: 'order is a whole number from 1 to 8.' }
  oracle: poles-on-the-circle
  properties:
  - maximally-flat
  - poles-from-the-circle
  - signal-obeys-the-whole-filter
  trace:
    path: steps
    adapter: section-values
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the script's design and loop over any ordered field, that for every order n, low-pass and high-pass, the designed chain divides the square of a tone's strength by 1 + w^(2n), where w is the tangent of the tone's half angle over the cut-off or for a high-pass that turned over, so that at the cut-off half the power is left; that every pole of every section of the design lies inside the unit circle; that a tone times the number a section's two polynomials give for it satisfies the section's equation; that a constant that comes out of a low-pass section as a constant comes out unchanged; that the loop, sample by sample through all sections in the transposed form, gives what each section's equation gives over the whole signal, one after another; that only the output satisfies the equation and that outputs of weighted sums are weighted sums of outputs; and that the filters of order one and three in the reference cases give exactly the fractions stated. The sines are a parameter with one stated property: the turn they belong to has size one, points up, leans to the right in all powers below the n-th and stands straight up in the n-th. Nothing proves that the real sine has this property, that the cut-off number is a tangent, that the output of a tone that starts at the first sample comes ever closer to the steady one, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.ButterworthFilter
      title: Butterworth filter, the reference cases stated to Lean
      statement: 'Answers {order} {high} {p} {q} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    editViolates: signal-obeys-the-whole-filter
    editLabel: a section
    stepWord: Sample
    lieViolates: [signal-obeys-the-whole-filter]
---

Stephen Butterworth asked for a filter that treats everything it lets through alike. In 1930 that was rare: filters were built from coils and condensers, and their gain waved up and down through the band.

**Flat, as far as it goes.** The squared gain is 1/(1 + w^(2n)) for the frequency w, measured from the cut-off, and the order n. At w = 0 all its slopes up to the last but one are zero, and no filter with n poles and nothing but poles is more level there. At w = 1 it is a half for every n. Past the cut-off it falls by 6n decibels an octave.

**Poles on a circle.** The denominator 1 + w^(2n) is zero at 2n points spread evenly on a circle. The half of them to the left of the axis are the poles, and they decay. Each pair of mirrored ones gives a polynomial of second degree with real coefficients: a section. A damping belongs to each, and when their sizes are multiplied every power of w between the first and the last cancels.

**Why sections.** One equation with eight terms of feedback would be the same filter on paper. In numbers its coefficients nearly cancel, and a rounding in the last digit can move a pole out of the circle. Chained in twos, each section guards its own pair.

**From circuit to samples.** The bilinear transform squeezes the endless axis of analogue frequencies into half the sample rate. The cut-off is stretched beforehand with a tangent, so that it lands where it was asked for.

**What it costs.** A steep edge in frequency is a long ringing in time. One pole rounds a square wave; two overshoot it by a twenty-fifth; eight by a sixth.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `cutoff` | number | 12000.0 | 0.001 to 4990000.0 |
| `highpass` | boolean | false |  |
| `order` | integer | 3 | 1 to 8 |
| `sample_rate` | number | 48000.0 | 1.0 to 10000000.0 |
| `samples` | json | [1.0, 1.0, 1.0, 1.0, … 8 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `sections` | [{ 5 fields }, { 5 fields }] |
| `steps` | [{"first":0.49999999999999994,"n":0,"value":0.16666666666666663}, {"first":0.9999999999999999,"n":1,"value":0.6666666666666665}, {"first":1.0,"n":2,"value":1.111111111111111}, {"first":1.0,"n":3,"value":1.1111111111111112}, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `sections` (["a1", "a2", "b0", "b1", "b2"])
- a table of `steps` (["first", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.butterworth-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/butterworth-filter) |
| CLI | `echo '{"cutoff":12000.0,"highpass":false,"order":3,"sample_rate":48000.0,"samples":[1.0,1.0,1.0,1.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.butterworth-filter -` |
| Rhai | `butterworth_filter(#{ … })` or `invoke("algoglyph.butterworth-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.butterworth-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_butterworth-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
