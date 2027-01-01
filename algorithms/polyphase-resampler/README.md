---
id: polyphase-resampler
title: Polyphase rational resampling
taxonomy: signals/sampling
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: crochiere-rabiner-1983
    ref: 'Changing a sampling rate by a rational factor, and the polyphase structures for it'
    purpose: algorithm-reference
tags:
  - resampling
  - polyphase
  - multirate
complexity: O(K/L) multiplications an output for a filter of K coefficients and a rate going up by L, whatever it goes down by
interaction: Change the ratio and watch which coefficients each output takes. Shorten the filter and the copies of the tone come through; ask for a deeper stopband and they sink again.
motivation: A radio's samples come at the rate its converter likes and a sound card wants its own; almost every receiver ends in a filter like this one.
bounds:
  model: multiplications for one output, with K coefficients and L phases
  best: 'K/L rounded down'
  worst: 'K/L rounded up'
relations:
  - type: requires
    target: window-method-fir
    reason: The filter is designed there; the structure here only spares its useless products.
  - type: related_to
    target: fft-butterfly
    reason: The false tones are read off a spectrum in which each of them falls on a line.
pedagogy:
  difficulty: intermediate
  objectives:
    - Find the newest sample and the phase of any output from its number and the ratio alone.
    - Explain where the copies of a tone come from and why the filter must cut at half of the slower rate.
    - Count the multiplications an output costs, with the zeros and without.
  misconceptions:
    - The polyphase form is no approximation; it leaves out only products with a zero.
    - A larger L does not cost more an output; each phase is as short as the filter is long in samples of the slower rate.
    - Leaving samples out without a filter does not merely lose detail; tones above half of the new rate come back as false ones.
  exercises:
  - id: always-the-first-phase
    prompt: Start every output at the first coefficient, as if all phases were alike, then run it and read which property the independent oracle names. A signal that hardly changes hides the mistake.
    input: { samples: [0, 3, 6, 3, 0, -3, -6, -3], up: 3, down: 2, filter: [1, 2, 3, 2, 1] }
    mutations:
    - { find: 'let j = phase;', replace: 'let j = 0;' }
    violates: [values-are-the-whole-convolution]
  - id: check-lies
    prompt: The same mistake with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0, 3, 6, 3, 0, -3, -6, -3], up: 3, down: 2, filter: [1, 2, 3, 2, 1] }
    mutations:
    - { find: 'let j = phase;', replace: 'let j = 0;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [values-are-the-whole-convolution]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The filter is given at the fast rate, cuts below half of the slower rate, and its coefficients add up to L.
  invariants:
    - Output m lies at the place m·M of the fast rate, which is its newest sample times L plus its phase.
  limitations:
    - The ratio is a fraction of whole numbers; two clocks that drift apart need a phase that moves between the coefficients.
    - The first outputs reach back before the signal began and see silence there.
    - A large ratio in one step needs a long filter; a receiver goes down in several stages.
experiments:
  - id: airband-rate
    title: From 80 to 48 kHz
    params: { up: 3, down: 5 }
    observe: Up three and down five; the phases come in the order 0, 2, 1 and each output takes a third of the filter.
  - id: short-filter
    title: A filter too short
    params: { up: 2, down: 1, reach: 2 }
    observe: The tone's copy on the other side of the old rate's half comes through, and stands in the spectrum.
  - id: near-the-edge
    title: A tone at the edge
    params: { up: 8, down: 7, tone: 0.95 }
    observe: The filter cannot tell the tone from its copy so close by; it weakens both alike.
  - id: only-down
    title: Down only
    params: { up: 1, down: 4 }
    observe: With one phase it is a plain filter of which three outputs in four are never computed.
claims:
  - id: false-tone-is-the-filter
    statement: >-
      The strongest false tone in the output is a copy of the tone weakened exactly as the filter's
      response says at the frequency the copy came from, within 0.02 dB.
    readout: Strongest false tone (measured)
    expect: { against: What the filter passes of it, tolerance: 0.02 }
  - id: also-with-a-short-filter
    statement: The same holds for a filter so short that the copy stands only 26 dB below the tone.
    readout: Strongest false tone (measured)
    expect: { value: -25.55, tolerance: 0.02 }
    setup:
      params: { up: 2, down: 1, reach: 2 }
  - id: a-third-of-the-filter
    statement: With 41 coefficients in three phases an output costs 41/3 = 13.67 multiplications on average.
    readout: Multiplications an output
    expect: { value: 13.67, tolerance: 0.01 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: signal-and-filter, statement: 'samples holds 1 to 512 numbers and filter 1 to 1024 numbers, all within ±1e6.' }
  - { id: whole-ratio, statement: 'up and down are whole numbers from 1 to 64, and at most 4096 values come out.' }
  oracle: zeros-written
  properties:
  - places-in-the-fast-rate
  - values-are-the-whole-convolution
  - gains-of-the-phases
  - only-real-samples-multiplied
  trace:
    path: steps
    adapter: resampled-outputs
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any commutative ring, that at every place of the fast rate the sum over one phase of the filter equals the whole convolution with the zero-stuffed signal, so every output is that convolution at its place, that a constant passes unchanged wherever a phase adds up to one, and that each reference case has the values stated of the zero-stuffed convolution. Nothing proves what a filter removes, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.PolyphaseResampler
      title: Polyphase rational resampling, the reference cases stated to Lean
      statement: 'Answers {up} {down} {filter} {samples} {values}'
      proof: 'answers_of (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'let j = phase;', replace: 'let j = 0;' }
    editViolates: values-are-the-whole-convolution
    editLabel: the phases
    stepWord: Output
    lieViolates: [values-are-the-whole-convolution]
---

A signal moved from one sample rate to another in the ratio L/M. In principle L − 1 zeros go after every sample, a low-pass filter smooths the result, and every M-th value is kept. The polyphase form computes just the values that are kept, and in them just the products that do not meet a zero. The answer is the same to the last product.

**The phases.** Output m lies at the place m·M of the fast rate. That place is some sample's, or lies between two; dividing it by L gives the newest sample and leaves the phase p. Only the coefficients p, p + L, p + 2L and so on meet samples, the rest meet zeros. The filter thus falls into L short ones, and each output uses one of them. The second panel shows which.

**The copies.** Writing zeros copies the spectrum to both sides of every multiple of the old rate. A tone at f comes back at f_s − f, f_s + f and further up, and keeping every M-th value folds those onto the new band. Only the filter stands in the way, so each false tone is exactly as strong as the filter's response at the frequency its copy came from. Where M is a multiple of L every copy folds onto the tone itself, and no false tone stands apart. The plate measures the lines and compares.

**The filter.** It has to pass the band and stop everything above half of the slower rate. Here it is a sinc under a Kaiser window. Its length is counted in samples of the slower rate: more of them make its edge steeper, and a deeper stopband makes the edge wider again.

**The cost.** With the zeros written an output would take K products for each of the M places it moves on. The phases need K/L, however large M is.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `down` | integer | 2 | 1 to 64 |
| `filter` | json | [1.0, 2.0, 3.0, 2.0, 1.0] | at most 1024 items |
| `samples` | json | [0.0, 3.0, 6.0, 3.0, … 8 items] | at most 512 items |
| `up` | integer | 3 | 1 to 64 |

## Result of the reference request

| Field | Value |
|---|---|
| `gains` | [3.0, 3.0, 3.0] |
| `multiplications` | 19 |
| `steps` | [{"m":0,"newest":0,"phase":0,"value":0.0}, {"m":1,"newest":0,"phase":2,"value":0.0}, {"m":2,"newest":1,"phase":1,"value":6.0}, {"m":3,"newest":2,"phase":0,"value":12.0}, … 12 items] |
| `stuffed` | 120 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `multiplications`, `stuffed`
- a chart of `gains`
- a table of `steps` (["m", "newest", "phase", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.polyphase-resampler) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/polyphase-resampler) |
| CLI | `echo '{"down":2,"filter":[1.0,2.0,3.0,2.0,1.0],"samples":[0.0,3.0,6.0,3.0,0.0,-3.0,-6.0,-3.0],"up":3}' \| just capabilities invoke algoglyph.polyphase-resampler -` |
| Rhai | `polyphase_resampler(#{ … })` or `invoke("algoglyph.polyphase-resampler", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.polyphase-resampler/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_polyphase-resampler` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
