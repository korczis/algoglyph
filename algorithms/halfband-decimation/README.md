---
id: halfband-decimation
title: Half-band decimation filter
taxonomy: signals/sampling
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: crochiere-rabiner-1983
    ref: 'Half-band filters, and sampling rates changed in stages of two'
    purpose: algorithm-reference
tags:
  - halfband
  - decimation
  - fir
complexity: K + 1 multiplications and 2K additions an output, for a filter of 4K − 1 coefficients
interaction: Bring the tone up to 24 kHz and watch it and the one that folds onto it pass more and more alike; at every place the two gains add up to one. More coefficients make the change steeper.
motivation: A receiver comes down from millions of samples in steps, and a step by two is the cheapest that a filter with a flat band can make.
bounds:
  model: multiplications for one output, for K coefficients a side
  best: 'K + 1'
  worst: 'K + 1'
relations:
  - type: related_to
    target: cic-decimator
    reason: It comes first where the rate is highest; half-band filters take over once a flat band matters.
  - type: related_to
    target: polyphase-resampler
    reason: The general case, for any ratio and any filter; the zeros and the mirror image make this one cheaper.
  - type: requires
    target: window-method-fir
    reason: The plate designs its side with a Kaiser window, as described there.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why half of the coefficients are zero when the filter cuts at a quarter of the sample rate.
    - Predict the gain of the tone that folds from the gain of the wanted one.
    - Count the multiplications the zeros and the mirror image save.
  misconceptions:
    - The filter does not stop what lies just above the new half rate; there it still passes nearly a half.
    - The ripple in the band cannot be chosen apart from that in the stopband; the one is the other's mirror image.
    - The middle coefficient is a half exactly, not about a half, whatever the design.
  exercises:
  - id: distance-of-two
    prompt: Reach one place further out in every pair, as if the zeros were at the odd distances, then run it and read which property the independent oracle names. A constant hides the mistake.
    input: { samples: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5], side: [0.28125, -0.03125] }
    mutations:
    - { find: 'let away = 2 * k + 1;', replace: 'let away = 2 * k;' }
    violates: [values-are-the-whole-filter]
  - id: check-lies
    prompt: The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5], side: [0.28125, -0.03125] }
    mutations:
    - { find: 'let away = 2 * k + 1;', replace: 'let away = 2 * k;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [values-are-the-whole-filter]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The side adds up to a quarter, or a constant does not come out as it went in.
  invariants:
    - The gains at f and at 1/2 − f add up to one, whatever the side holds.
  limitations:
    - It halves the rate and nothing else; another factor needs another filter.
    - The band just below the new half rate is spoiled, by the droop and by what folds.
    - The first outputs reach back before the signal began and see silence there.
experiments:
  - id: shortest
    title: Three coefficients
    params: { side: 1 }
    observe: A quarter, a half, a quarter; the tone that folds is still a tenth as strong as it came in.
  - id: at-the-edge
    title: At the edge
    params: { tone: 23 }
    observe: The tone passes at 0.63 and the one that folds onto it at 0.37, together one.
  - id: steep
    title: Twenty-four a side
    params: { side: 24, stop: 80, tone: 20 }
    observe: Now even 20 kHz passes whole, at 25 multiplications an output for a filter of 95.
  - id: alone
    title: The wanted tone alone
    params: { other: 0 }
    observe: Without the tone that folds the output shows how little the filter itself changes.
claims:
  - id: gains-add-up
    statement: Measured in one output, the gain of a tone and the gain of the one that folds onto it add up to one, within a millionth.
    readout: The two gains together
    expect: { value: 1, tolerance: 0.000001 }
  - id: folding-as-computed
    statement: The tone that folds is weakened by 63 dB, as the filter's response says, within 0.02 dB.
    readout: Folding tone passes (measured)
    expect: { against: Folding tone by the response, tolerance: 0.02 }
  - id: seven-for-twenty-three
    statement: Six coefficients a side make a filter of 23 that costs 7 multiplications an output.
    readout: Multiplications an output
    expect: { value: 7, tolerance: 0 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: a-signal-to-halve, statement: 'samples holds 1 to 1024 numbers within ±1e6.' }
  - { id: one-side-of-the-filter, statement: 'side holds 1 to 64 numbers within ±1e6.' }
  oracle: filter-with-its-zeros
  properties:
  - one-output-a-pair
  - values-are-the-whole-filter
  - gains-add-up-to-one
  - half-the-products-and-half-again
  trace:
    path: steps
    adapter: halved-outputs
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any commutative ring, that the middle sample and the pairs give the whole convolution with all the coefficients, the zeros among them, that the outputs for a signal and for the same signal with every other sample turned round add up to twice the middle coefficient times the middle sample, that a constant comes out times the sum of the filter, and that each reference case has the values stated of the whole convolution. Nothing proves how well a filter stops, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.HalfbandDecimation
      title: The half-band decimation filter, the reference cases stated to Lean
      statement: 'Answers {mid} {nums} {samples} {values}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let away = 2 * k + 1;', replace: 'let away = 2 * k;' }
    editViolates: values-are-the-whole-filter
    editLabel: the pairs
    stepWord: Output
    lieViolates: [values-are-the-whole-filter]
---

A filter that halves a sample rate and is nearly free. It cuts exactly in the middle of the old band, and a filter that does so can have a zero at every second place. The rest is its own mirror image, so two samples share each multiplication. A receiver puts several in a row, each at half the rate of the one before.

**Where the zeros come from.** The ideal filter that passes the lower half of a band is a sinc that crosses zero at every second sample, and is a half in the middle. A window laid over it changes the heights but keeps the zeros. The second panel shows both.

**Two gains that add up to one.** Turn every other sample of a signal round, and a tone of frequency f becomes one of 1/2 − f. In the filter only the middle coefficient meets samples that stayed; the side meets only samples that were turned. Add the two outputs and the side cancels, whatever it holds, leaving the middle sample. So the gain at f and at 1/2 − f make one together, and 1/2 − f is just the frequency that folds onto f.

**What follows from it.** What the filter spoils in the band it also lets through from above, and the reverse: a stopband 60 dB down means a band flat to a thousandth. At a quarter of the old rate both gains are a half. Around there the output is of no use, and the next stage or the last filter must cut it off.

**The cost.** Of 4K − 1 coefficients, 2K − 2 are zero, 2K go in pairs and one is a half. An output takes K + 1 multiplications, and in whole numbers the half is a shift.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `samples` | json | [0.0, 1.0, 2.0, 3.0, … 12 items] | at most 1024 items |
| `side` | json | [0.28125, -0.03125] | at most 64 items |

## Result of the reference request

| Field | Value |
|---|---|
| `multiplications` | 3 |
| `passes` | 1.0 |
| `steps` | [{"centre":0.0,"m":0,"pairs":-0.03125,"value":-0.03125}, {"centre":0.0,"m":1,"pairs":0.1875,"value":0.1875}, {"centre":2.0,"m":2,"pairs":0.96875,"value":1.96875}, {"centre":4.0,"m":3,"pairs":2.0,"value":4.0}, {"centre":6.0,"m":4,"pairs":3.0625,"value":6.0625}, {"centre":8.0,"m":5,"pairs":3.625,"value":7.625}] |
| `stops` | 0.0 |
| `whole` | 7 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `multiplications`, `passes`, `stops`, `whole`
- a table of `steps` (["centre", "m", "pairs", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.halfband-decimation) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/halfband-decimation) |
| CLI | `echo '{"samples":[0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,7.0,6.0,5.0],"side":[0.28125,-0.03125]}' \| just capabilities invoke algoglyph.halfband-decimation -` |
| Rhai | `halfband_decimation(#{ … })` or `invoke("algoglyph.halfband-decimation", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.halfband-decimation/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_halfband-decimation` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
