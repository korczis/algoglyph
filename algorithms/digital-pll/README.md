---
id: digital-pll
title: Digital phase-locked loop
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: gardner-phaselock-2005
    ref: 'The second-order loop, its stability, its noise bandwidth and how it acquires a tone'
    purpose: algorithm-reference
tags:
  - pll
  - synchronisation
  - nco
complexity: O(1) a sample, one sine and cosine, one arctangent and a few multiplications, and two numbers kept between samples
interaction: Move the tone away from the oscillator and watch the loop slip turns before it catches it. Narrow the loop and it is calmer and slower; take the damping away and it swings.
motivation: A receiver of FM stereo needs the exact phase of a pilot tone that the station sends weakly; the loop finds it in noise and keeps it, and the carriers of the stereo difference and of the station's data are multiples of it.
bounds:
  model: arctangents and turns of a sample for one sample
  best: 'one turn and one arctangent'
  worst: 'one turn and one arctangent'
relations:
  - type: related_to
    target: direct-digital-synthesis
    reason: The oscillator inside the loop is such a synthesiser, its tuning word moved by the error.
  - type: related_to
    target: goertzel-algorithm
    reason: It answers how much of a known frequency there is; the loop finds the frequency and its phase.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a loop with one correction trails a tone of another frequency, and one with two does not.
    - Choose the loop's own frequency between a fast catch and a calm phase.
    - Read from the damping whether the loop overshoots.
  misconceptions:
    - A steady difference of frequency leaves no phase error in this loop; the second gain adds the error up until none is left.
    - A larger gain is not a better loop; it catches faster and passes more of the noise into the phase.
    - The error does not simply shrink from far away; it wraps round the circle, and the loop slips whole turns first.
  exercises:
  - id: one-gain-only
    prompt: Take the frequency correction out, as if turning the phase after the tone were enough, then run it and read which property the independent oracle names. The error settles at a constant and never reaches zero.
    input: { i: [1, 0, -1, 0, 1, 0, -1, 0], q: [0, 1, 0, -1, 0, 1, 0, -1], sample_rate: 8000, kp: 1, ki: 0.5, start: 0 }
    mutations:
    - { find: 'frequency += ki * error;', replace: 'frequency += 0.0 * error;' }
    violates: [phases-follow-the-gains]
  - id: check-lies
    prompt: The same loop of one gain with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { i: [1, 0, -1, 0, 1, 0, -1, 0], q: [0, 1, 0, -1, 0, 1, 0, -1], sample_rate: 8000, kp: 1, ki: 0.5, start: 0 }
    mutations:
    - { find: 'frequency += ki * error;', replace: 'frequency += 0.0 * error;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [phases-follow-the-gains]
algorithm:
  properties:
    deterministic: true
  preconditions:
    - The gains lie where the loop is stable, kp above 0 and below 2, ki above 0, and 2·kp + ki below 4.
    - One tone stands above the noise in the samples; of two, the loop takes the stronger or neither.
  invariants:
    - The frequency is the start plus ki times every error so far added up.
  limitations:
    - Nothing helps it acquire; a tone many times the loop's own frequency away may never be caught.
    - A tone whose frequency moves steadily leaves a constant error; a third correction would remove it.
    - The arctangent treats a weak sample like a strong one; in heavy noise a detector that weighs them does better.
experiments:
  - id: slipping-in
    title: A tone far away
    params: { offset: 300, snr: 60 }
    observe: The error runs round the circle before the loop pulls the frequency up and catches the tone.
  - id: out-of-reach
    title: Out of reach
    params: { offset: 400, natural: 10 }
    observe: The error turns too fast for a narrow loop; its corrections cancel and the frequency hardly rises.
  - id: swinging
    title: Little damping
    params: { damping: 0.2, snr: 60 }
    observe: The frequency overshoots the tone and swings about it several times.
  - id: wide-loop
    title: A wide loop in noise
    params: { natural: 200, snr: 10 }
    observe: It is there at once, and the phase then shakes with the noise.
claims:
  - id: no-frequency-error
    statement: The loop finds a tone 60 Hz away to within a tenth of a hertz, in noise 20 dB below it.
    readout: Frequency found
    expect: { value: 60, tolerance: 0.1 }
  - id: jitter-of-the-linear-loop
    statement: >-
      Once locked, the noise moves the phase as much as the squared and summed answer of the linear loop to
      one kick says; the measured jitter agrees within 0.1 degrees.
    readout: Phase jitter (measured)
    expect: { against: Phase jitter of the linear loop, tolerance: 0.1 }
  - id: a-near-tone-slips-nothing
    statement: A tone within reach of the loop is caught without losing a turn.
    readout: Whole turns slipped
    expect: { value: 0, tolerance: 0 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: tone-in-pairs, statement: 'i and q are equally long and hold 1 to 512 numbers within ±1e6.' }
  - { id: gains-that-hold, statement: 'kp is above 0 and below 2, ki is above 0, and 2·kp + ki is below 4.' }
  - { id: start-within-the-band, statement: 'sample_rate is a number from 1 to 1e9, and start lies within half of it either way.' }
  oracle: loop-on-angles
  properties:
  - errors-are-the-angle-left
  - phases-follow-the-gains
  - frequency-is-the-sum-of-errors
  - damping-and-settling
  trace:
    path: steps
    adapter: loop-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model in exact fractions, where a sample is known by the angle it stands at: that whatever the samples, the phase stays within half a turn, every error too, and the frequency is the start plus the second gain times the errors added up; that samples of no length leave the frequency alone; that the count of settled samples is the length of the last run of errors within a hundredth of a turn; that with every pair of gains the script accepts, the recursion without wraps brings the error of a steady tone to zero and the frequency to the tone's, from any beginning, the squared error falling at least by a fixed share a sample; that the loop with its wraps does the same from any beginning whose first two errors are small enough, with the bound stated; that the only state at rest is no error at the tone's own frequency; that both gains at 1 remove any error in two samples; and that each reference case has the last error stated, exactly, and the frequency held at that sample before its correction. Nothing proves that the loop catches a tone from farther away, that the script's sine, cosine and arctangent give the angle, or anything about noise or rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DigitalPll
      title: The digital phase-locked loop, the reference cases stated to Lean
      statement: 'Answers {p} {gi} {g} ({num}) ({start_num}) {den} {n} ({error}) ({frequency}) {scale}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'frequency += ki * error;', replace: 'frequency += 0.0 * error;' }
    editViolates: phases-follow-the-gains
    editLabel: the loop
    stepWord: Sample
    lieViolates: [phases-follow-the-gains]
---

An oscillator that finds a tone and stays with it. At every sample it measures the angle between the tone and itself, turns by a part of it, and lets a smaller part change its frequency. A receiver of FM stereo locks one to the 19 kHz pilot and makes from it the 38 kHz carrier of the difference signal and the 57 kHz carrier of the station's data.

**Two corrections.** With the first alone the loop would trail a tone of another frequency by a constant angle, because only an error can keep it turning faster. The second adds the errors up in the frequency. While anything is left the frequency still moves, so the only place to rest is no error at all and the tone's own frequency.

**The gains.** Near lock the error e obeys e″ = (2 − kp − ki)·e′ − (1 − kp)·e. The plate sets the gains from the loop's own frequency ω in radians a sample and the damping ζ, kp = 2ζω and ki = ω². While kp + ki is below 2·√ki, which is a damping below 1 − √ki/2, the error swings about zero as it dies away; with kp above 1 a part of it changes sign at every sample. The loop stays stable while kp is below 2 and 2·kp + ki below 4. With both gains at 1 it is there in two samples, and takes over all of the noise.

**Catching a tone.** The angle is known only round the circle. A tone far away turns past half a turn before the loop has gathered its frequency; the error jumps to the other side, and the loop has lost a whole turn. Each turn still pulls the frequency a little closer, until the last one is caught. A narrow loop far away may not manage it.

**Noise.** The loop is a low-pass filter of phase. The variance its oscillator takes over from the noise of the samples is the square of its answer to one kick, summed over time. The plate measures the jitter against the tone it made and holds it against that sum.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `i` | json | [0.0, -0.8, -0.96, -0.352, … 10 items] | at most 512 items |
| `ki` | number | 0.25 | 1e-6 to 3.999 |
| `kp` | number | 0.7 | 0.001 to 1.999 |
| `q` | json | [1.0, 0.6, -0.28, -0.936, … 10 items] | at most 512 items |
| `sample_rate` | number | 8000.0 | 1 to 1000000000 |
| `start` | number | 0.0 | -500000000 to 500000000 |

## Result of the reference request

| Field | Value |
|---|---|
| `damping` | 0.7 |
| `frequency` | 1183.2128406038846 |
| `settled` | 4 |
| `steps` | [{"error":0.25,"frequency":0.0,"n":0,"phase":0.0}, {"error":0.16008361765043322,"frequency":500.0,"n":1,"phase":0.2375}, {"error":0.09308779853295501,"frequency":820.1672353008664,"n":2,"phase":0.4520794367679115}, {"error":0.04971710316447277,"frequency":1006.3428323667765,"n":3,"phase":-0.35696625021317296}, … 10 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `damping`, `frequency`, `settled`
- a table of `steps` (["error", "frequency", "n", "phase"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.digital-pll) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/digital-pll) |
| CLI | `echo '{"i":[0.0,-0.8,-0.96,-0.352,0.5376,0.99712,0.658944,-0.2063872,-0.90660864,-0.881543168],"ki":0.25,"kp":0.7,"q":[1.0,0.6,-0.28,-0.936,-0.8432,-0.07584,0.752192,0.9784704,0.42197248,-0.472103424],"sample_rate":8000.0,"start":0.0}' \| just capabilities invoke algoglyph.digital-pll -` |
| Rhai | `digital_pll(#{ … })` or `invoke("algoglyph.digital-pll", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.digital-pll/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_digital-pll` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
