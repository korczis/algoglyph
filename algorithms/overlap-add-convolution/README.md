---
id: overlap-add-convolution
title: Overlap-add fast convolution
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: stockham-1966
    ref: 'Long signals convolved in sections by the fast Fourier transform, and when that is cheaper'
    purpose: algorithm-reference
tags:
  - convolution
  - fft
  - blocks
complexity: O(n log t) for n samples and t taps
interaction: Lengthen the echo and watch the definition fall behind. Then try a longer transform, and see that beyond a point it saves nothing more.
motivation: The echo of a hall lasts seconds, and at 48,000 samples a second that is a filter of more than a hundred thousand taps. By the definition every sample would cost as many products. In blocks it costs a few dozen, and a hall fits into a pedal.
bounds:
  model: real products for a sample, with t taps and a transform of N
  best: (4 · N · log₂ N + 6 · N) / (N - t + 1)
  worst: (4 · N · log₂ N + 6 · N) / (N - t + 1)
relations:
  - type: uses
    target: fft-butterfly
    reason: Every block goes through the transform once in each direction.
  - type: related_to
    target: schroeder-reverb
    reason: The other way to a hall, from a few loops of delay and not from a measured echo.
  - type: related_to
    target: partitioned-convolution
    reason: Cuts the filter as well, so that the first values need not wait for a whole block.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a convolution may be cut into blocks at any place.
    - Say how long a transform must be for a block and its tail.
    - Tell when the way over the frequencies is cheaper than the definition.
  misconceptions:
    - The blocks leave no seam; the added tails give the same values as the whole, but for rounding.
    - A longer transform is not always cheaper; past a few times the taps the price rises again.
    - A transform as long as the block is too short; the tail would come round and fall on the block's own start.
  exercises:
  - id: tail-thrown-away
    prompt: Let every block write over what the one before left, run it and read which property the independent oracle names. That is the click heard at every seam.
    input: { samples: [1, 2, 3, 4, 5, 6, 7], taps: [1, 0, 2], size: 8 }
    mutations:
    - { find: 'values[from + i] += y[i] / size;', replace: 'values[from + i] = y[i] / size;' }
    violates: [values-of-the-whole-convolution]
  - id: check-lies
    prompt: Say of every block that it found no tail, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 2, 3, 4, 5, 6, 7], taps: [1, 0, 2], size: 8 }
    mutations:
    - { find: 'tail: values[from]', replace: 'tail: 0.0' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [blocks-with-their-tails]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The transform is a power of two and at least twice as long as the filter.
  invariants:
    - After every block the values before its end are those of the whole convolution.
  limitations:
    - Nothing comes out before a whole block has come in, so the sound is late by a block.
    - The rounding of a value depends on the loudest one in its block, so a very quiet place beside a loud one is less exact.
experiments:
  - id: short-filter
    title: A short filter
    params: { taps: 8, times: '2' }
    observe: The definition wins. Eight products a sample are fewer than two transforms of sixteen.
  - id: long-echo
    title: A long echo
    params: { taps: 1024, times: '4' }
    observe: Roughly a tenth of the products, and the same values.
  - id: too-long
    title: A transform far too long
    params: { taps: 64, times: '16' }
    observe: The blocks are few, and yet a sample costs more than with a transform four times the taps.
claims:
  - id: same-values
    statement: No value differs from the one by the definition by more than a billionth.
    readout: Largest difference of a value
    expect: { below: 1.0e-9 }
  - id: products-by-the-formula
    statement: The products counted for a sample are those of the formula.
    readout: Products a sample in blocks (counted)
    expect: { against: By the formula, tolerance: 0.01 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-convolve, statement: 'samples holds 1 to 2048 numbers within ±1e6.' }
  - { id: taps-with-room-in-the-transform, statement: 'taps holds 1 to 512 numbers within ±1e6 and size is a power of two from 2 to 1024, at least twice as many.' }
  oracle: convolution-from-the-definition
  properties:
  - values-of-the-whole-convolution
  - blocks-with-their-tails
  trace:
    path: steps
    adapter: convolved-blocks
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over whole numbers, that every value of the convolution is the sum of the samples times the filter at the distance between the places, that the convolution of pieces put together is the sum of their convolutions, each moved to its place, so that for every filter and every way to cut a signal the added blocks are the convolution of the whole, that the cutting leaves nothing out and no block is longer than the transform has room for, and that every reference case has the values stated. Nothing proves that the FFT convolves a block, how many products are saved, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.OverlapAddConvolution
      title: Overlap-add convolution, the reference cases stated to Lean
      statement: 'Answers {size} {taps} {samples} {values}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'values[from + i] += y[i] / size;', replace: 'values[from + i] = y[i] / size;' }
    editViolates: values-of-the-whole-convolution
    editLabel: how a block joins what is there
    stepWord: Block
    lieViolates: [blocks-with-their-tails]
---

In 1965 the fast Fourier transform was published, and a year later Thomas Stockham showed what it does for filters. The theorem was old: to convolve two signals is to multiply their frequencies. With a fast transform the way there and back suddenly cost less than the direct way.

**One echo for every sample.** By the definition each sample sends out the whole filter, scaled by its size and starting at its place, and all these are added up. With a thousand taps that is a thousand products for a sample.

**Cut anywhere.** Since everything is only added up, it does not matter in which order. The samples of one block may be done together, then those of the next. Lean proves that for every cut, even into blocks of different lengths.

**The tail.** What a block of samples sends out is longer than the block by one less than the taps. The transform has to be long enough for that. If it is not, the tail comes round and falls on the block's own start. So a transform of `size` takes `size - taps + 1` samples, and the rest is filled with zeros.

**How long a transform.** A short one is mostly taken up by the tail. A very long one costs a little more for every sample, since its price grows by the logarithm. Between two and eight times the taps lies a flat valley, and the plate shows where.

**The wait.** A block has to be there before it can be transformed. For a recording that is no matter. For a guitar it is, and then the filter is cut up too, with short pieces at the front.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `samples` | json | [1.0, 2.0, 3.0, 4.0, … 7 items] | at most 2048 items |
| `size` | integer | 8 | 2 to 1024 |
| `taps` | json | [1.0, 0.0, 2.0] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 5 fields }, { 5 fields }] |
| `values` | [1.0, 2.0, 5.0, 8.0, … 9 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["added", "block", "from", "tail", "taken"])
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.overlap-add-convolution) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/overlap-add-convolution) |
| CLI | `echo '{"samples":[1.0,2.0,3.0,4.0,5.0,6.0,7.0],"size":8,"taps":[1.0,0.0,2.0]}' \| just capabilities invoke algoglyph.overlap-add-convolution -` |
| Rhai | `overlap_add_convolution(#{ … })` or `invoke("algoglyph.overlap-add-convolution", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.overlap-add-convolution/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_overlap-add-convolution` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
