---
id: chebyshev-filter
title: Chebyshev filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: smith-dsp-guide
    ref: 'Chapter 20, Chebyshev Filters: the ripple traded for steepness, and the poles moved from a circle to an ellipse'
    purpose: algorithm-reference
tags:
  - iir
  - chebyshev
  - lowpass
  - highpass
complexity: O(n · order) for n samples, five multiplications for each section of two poles
interaction: Allow more ripple and the gain falls faster beyond the edge, against a filter without a ripple of as many poles. Raise the order, move the edge or keep the highs.
motivation: When the edge has to be steep and the poles are few, the gain in the band may be let go a little. This filter spends exactly the ripple allowed, and spends it evenly.
bounds:
  model: multiplications for n samples
  best: 5n
  worst: 20n
relations:
  - type: related_to
    target: butterworth-filter
    reason: With the ripple towards zero, and the edge moved, the ellipse of its poles becomes that filter's circle.
  - type: related_to
    target: biquad-filters
    reason: Each of its sections is one.
pedagogy:
  difficulty: intermediate
  prerequisites:
    - butterworth-filter
  objectives:
    - Explain why a polynomial that waves evenly within the band grows the fastest beyond it.
    - Relate the ripple allowed to the width of the ellipse on which the poles lie.
    - Choose between a level band and a steep edge for a task.
  misconceptions:
    - The edge is not where the power is halved; it is where the gain leaves the ripple.
    - The ripple is not a flaw of the arithmetic; it is the price agreed on, and every wave uses all of it.
    - An even order does not start at a gain of one; it starts at the bottom of a wave.
  exercises:
  - id: on-the-circle
    prompt: Put the pair of poles at the distance they would have on a circle of the ellipse's width, run it and read which property the independent oracle names.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, highpass: false }
    mutations:
    - { find: 'let far = width * width + cos(angle) ** 2;', replace: 'let far = width * width;' }
    violates: [waves-within-the-ripple, poles-from-the-ellipse]
  - id: check-lies
    prompt: The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, highpass: false }
    mutations:
    - { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [signal-obeys-the-rippled-filter]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The band's edge lies from 0.001 to 0.499 of the sample rate, and the ripple from 0.01 to 6 dB.
  invariants:
    - Before each sample every section keeps two numbers, which are all it knows of the past.
  limitations:
    - It delays the frequencies near the edge much longer than the others, more so than a filter without a ripple.
    - It has no zeros at finite frequencies; a filter with ripple on both sides of the edge is steeper still.
experiments:
  - id: no-pole-to-spare
    title: One pole
    params: { order: 1 }
    observe: With a single pole there is nothing to wave; it is the same filter with or without a ripple.
  - id: more-ripple
    title: Four decibels of ripple
    params: { ripple: 4, order: 5 }
    observe: The gain waves by four decibels, and an octave beyond the edge it is twenty decibels lower than the level filter's.
  - id: eight-poles
    title: Eight poles
    params: { order: 8 }
    observe: An octave beyond the edge nothing is left to see, and every edge of the square wave rings for long.
claims:
  - id: edge-at-the-ripple
    statement: A tone at the edge of the band comes out lower by the ripple, one decibel here, whatever the order.
    readout: Gain of a tone at the edge (measured)
    expect: { against: By the law, tolerance: 0.01 }
  - id: noise-follows-the-waves
    statement: Read on white noise, no line within the band is a whole decibel off the law.
    readout: Noise off the law within the band, at most
    expect: { value: 0, tolerance: 0.99 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-ripple, statement: 'samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.' }
  - { id: edge-below-half-the-rate, statement: 'sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.' }
  - { id: ripple-in-decibels, statement: 'ripple is a number from 0.01 to 6.' }
  - { id: one-to-eight-rippled-poles, statement: 'order is a whole number from 1 to 8.' }
  oracle: poles-on-the-ellipse
  properties:
  - waves-within-the-ripple
  - poles-from-the-ellipse
  - signal-obeys-the-rippled-filter
  trace:
    path: steps
    adapter: section-waves
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the script's design and loop over any ordered field, that for every order n, low-pass and high-pass, the designed chain divides the square of a tone's strength by 1 + e²T(w)², the lowering of an even order included, where T is the Chebyshev polynomial of the order and w the tangent of the tone's half angle over the edge or for a high-pass that turned over; that this law stays between 1 / (1 + e²) and one within the band; that T is one and minus one in turn at n + 1 points running down from one to minus one and is one at the edge, so that all waves reach one height; that every pole of every section of the design lies inside the unit circle; that a tone times the number a section's two polynomials give for it satisfies the section's equation; that the loop, sample by sample through all sections in the transposed form, gives what each section's equation gives over the whole signal, one after another; that only the output satisfies the equation and that outputs of weighted sums are weighted sums of outputs; and that the filters of order one and three in the reference cases give exactly the fractions stated. The sines, the roots and the powers with a fraction in the exponent are numbers with stated properties: a turn of size one whose powers lean to the right until the n-th stands straight up, a number above one whose n-th power is 1/e plus the root of 1/e² + 1, and a lowering whose square times 1 + e² is one. Nothing proves that the real functions have these properties, that the edge number is a tangent, that the output of a tone that starts at the first sample comes ever closer to the steady one, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.ChebyshevFilter
      title: Chebyshev filter, the reference cases stated to Lean
      statement: 'Answers {order} {high} {p} {q} {r} {t} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    editViolates: signal-obeys-the-rippled-filter
    editLabel: a section
    stepWord: Sample
    lieViolates: [signal-obeys-the-rippled-filter]
---

A filter with few poles cannot be level in its band and steep at its edge at once. The Butterworth filter spends all it has on being level at zero, and so departs from it more and more towards the edge. This one spreads the same departure over the whole band.

**The polynomial that waves.** Pafnuty Chebyshev asked in the 1850s which polynomial stays closest to zero over an interval. It is the one that swings between its bounds as often as its degree lets it, all swings of one height. Beyond the interval the same polynomial grows faster than any other with those bounds. Put into the squared gain 1/(1 + e²T(w)²), the first property gives a ripple of a known depth and the second the steep fall.

**From circle to ellipse.** The poles keep their angles but move onto an ellipse, nearer to the axis of frequencies. The more ripple is allowed, the narrower the ellipse, the longer each pole rings, and the higher its own peak in the gain. Those peaks are the waves.

**An even order.** T of an even degree is 1 or -1 at zero, so the gain there is the lowest the ripple allows. The first section is turned down by that much, and the tops of the waves reach one.

**What it costs.** The poles near the axis hold on to the frequencies at the edge. A square wave comes out with a bump behind each step, and speech or music near the edge arrives late.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `cutoff` | number | 12000.0 | 0.001 to 4990000.0 |
| `highpass` | boolean | false |  |
| `order` | integer | 3 | 1 to 8 |
| `ripple` | number | 0.9691001300805642 | 0.01 to 6.0 |
| `sample_rate` | number | 48000.0 | 1.0 to 10000000.0 |
| `samples` | json | [1.0, 1.0, 1.0, 1.0, … 8 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `sections` | [{ 5 fields }, { 5 fields }] |
| `steps` | [{"first":0.3333333333333333,"n":0,"value":0.1333333333333333}, {"first":0.7777777777777777,"n":1,"value":0.5777777777777776}, {"first":0.9259259259259258,"n":2,"value":1.0459259259259257}, {"first":0.9753086419753085,"n":3,"value":1.0953086419753084}, … 8 items] |
| `width` | 0.5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `width`
- a table of `sections` (["a1", "a2", "b0", "b1", "b2"])
- a table of `steps` (["first", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.chebyshev-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/chebyshev-filter) |
| CLI | `echo '{"cutoff":12000.0,"highpass":false,"order":3,"ripple":0.9691001300805642,"sample_rate":48000.0,"samples":[1.0,1.0,1.0,1.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.chebyshev-filter -` |
| Rhai | `chebyshev_filter(#{ … })` or `invoke("algoglyph.chebyshev-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.chebyshev-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_chebyshev-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
