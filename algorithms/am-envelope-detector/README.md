---
id: am-envelope-detector
title: AM envelope detection
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: haykin-communication-2001
    ref: 'Amplitude modulation, its envelope detector, and the detector in noise'
    purpose: algorithm-reference
tags:
  - am
  - envelope
  - demodulation
complexity: O(1) a sample, four multiplications, a square root and at most one division, and one number kept between samples
interaction: Move the tuning error and the samples spin while the sound stays. Push the depth past 1 and the envelope folds at zero; weaken the carrier and the sound sinks into the noise faster than the law says.
motivation: Airband and broadcast AM are received this way, because the length of a sample needs neither the carrier's phase nor its exact frequency.
bounds:
  model: multiplications, square roots and divisions for one sample
  best: 'four multiplications, one square root and one division'
  worst: 'four multiplications, one square root and one division'
relations:
  - type: related_to
    target: hilbert-analytic
    reason: A real signal has no quadrature part of its own; the analytic signal supplies the one whose length is the envelope.
  - type: related_to
    target: fm-quadrature-demodulation
    reason: The same IQ samples read by their angle instead of their length.
pedagogy:
  difficulty: introductory
  objectives:
    - Read the message off the length of an IQ sample, whatever its angle.
    - Explain why dividing by the carrier makes a weak and a strong station equally loud.
    - Predict when the envelope stops being the message, from the depth of the modulation.
  misconceptions:
    - The receiver need not be tuned exactly; a tuning error turns the samples and leaves their lengths as they are.
    - The in-phase part alone is not the envelope; its size also swings with the angle, so a tuning error becomes a whistle.
    - Over-modulation is not loudness that can be turned down later; the envelope has folded at zero and the message cannot be read back from it.
  exercises:
  - id: in-phase-only
    prompt: Take the size of the in-phase part for the envelope, as if a rectifier on one wire were enough, then run it and read which property the independent oracle names. It would be right only for a sample with no quadrature part.
    input: { i: [4, 6, 8, 6, 4, 2, 0, 2, 4], q: [3, 8, 15, 8, 3, 0, 1, 0, 3], average: 4 }
    mutations:
    - { find: '(re * re + im * im).sqrt()', replace: 're.abs()' }
    violates: [envelopes-are-lengths]
  - id: check-lies
    prompt: The same one-wire detector with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { i: [4, 6, 8, 6, 4, 2, 0, 2, 4], q: [3, 8, 15, 8, 3, 0, 1, 0, 3], average: 4 }
    mutations:
    - { find: '(re * re + im * im).sqrt()', replace: 're.abs()' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [envelopes-are-lengths]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The station has been filtered out of the band; whatever else is in the channel is in the envelope too.
    - The modulation is no deeper than the carrier, or the envelope is not the message.
  invariants:
    - The envelopes less their carriers add up to average − 1 times the way the carrier has come.
  limitations:
    - No filter follows the detector here; a receiver cuts the audio to the bandwidth of speech.
    - The average also takes out the lowest tones of the message, below about sample_rate/(2π·average) hertz.
    - In noise as strong as the carrier the message is lost altogether; a detector locked to the carrier's phase loses it later.
experiments:
  - id: beside-the-dial
    title: Tuned beside the carrier
    params: { offset: 200, cnr: 60 }
    observe: The path spins through the whole plane, and the envelope and the audio are what they were.
  - id: over-modulated
    title: Over-modulated
    params: { depth: 1.5, cnr: 60 }
    observe: The envelope bounces off zero where the message goes below it, and harmonics appear that nobody sent.
  - id: weak-station
    title: A weak station
    params: { cnr: 3 }
    observe: The measured curve leaves the straight law and falls below it, which is the threshold of the detector.
  - id: fast-average
    title: An average that is too short
    params: { average: 10, cnr: 60 }
    observe: The carrier follows the message itself, so little of the message is left as audio.
claims:
  - id: tuning-error-is-silent
    statement: A tuning error changes no envelope by more than rounding does, below 1e-12 of the carrier.
    readout: What the tuning error changes
    expect: { below: 1.0e-12 }
    setup:
      params: { offset: 200 }
  - id: no-distortion-within-the-carrier
    statement: Up to a depth of 100 % the envelope is the message, and nothing else is in it.
    readout: Distortion without noise (measured)
    expect: { value: 0, tolerance: 0.001 }
    setup:
      params: { depth: 1 }
  - id: folding-has-a-closed-form
    statement: >-
      At a depth of 150 % the folded envelope carries harmonics whose size against the tone follows from the
      integral of |1 + 1.5·cos θ|; the measured distortion agrees within 0.05 percentage points.
    readout: Distortion without noise (measured)
    expect: { against: Distortion of a folded envelope, tolerance: 0.05 }
    setup:
      params: { depth: 1.5 }
  - id: strong-carrier-law
    statement: >-
      Over a strong carrier only the noise along the sample counts, so the message stands 20·log₁₀ of the depth
      above the carrier's own ratio; at 30 dB the measurement agrees within half a decibel.
    readout: Message above the rest (measured)
    expect: { against: Message if only noise spoiled it, tolerance: 0.5 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: iq-in-pairs, statement: 'i and q are equally long and hold 1 to 512 numbers within ±1e6.' }
  - { id: average-in-samples, statement: 'average is a whole number from 1 to 4096.' }
  oracle: lengths-and-weights
  properties:
  - envelopes-are-lengths
  - carriers-are-the-running-average
  - audio-is-in-carriers
  - depth-from-peak-and-valley
  trace:
    path: steps
    adapter: envelope-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model in exact fractions of the loop over the envelopes, a carrier of zero set to the envelope first as in the script: that the envelopes less their carriers add up to the average less one times the way the carrier has come from the first envelope that is not zero; that the carrier never leaves the range of the envelopes; that the audio lies between minus one and the average less one; that every carrier of the loop is one weighted sum of the envelopes so far and every sound what its envelope has above that carrier, in carriers, or nothing without one; that a stronger station has carriers stronger by as much and the same audio at every sample, silence included; and that two carriers above zero under the same envelopes draw together by a fixed factor a sample. It proves that turning a sample leaves the square of its envelope as it was, that the envelope of a modulated carrier is the message on its carrier while that is not negative and its mirror image when it is, that with the true carrier the audio is then the message and with another one off by a stated amount, and that a message reaching both its ends has the depth it was sent with, up to a depth of one. Whole samples have at most one list of whole envelopes, and each reference case has the envelopes and the exact last carrier stated. The square root is not computed: an envelope is any number, not negative, with the right square. Nothing proves anything about rounding, how far the carrier swings with the message, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.AmEnvelopeDetector
      title: AM envelope detection, the reference cases stated to Lean
      statement: 'Answers {i} {q} {average} {envelope} {carrier_num} {carrier_den}'
      proof: 'answers_of (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: '(re * re + im * im).sqrt()', replace: 're.abs()' }
    editViolates: envelopes-are-lengths
    editLabel: the envelopes
    stepWord: Sample
    lieViolates: [envelopes-are-lengths]
---

The sound of an amplitude-modulated station, read off the length of its IQ samples. The length is the envelope, its running average is the carrier, and what is left above the carrier, divided by it, is the message. An airband receiver does exactly this once it has filtered its channel out of the band.

**The length.** A station sends (1 + m·x(t)) times its carrier, where x is the message and m the depth. Mixed down, a sample is that factor on a pointer of some angle, and √(I² + Q²) is the factor alone. A receiver tuned a few hertz beside the carrier sees the pointer turn; the length does not notice. That is the whole advantage over a detector that must first lock to the carrier's phase.

**The carrier.** The envelope swings about the carrier, so its average is the carrier. The average here follows the envelope by one part in N of the difference at every sample. What it takes out adds up exactly: the envelopes less their carriers sum to N − 1 times the way the carrier has come, so a carrier that has settled lets no constant through. Dividing by it makes a near and a distant station equally loud, with no other volume control.

**Over-modulation.** A length cannot be negative. When m exceeds 1 the factor goes below zero, the envelope folds back up, and the harmonics of |1 + m·cos θ| appear. The plate measures them and holds them against the integral.

**Noise.** Over a strong carrier only the part of the noise along the pointer changes the length, so the message stands 20·log₁₀ m decibels above the carrier-to-noise ratio. When noise is about as strong as the carrier, the pointer's direction is the noise's own, and the measured curve falls away from the straight line: the threshold of the envelope detector.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `average` | integer | 4 | 1 to 4096 |
| `i` | json | [4.0, 6.0, 8.0, 6.0, … 9 items] | at most 512 items |
| `q` | json | [3.0, 8.0, 15.0, 8.0, … 9 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `carrier` | 4.5560150146484375 |
| `depth` | 0.8888888888888888 |
| `peak` | 17.0 |
| `steps` | [{"audio":0.0,"carrier":5.0,"envelope":5.0,"n":0}, {"audio":0.6,"carrier":6.25,"envelope":10.0,"n":1}, {"audio":0.9020979020979021,"carrier":8.9375,"envelope":17.0,"n":2}, {"audio":0.0865874363327674,"carrier":9.203125,"envelope":10.0,"n":3}, … 9 items] |
| `valley` | 1.0 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `carrier`, `depth`, `peak`, `valley`
- a table of `steps` (["audio", "carrier", "envelope", "n"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.am-envelope-detector) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/am-envelope-detector) |
| CLI | `echo '{"average":4,"i":[4.0,6.0,8.0,6.0,4.0,2.0,0.0,2.0,4.0],"q":[3.0,8.0,15.0,8.0,3.0,0.0,1.0,0.0,3.0]}' \| just capabilities invoke algoglyph.am-envelope-detector -` |
| Rhai | `am_envelope_detector(#{ … })` or `invoke("algoglyph.am-envelope-detector", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.am-envelope-detector/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_am-envelope-detector` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
