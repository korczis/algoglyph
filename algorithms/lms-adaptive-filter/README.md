---
id: lms-adaptive-filter
title: LMS adaptive filter
taxonomy: signals/adaptive
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: widrow-hoff-1960
    ref: 'The rule itself, for a switching circuit that learns: move every weight by the error times its input'
    purpose: history
tags:
  - lms
  - gradient
  - adaptive
complexity: O(n · t) for n samples and t weights
interaction: Raise the rate and the error falls sooner but settles higher. Give the filter more weights than the path has and it settles higher still.
motivation: A receiver hears the station and its echo off a hill, and the hill moves as the car drives on. No fixed filter takes the echo away. One that watches its own error and mends itself does.
bounds:
  model: multiplications for n samples and t weights, the plain rule
  best: 2 · n · t
  worst: 2 · n · t
relations:
  - type: related_to
    target: digital-pll
    reason: The same idea with one number to find, a phase, in place of a set of weights.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the error times a sample says which way to move that sample's weight.
    - Choose a rate between slow learning and a restless end.
    - Tell when the weights run away, from the rate and the power of the input.
  misconceptions:
    - The error does not go to nothing; what the filter cannot explain stays, and the steps add to it.
    - More weights are not better; each one that has nothing to do still trembles.
    - The filter does not need to know the path; it needs a value to compare its guess with.
  exercises:
  - id: wrong-way
    prompt: Move the weights the other way, run it and read which property the independent oracle names. The error grows with every sample.
    input: { samples: [1, 1, 1, 1], wanted: [2, 2, 2, 2], taps: 1, rate: 0.5, normalised: false }
    mutations:
    - { find: 'weights[i] += step', replace: 'weights[i] -= step' }
    violates: [errors-from-the-errors-before, weights-from-the-errors]
  - id: check-lies
    prompt: Let every weight learn from the newest sample only, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 0, -1, 2, 1, -1], wanted: [2, 1, -2, 3, 4, -1], taps: 2, rate: 0.25, normalised: false }
    mutations:
    - { find: 'weights[i] += step * error * held[i];', replace: 'weights[i] += step * error * held[0];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [errors-from-the-errors-before]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - There is a wanted value for every sample.
  invariants:
    - Every weight is the sum of all errors so far, each times the rate and the sample it met.
  limitations:
    - An input that is strong at some frequencies and weak at others is learnt fast at the first and slowly at the second.
    - With the plain rule a rate that suits a soft input may be too large for a loud one.
    - Voice in the wanted signal is an error like any other and shakes the weights.
experiments:
  - id: patient
    title: A slow rate
    params: { rate: 0.002 }
    observe: The error comes down a long slope and lies on the noise.
  - id: hasty
    title: A fast rate
    params: { rate: 0.12 }
    observe: It is there after some twenty samples and stays almost 3 dB above the noise.
  - id: idle-weights
    title: Weights with nothing to do
    params: { rate: 0.12, taps: 16 }
    observe: Rate times weights comes near 2, and the error settles 14 dB above the noise.
claims:
  - id: settles-by-the-law
    statement: The error power over the second half of 40000 samples is the noise and what the steps stir up, within a tenth of a decibel.
    readout: Error power, settled (measured)
    expect: { against: Noise and what the steps stir up, tolerance: 0.1 }
  - id: found-soon
    statement: 'The square of the distance shrinks by 1 − 2 · rate + rate² · weights a sample on average, so at a rate of 0.02 and eight weights they are within a tenth of the first distance after about 123 samples; nine runs in ten need between 103 and 153.'
    readout: Within a tenth of the way after
    expect: { value: 123, tolerance: 30 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-and-wanted, statement: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048.' }
  - { id: taps-and-rate, statement: 'taps is a whole number from 1 to 32, rate from 0 to 2, normalised true or false.' }
  oracle: no-weights-kept
  properties:
  - errors-from-the-errors-before
  - weights-from-the-errors
  trace:
    path: steps
    adapter: learning-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions and the plain rule, that asked again at once the filter is wrong by the old error times one less the step times the power, that when the wanted signal is itself such a weighted sum the squared distance to its weights falls by the step times two less the step times the power, times the squared error, that over a whole signal the loop itself brings the distance down by exactly the sum of these amounts, that it therefore never ends further away while step times power is at most two, and that every reference case has the errors and the last weights stated. Nothing proves how fast the weights arrive, what noise does to them, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.LmsAdaptiveFilter
      title: LMS adaptive filter, the reference cases stated to Lean
      statement: 'Answers {taps} {rate_of} {samples} {wanted} {errNums} {errDens} {wNums} {wDens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'weights[i] += step', replace: 'weights[i] -= step' }
    editViolates: errors-from-the-errors-before
    editLabel: the direction of the move
    stepWord: Sample
    lieViolates: [errors-from-the-errors-before]
---

In 1960 Bernard Widrow and his student Marcian Hoff wanted a circuit that learns from its mistakes. The rule they wrote down has one line. It sits today in modems, in telephones that cancel their own echo and in headphones that cancel the aeroplane.

**The line.** The filter guesses, and is told the right value. If it was too low, the weights that stood at positive samples should have been larger and those at negative ones smaller. The error times the sample says both at once, the way and how much. A small part of it is added to each weight. That is the slope of the squared error for this one sample, taken without any averaging.

**Two ends of a rope.** A small rate averages over many samples: it is slow, and comes to rest close to the best weights. A large one is there at once and keeps running after every bit of noise. For an input of plus or minus one the price can be written down: the noise times rate times weights, over two less rate times weights.

**The edge.** When the rate times the power of the samples held passes two, every mend is worse than the fault. The weights then run away. Dividing the step by that power, which `normalised` does, takes the loudness out of the question.

**What it is told.** The wanted value need not be known in advance. To take a hum out of a voice, the hum from the socket is the input and the voice with its hum is what is wanted. The filter can only explain the hum, so the voice is what is left as the error.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `normalised` | boolean | false |  |
| `rate` | number | 0.25 | 0.0 to 2.0 |
| `samples` | json | [1.0, 0.0, -1.0, 2.0, 1.0, -1.0] | at most 2048 items |
| `taps` | integer | 2 | 1 to 32 |
| `wanted` | json | [2.0, 1.0, -2.0, 3.0, 4.0, -1.0] | at most 2048 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{"error":2.0,"guess":0.0,"n":0,"power":1.0}, {"error":1.0,"guess":0.0,"n":1,"power":1.0}, {"error":-1.5,"guess":-0.5,"n":2,"power":1.0}, {"error":1.5,"guess":1.5,"n":3,"power":5.0}, {"error":2.625,"guess":1.375,"n":4,"power":5.0}, {"error":0.09375,"guess":-1.09375,"n":5,"power":2.0}] |
| `weights` | [2.2578125, 1.2109375] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["error", "guess", "n", "power"])
- a chart of `weights`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lms-adaptive-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/lms-adaptive-filter) |
| CLI | `echo '{"normalised":false,"rate":0.25,"samples":[1.0,0.0,-1.0,2.0,1.0,-1.0],"taps":2,"wanted":[2.0,1.0,-2.0,3.0,4.0,-1.0]}' \| just capabilities invoke algoglyph.lms-adaptive-filter -` |
| Rhai | `lms_adaptive_filter(#{ … })` or `invoke("algoglyph.lms-adaptive-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.lms-adaptive-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_lms-adaptive-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
