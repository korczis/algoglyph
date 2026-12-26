---
id: elliptic-filter
title: Elliptic filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: zavalishin-va-filters-2020
    ref: 'Sections 9.9 to 9.13: Jacobian elliptic functions, Landen transformations, elliptic rational functions and elliptic filters'
    purpose: algorithm-reference
tags:
  - iir
  - elliptic
  - cauer
  - lowpass
  - highpass
complexity: O(n · order) for n samples, five multiplications for each section of two poles
interaction: Ask for less loss, or allow more ripple, and the stop band begins closer to the edge. Raise the order and count the waves on both sides; the paler line is a Chebyshev filter of as many poles.
motivation: When the next channel begins right beside the wanted one, every hertz between the two is wasted. Of all filters with as many poles, this one wastes the least.
bounds:
  model: multiplications for n samples
  best: 5n
  worst: 20n
relations:
  - type: related_to
    target: chebyshev-filter
    reason: With the loss asked for without bound, the waves beyond the edge vanish and that filter is left.
  - type: related_to
    target: butterworth-filter
    reason: The other end of the choice, level everywhere and with the widest gap.
pedagogy:
  difficulty: advanced
  prerequisites:
    - chebyshev-filter
  objectives:
    - Explain what a zero on the unit circle does to a tone, and why the gain comes up again beyond it.
    - Relate the order, the ripple, the loss and the width of the gap, any three of which fix the fourth.
    - Choose between this filter and a gentler one when the shape of the wave matters.
  misconceptions:
    - Beyond the edge the gain does not keep falling; it comes back to the same loss again and again.
    - The stop band does not begin at the edge; between the two lies a gap in which nothing is promised.
    - More loss is not free; at the same order it is paid for with a wider gap.
  exercises:
  - id: zeros-moved
    prompt: Take the zeros off their places by adding where the section subtracts, run it and read which properties the independent oracle names.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, loss: 50, highpass: false }
    mutations:
    - { find: '* (flat - notch),', replace: '* (flat + notch),' }
    violates: [zeros-and-poles-of-cd, signal-obeys-the-elliptic-filter]
  - id: check-lies
    prompt: The first number kept left out of the second one's sum, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 0, 0, 0, 0, 0], sample_rate: 48000, cutoff: 6000, order: 4, ripple: 1, loss: 50, highpass: false }
    mutations:
    - { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [signal-obeys-the-elliptic-filter]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The band's edge lies from 0.001 to 0.499 of the sample rate, the ripple from 0.01 to 6 dB and the loss from 20 to 120 dB.
  invariants:
    - Before each sample every section keeps two numbers, which are all it knows of the past.
  limitations:
    - It holds on to the frequencies near the edge the longest of all these filters, so a sharp step comes out with much ringing.
    - Far beyond the edge it stops no more than right behind the gap; the filters without zeros keep falling.
experiments:
  - id: nothing-to-wave
    title: One pole
    params: { order: 1 }
    observe: With a single pole there is no zero and no wave; it is the same filter as Chebyshev's, and the gap is nearly everything.
  - id: six-poles
    title: Six poles
    params: { order: 6 }
    observe: The gap all but closes, and the gain touches the loss asked for again and again beyond it.
  - id: eighty-decibels
    title: Eighty decibels of loss
    params: { loss: 80 }
    observe: The waves beyond the edge sink out of sight, and the curve draws near to the Chebyshev filter's.
claims:
  - id: ripple-at-the-edge
    statement: A tone at the edge of the band comes out lower by the ripple, one decibel here, whatever the order.
    readout: Gain of a tone at the edge (measured)
    expect: { against: By the law, tolerance: 0.01 }
  - id: loss-kept-everywhere
    statement: The loudest of the tones sent through beyond the gap, the one at its very end among them, is down by the loss asked for.
    readout: Loudest tone in the stop band (measured)
    expect: { against: The loss asked for, tolerance: 0.01 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-between-two-bounds, statement: 'samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false.' }
  - { id: passband-edge-in-range, statement: 'sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it.' }
  - { id: ripple-and-loss, statement: 'ripple is a number from 0.01 to 6 and loss one from 20 to 120.' }
  - { id: one-to-eight-elliptic-poles, statement: 'order is a whole number from 1 to 8.' }
  oracle: theta-series-poles
  properties:
  - narrowest-gap
  - zeros-and-poles-of-cd
  - signal-obeys-the-elliptic-filter
  trace:
    path: steps
    adapter: elliptic-sections
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any commutative ring, that the fraction of the third order has the same square above and below at the band's edge, that the square of its lower part exceeds that of its upper part by (1 - w²)(w² - s²)² so that within the band no wave passes one, that its values at a frequency and at that frequency's image beyond the gap multiply to one number so that the stop band is the band turned over, that the squared sizes of the two denominators of the third order multiply to the weighed sum of the squares of its parts, that a tone at a zero on the unit circle leaves the upper part of its section as nothing, that the transposed form gives what the equation gives and only the output satisfies it, that outputs of weighted sums are weighted sums of outputs, and that the filters of order one and three in the reference cases give exactly the fractions stated. Nothing proves the fraction of any other order, that no filter has a narrower gap, that a section is stable, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.EllipticFilter
      title: Elliptic filter, the reference cases stated to Lean
      statement: 'Answers {order} {high} {p} {q} {r} {t} {u} {v} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '- s.a1 * y + kept[i][1];', replace: '- s.a1 * y;' }
    editViolates: signal-obeys-the-elliptic-filter
    editLabel: a section
    stepWord: Sample
    lieViolates: [signal-obeys-the-elliptic-filter]
---

A filter is asked for three things: how much it may bend what it keeps, how far down the rest must be, and how close to each other the two may lie. The elliptic filter answers the third question best. With a given number of poles, no other gets from the first bound to the second in less space.

**Zeros beyond the edge.** Chebyshev's filter waves within its band and then falls for good. It falls much deeper than anybody asked for, far away where nobody listens. This filter puts zeros just beyond the edge instead: at those frequencies nothing passes at all. Between them the gain comes back up, exactly to the loss asked for, and that is the price.

**A fraction that waves twice.** In place of a polynomial there is a fraction R, and its poles are its zeros turned over. Within the band it swings between −1 and 1. Beyond the gap it swings between one large number and infinity. One rule holds both together: R at a frequency times R at its image beyond the gap is always the same number.

**From the elliptic functions.** Yegor Zolotarev solved the problem of the best such fraction in 1877 with Jacobi's elliptic functions, and Wilhelm Cauer built filters by it around 1930. The functions look forbidding, but John Landen's transformation of 1775 turns them step by step into sines. Each step about squares the modulus, so after a few of them nothing is left to correct.

**What it costs.** The poles nearest to the edge lie very close to the axis and ring for long. A square wave comes out with much more ringing than from the gentler filters. Where the shape of the wave counts, take one of those.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `cutoff` | number | 12000.0 | 0.001 to 4990000.0 |
| `highpass` | boolean | false |  |
| `loss` | number | 40.0 | 20.0 to 120.0 |
| `order` | integer | 3 | 1 to 8 |
| `ripple` | number | 0.5 | 0.01 to 6.0 |
| `sample_rate` | number | 48000.0 | 1.0 to 10000000.0 |
| `samples` | json | [1.0, 1.0, 1.0, 1.0, … 8 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `sections` | [{ 5 fields }, { 5 fields }] |
| `selectivity` | 0.36880416690208967 |
| `steps` | [{"first":0.39726106558773633,"n":0,"value":0.18432719804392098}, {"first":0.8761504882994016,"n":1,"value":0.6860510077516164}, {"first":0.9745516662808027,"n":2,"value":1.117189565999413}, {"first":0.994770930622244,"n":3,"value":1.0886171169411056}, … 8 items] |
| `stop` | 18601.55080865353 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `selectivity`, `stop`
- a table of `sections` (["a1", "a2", "b0", "b1", "b2"])
- a table of `steps` (["first", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.elliptic-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/elliptic-filter) |
| CLI | `echo '{"cutoff":12000.0,"highpass":false,"loss":40.0,"order":3,"ripple":0.5,"sample_rate":48000.0,"samples":[1.0,1.0,1.0,1.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.elliptic-filter -` |
| Rhai | `elliptic_filter(#{ … })` or `invoke("algoglyph.elliptic-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.elliptic-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_elliptic-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
