---
id: de-emphasis
title: De-emphasis
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: haykin-communication-2001
    ref: 'Noise in FM receivers, and pre-emphasis and de-emphasis against it'
    purpose: algorithm-reference
tags:
  - fm
  - noise
  - one-pole
complexity: O(1) a sample, two multiplications and one addition, and one number kept between samples
interaction: Compare the noisy music with what the pair of filters makes of it. A longer time constant cuts more of the noise; a lower sample rate moves the filter away from the network it stands for.
motivation: The noise of an FM link grows with the frequency while music has little treble; a station raises the treble before it sends, and every FM receiver must bring it down again.
bounds:
  model: multiplications for one sample
  best: '2'
  worst: '2'
relations:
  - type: requires
    target: fm-quadrature-demodulation
    reason: It follows the discriminator, whose differences are what makes the noise grow with the frequency.
  - type: related_to
    target: biquad-filters
    reason: The next larger filter, with two samples and two outputs remembered.
pedagogy:
  difficulty: introductory
  objectives:
    - Derive the receiver's recursion from the station's equation.
    - Explain why the noise falls and the music does not change.
    - Turn the time constant into a corner frequency and into a share kept a sample.
  misconceptions:
    - De-emphasis does not dull the music; it takes back what the station added.
    - The constant is not a matter of taste; it is 50 µs in Europe and 75 µs in America, and the wrong one changes the treble.
    - It wins nothing against noise that was in the studio already; that went through both filters.
  exercises:
  - id: remembers-the-sample
    prompt: Keep the last sample in place of the last output, an easy slip in a filter with one memory, then run it and read which property the independent oracle names. A constant hides it.
    input: { samples: [1, 1, 1, 1, 0, 0, 0, 0], sample_rate: 60000, tau: 50, boost: false }
    mutations:
    - { find: '(x + d * before)', replace: '(x + d * last)' }
    violates: [the-two-sides-undo-each-other]
  - id: check-lies
    prompt: The same slip with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 1, 1, 1, 0, 0, 0, 0], sample_rate: 60000, tau: 50, boost: false }
    mutations:
    - { find: '(x + d * before)', replace: '(x + d * last)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [the-two-sides-undo-each-other]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The station used the same time constant.
  invariants:
    - The station's equation applied to the values gives the samples back.
  limitations:
    - The difference stands for the slope well only far below the sample rate; at 48 kHz the treble comes out up to half a decibel too low.
    - The station must send less loudly, since the raised treble widens its channel.
    - It cuts the noise above the corner only; a rumble passes.
experiments:
  - id: american
    title: The American constant
    params: { tau: 75 }
    observe: The corner falls to 2.1 kHz and the noise by 13 dB, 3 dB more than with 50 µs.
  - id: low-rate
    title: At 48 kHz
    params: { rate: 48 }
    observe: The filter bends away from the analogue network in the last octave; receivers run it before they bring the rate down.
  - id: clean
    title: Without noise
    params: { noise: 0 }
    observe: The two curves lie on each other; the pair of filters changes nothing.
claims:
  - id: noise-as-computed
    statement: The noise up to 15 kHz falls by as much as the filter's response over a noise that grows with the frequency says, within 0.4 dB.
    readout: Noise brought down (measured)
    expect: { against: By the filter’s response, tolerance: 0.4 }
  - id: textbook-value
    statement: For the analogue network and 50 µs the closed form gives 10.17 dB.
    readout: By the analogue network
    expect: { value: 10.17, tolerance: 0.01 }
  - id: textbook-value-american
    statement: And for 75 µs it gives 13.20 dB.
    readout: By the analogue network
    expect: { value: 13.2, tolerance: 0.01 }
    setup:
      params: { tau: 75 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-emphasise, statement: 'samples holds 1 to 1024 numbers within ±1e6, and boost is true or false.' }
  - { id: rate-and-time-constant, statement: 'sample_rate is a number from 1000 to 1e7 and tau one from 1 to 1000.' }
  oracle: weights-that-shrink
  properties:
  - one-value-a-sample
  - the-two-sides-undo-each-other
  - share-and-corner
  trace:
    path: steps
    adapter: emphasis-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any commutative ring in which the two divisors have inverses, that the station's filter and the receiver's undo each other at every sample, that noise added in between comes out filtered beside the unchanged signal, how much of a constant is still missing after any number of samples, and that each reference case has the values stated. Nothing proves how far the difference is from the analogue network, how much noise is won, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DeEmphasis
      title: De-emphasis, the reference cases stated to Lean
      statement: 'Answers {up} {p} {q} {samples} {values}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '(x + d * before)', replace: '(x + d * last)' }
    editViolates: the-two-sides-undo-each-other
    editLabel: the filter
    stepWord: Sample
    lieViolates: [the-two-sides-undo-each-other]
---

The last filter of an FM receiver and the other half of one in the station. The station raises the treble by a known amount before it sends; the receiver brings it down by the same amount. The music is back as it was, and the hiss that the link added is weaker.

**Why FM hisses.** A discriminator reads the change of a phase from one sample to the next. Noise on the phase is alike at all frequencies, but its change is larger the faster it is, so the noise in the audio grows with the frequency, its power with the square. Most of it lies in the top octave, where music has the least.

**The two filters.** The station sends x = y + τ·y′, the audio and τ of its slope. Below the corner 1/(2π·τ) the slope hardly counts, above it the treble rises by 6 dB an octave. The receiver has x and wants y, and solves the same equation: with d = τ times the sample rate, y = (x + d·y before) / (1 + d). It is a filter with one memory, and the exact inverse of the other.

**What is won.** The noise passes the second filter only. With r = 15 kHz over the corner, the analogue network cuts it to 3·(r − arctan r) / r³ of its power: 10 dB for 50 µs, 13 dB for 75 µs. The plate measures the noise line by line and adds it up.

**The sample rate.** A difference is a slope only while the signal changes little from one sample to the next. Over most of the band this filter falls a little lower than the network, and near half the sample rate it does not fall as far: at 48 kHz and 50 µs it stands 2.35 dB above the network there. A receiver therefore runs it at the rate of the discriminator, a few hundred kilohertz, and brings the rate down afterwards.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `boost` | boolean | false |  |
| `sample_rate` | number | 60000.0 | 1000.0 to 10000000.0 |
| `samples` | json | [1.0, 1.0, 1.0, 1.0, … 8 items] | at most 1024 items |
| `tau` | number | 50.0 | 1.0 to 1000.0 |

## Result of the reference request

| Field | Value |
|---|---|
| `corner` | 3183.0988618379065 |
| `keep` | 0.75 |
| `steps` | [{"change":0.25,"n":0,"value":0.25}, {"change":0.1875,"n":1,"value":0.4375}, {"change":0.140625,"n":2,"value":0.578125}, {"change":0.10546875,"n":3,"value":0.68359375}, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `corner`, `keep`
- a table of `steps` (["change", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.de-emphasis) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/de-emphasis) |
| CLI | `echo '{"boost":false,"sample_rate":60000.0,"samples":[1.0,1.0,1.0,1.0,0.0,0.0,0.0,0.0],"tau":50.0}' \| just capabilities invoke algoglyph.de-emphasis -` |
| Rhai | `de_emphasis(#{ … })` or `invoke("algoglyph.de-emphasis", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.de-emphasis/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_de-emphasis` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
