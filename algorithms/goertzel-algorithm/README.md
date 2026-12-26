---
id: goertzel-algorithm
title: Goertzel algorithm
taxonomy: signals/transforms
status: live
engine: signal
schema: algoglyph.entry/v2
labs:
  - signal-transforms
sources:
  - id: goertzel-1958
    ref: 'The recursion for a finite cosine and sine sum; the power read from its last two values follows from it'
    purpose: algorithm-reference
tags:
  - dft
  - tone
  - recursion
complexity: O(N) for one frequency, one multiplication a sample
interaction: Move the asked frequency off the tone and see the answer fall along the chart's curve, to nothing one bin away. Lower the tone into the noise, or lengthen the block to pull it out. Attach your own samples to ask about their strongest bin.
motivation: A receiver that must know whether one tone is present, such as a telephone key or the tone that opens a radio's squelch, needs one number from each block, not a whole spectrum.
bounds:
  model: real multiplications for one frequency
  best: 'N + 4, one a sample and four for the power'
  worst: 'N + 4, one a sample and four for the power'
relations:
  - type: related_to
    target: fft-butterfly
    reason: The fast transform answers every bin of the block at once; the recursion answers one, and needs no bin.
  - type: related_to
    target: window-leakage
    reason: The recursion hears a tone off its frequency exactly as one bin of an unwindowed transform does.
pedagogy:
  difficulty: intermediate
  prerequisites:
  - fft-butterfly
  objectives:
    - Read the squared magnitude of a transform at one frequency off a recursion of two values.
    - Predict what the recursion answers when the asked frequency lies off the tone, on a bin and between two.
    - Decide from the number of frequencies wanted whether the recursion or a fast transform costs less.
  misconceptions:
    - The asked frequency need not be a bin of the block; the recursion answers any frequency below half the sample rate.
    - The value the recursion carries is not the power at that moment; it swings and grows with the block, and only the last two values together give the power.
    - A longer block does not only hear better, it hears narrower; a tone slightly off the asked frequency is lost in it.
  exercises:
  - id: forgotten-cross-term
    prompt: Leave the product of the last two values out of the power, then run it and read which properties the independent oracle names. The recursion itself is still right.
    input: { samples: [3, 1, -4, 1, 5, -9, 2, 6], sample_rate: 8000, frequency: 1234.5 }
    mutations:
    - { find: '+ s2 * s2 - c * s1 * s2, 0.0)', replace: '+ s2 * s2, 0.0)' }
    violates: [power-is-the-transform, steps-are-the-recursion]
  - id: check-lies
    prompt: The same power without its product, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [3, 1, -4, 1, 5, -9, 2, 6], sample_rate: 8000, frequency: 1234.5 }
    mutations:
    - { find: '+ s2 * s2 - c * s1 * s2, 0.0)', replace: '+ s2 * s2, 0.0)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [power-is-the-transform, steps-are-the-recursion]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The samples are real and evenly spaced, and the asked frequency lies above 0 and below half the sample rate.
  invariants:
    - After every sample, s[n] − e^(−jω)·s[n−1] is the sum of the samples so far, each turned by e^(jω) once for every sample after it.
  limitations:
    - Rounding grows as the asked frequency nears 0 or half the sample rate, where the two values nearly cancel.
    - The block is not windowed, so a strong tone elsewhere leaks into the answer.
    - The phase is not read, only the power.
experiments:
  - id: on-the-tone
    title: On the tone
    params: { off: 0 }
    observe: The amplitude settles near 1 and the share near the tone's part of the energy; the recursion's value grows steadily.
  - id: one-bin-off
    title: One bin off
    params: { off: 1, snr: 40 }
    observe: The recursion's value swells and shrinks again, and the answer at the end is almost nothing.
  - id: between-bins
    title: Between two bins
    params: { off: 0.5, snr: 40 }
    observe: The answer is about two thirds of the tone, though no bin of the block lies there.
  - id: under-the-noise
    title: A tone under the noise
    params: { snr: -20, n: '512' }
    observe: The tone cannot be seen in the samples; the answer at its frequency is unsure too.
claims:
  - id: recursion-is-the-transform
    statement: >-
      The power the recursion ends with equals the transform summed by its definition within 1e−12 of the
      most it could be, N·Σx².
    readout: 'Gap of the two, as a part of N·Σx²'
    expect: { below: 0.000000000001 }
  - id: amplitude-of-the-tone
    statement: >-
      Asked at the frequency of a tone of amplitude 1 that is 40 dB above the noise, a block of 512 samples
      answers 1 within 0.005; the noise's own part of that reading has a standard deviation of about 0.0004.
    readout: Amplitude at the asked frequency
    expect: { value: 1, tolerance: 0.005 }
    setup:
      params: { snr: 40, n: '512' }
  - id: nothing-one-bin-away
    statement: Asked one bin away from the same tone, the block answers less than 0.005.
    readout: Amplitude at the asked frequency
    expect: { below: 0.005 }
    setup:
      params: { snr: 40, n: '512', off: 1 }
  - id: between-two-bins
    statement: >-
      Asked half a bin away it answers what the Dirichlet kernel gives, 0.6366, within 0.01; the tone's
      negative frequency adds up to about 1/(2π·50) at the lowest tone the plate draws.
    readout: Amplitude at the asked frequency
    expect: { against: Amplitude a tone alone would give, tolerance: 0.01 }
    setup:
      params: { snr: 40, n: '512', off: 0.5 }
  - id: one-multiplication-a-sample
    statement: A block of 256 samples costs 260 multiplications, one a sample and four for the power.
    readout: Real multiplies
    expect: { value: 260, tolerance: 0 }
data:
  - id: samples
    title: Your samples
    kind: series
    accepts: [csv, json]
    columns:
      - { key: x, unit: '1', min: -1.0e9, max: 1.0e9 }
    rows: { min: 8, max: 512 }
    bytes: 65536
    replaces: signal
    ignores: [snr]
    url_bytes: 1800
    note: Your samples are read at N a second, the block length N, so one bin is one hertz; the first N of them are used, followed by zeros when there are fewer. The strongest bin of the block, the constant part aside, stands for the tone, and the asked frequency is counted from it.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: block-of-samples, statement: 'samples is a list of 2 to 512 numbers within ±1e6, the package''s declared bounds.' }
  - { id: frequency-below-nyquist, statement: 'sample_rate is a number from 1 to 1e9 and frequency a number from 1e-6 to below half the sample rate.' }
  oracle: direct-transform
  properties:
  - power-is-the-transform
  - coefficient-is-twice-the-cosine
  - readings-follow-from-power
  - steps-are-the-recursion
  trace:
    path: steps
    adapter: recursion-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over every commutative ring, that the power read from the recursion's last two values is the transform of the samples at that one frequency times the transform at the opposite one, which for real samples is its squared magnitude, for every list of samples and whether or not the frequency is a bin; and that each reference case has the power stated. Nothing proves that twice the cosine is the sum of the two turns, which is known analysis, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Goertzel
      title: The Goertzel algorithm, the reference cases stated to Lean
      statement: 'Answers {samples} ({coefficient}) {power}'
      proof: 'answers_of_run (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: '+ s2 * s2 - c * s1 * s2, 0.0)', replace: '+ s2 * s2, 0.0)' }
    editViolates: power-is-the-transform
    editLabel: the power
    stepWord: Sample
    lieViolates: [power-is-the-transform]
---

How much of one frequency a block of samples holds, without a whole Fourier transform: a recursion of two values runs over the samples at one multiplication each, and its last two values give the squared magnitude of the transform at that frequency.

**The recursion.** With ω the asked frequency in radians a sample and c = 2·cos ω, each sample x[n] gives s[n] = x[n] + c·s[n−1] − s[n−2]. It is a resonator tuned to ω: a tone at that frequency makes s grow from sample to sample, any other makes it beat. The upper panels show the samples and the value the recursion carries, as far as it has read.

**The answer.** After the last sample, |X(ω)|² = s₁² + s₂² − c·s₁·s₂. The plate holds it against the same transform summed by its definition, a sine and a cosine for every sample, at every step of the run; the two agree to rounding. Twice the square root over N is the height of the tone, and the share is the part of the block's energy at that frequency, which is the number a detector compares with a threshold because it does not depend on how loud the signal is.

**Off the tone.** The frequency need not be a bin of the block. The chart asks at many frequencies around the tone and lays the answers on the Dirichlet kernel, the law of an unwindowed block: 1 on the tone, 0.64 half a bin away, nothing one bin away. A longer block narrows this curve, so it hears a weaker tone but forgives less error in its frequency.

**When to use it.** One frequency costs N + 4 multiplications, so a few frequencies cost less than a fast transform of the block, which answers all of them; the readouts count both for the block shown. Goertzel published the recursion in 1958 for finite trigonometric sums.

**Your samples.** A series of your own is read at N samples a second, so one bin is one hertz, and the asked frequency is counted from its strongest bin. It stays in the browser.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `frequency` | number | 1000.0 | 1e-6 to 500000000 |
| `sample_rate` | number | 8000.0 | 1 to 1000000000 |
| `samples` | json | [0.0, 7.0, 10.0, 7.0, … 16 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `amplitude` | 9.949747468305834 |
| `coefficient` | 1.414213562373095 |
| `power` | 6335.838379715733 |
| `share` | 0.999974491748064 |
| `steps` | [{"n":0,"s":0.0,"x":0.0}, {"n":1,"s":7.0,"x":7.0}, {"n":2,"s":19.899494936611664,"x":10.0}, {"n":3,"s":28.142135623730944,"x":7.0}, … 16 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `amplitude`, `coefficient`, `power`, `share`
- a table of `steps` (["n", "s", "x"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.goertzel-algorithm) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/goertzel-algorithm) |
| CLI | `echo '{"frequency":1000.0,"sample_rate":8000.0,"samples":[0.0,7.0,10.0,7.0,0.0,-7.0,-10.0,-7.0,0.0,7.0,10.0,7.0,0.0,-7.0,-10.0,-7.0]}' \| just capabilities invoke algoglyph.goertzel-algorithm -` |
| Rhai | `goertzel_algorithm(#{ … })` or `invoke("algoglyph.goertzel-algorithm", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.goertzel-algorithm/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_goertzel-algorithm` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
