---
id: matched-filter
title: Matched filter
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: turin-matched-1960
    ref: 'The filter whose answer is the known waveform turned round in time, and the ratio of signal to noise it reaches'
    purpose: history
  - id: haykin-communication-2001
    ref: 'The chapter on baseband pulse transmission, the section on the matched filter'
    purpose: algorithm-reference
tags:
  - matched-filter
  - snr
  - radar
complexity: O(n · m) for n samples and a pulse of m
interaction: Turn the noise up until no eye finds the pulses in the signal, and see the strength below still stand out. Then make the filter shorter or longer than the pulse and watch the measured ratio fall below the bound.
motivation: A key fob, a radar echo and a bit of RDS have one thing in common. The receiver knows the shape it waits for and does not know when it comes. This is the best use that can be made of that knowledge when the noise is even.
bounds:
  model: multiplications for the scores of n samples and a pulse of m
  best: (n - m + 1) · m
  worst: (n - m + 1) · m
relations:
  - type: related_to
    target: raised-cosine-pulse-shaping
    reason: Half of that pulse is made in the sender and half in the receiver, so that the receiver's half is matched to what was sent.
  - type: related_to
    target: rds-block-sync
    reason: The bits it puts into blocks come out of a filter matched to a biphase bit.
  - type: related_to
    target: on-off-keyed-bursts
    reason: Its bits are a carrier switched on and off, for which the matched filter is a plain sum over the length of a pulse.
  - type: related_to
    target: xcorr-alignment
    reason: The same sum of products, with a second recording in the place of a known pulse.
pedagogy:
  difficulty: introductory
  objectives:
    - Work out the score of a pulse at a place by hand and say what it is made of.
    - Explain why noise grows more slowly in the score than the pulse does.
    - Say why no other filter lifts the pulse further out of even noise.
  misconceptions:
    - The filter does not give the pulse back in its old shape; what comes out has another shape and one high point.
    - A pulse upside down is not missed; its score is as large and below zero.
    - Twice the loudness at half the length does not give the same score over noise; what counts is the energy.
  exercises:
  - id: pulse-turned-round
    prompt: Lay the pulse over the signal the wrong way round, last sample first, run it and read which properties the independent oracle names. A convolution does this unless the pulse is turned round first.
    input: { samples: [5, 1, 2, 4, 0], pulse: [1, 2, 3] }
    mutations:
    - { find: 'input.samples[at + i];', replace: 'input.samples[at + size - 1 - i];' }
    violates: [scores-by-quarter-squares, largest-score-first-place, least-is-left]
  - id: check-lies
    prompt: Say that no place was tried, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [5, 1, 2, 4, 0], pulse: [1, 2, 3] }
    mutations:
    - { find: 'steps: steps }', replace: 'steps: [] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [scores-by-quarter-squares]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The pulse is no longer than the signal and is not silent.
  invariants:
    - After every place the best one so far is the first with the largest score in size.
  limitations:
    - The shape must be known. A pulse stretched by a clock that runs off, or turned by a carrier not quite tuned, scores less.
    - It is the best only for noise that is alike at all frequencies. A steady tone beside the pulse needs a filter that knows of it.
    - It names the best place whether or not a pulse is there; a threshold must say if it is loud enough.
experiments:
  - id: too-short
    title: A filter of a quarter of the pulse
    params: { width: 0.25 }
    observe: The strength jumps about and the measured ratio is far below the bound, because most of the energy of the pulse is not used.
  - id: burst-too-long
    title: A burst and a filter twice as long
    params: { pulse: burst, width: 2 }
    observe: The ratio falls by three decibels. The second half of the filter hears only noise.
  - id: buried
    title: Noise three times as strong as the pulse
    params: { noise: 3, size: 64 }
    observe: Nothing is to be seen in the signal. Behind the filter the ratio is still above eight decibels, and the pulses are mostly found.
claims:
  - id: reaches-the-bound
    statement: The filter shaped like the pulse reaches the bound that no filter passes, measured over noise to half a decibel.
    readout: Pulse over noise behind the filter (measured)
    expect: { against: No filter gets more than, tolerance: 0.5 }
  - id: all-found
    statement: All three pulses are found in noise nearly as strong as the pulse itself.
    readout: Pulses found
    expect: { value: 3 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: pulse-inside-signal, statement: 'pulse holds 1 to 64 numbers and samples as many or more, up to 1024, all within ±1e6.' }
  - { id: pulse-with-energy, statement: 'One sample of the pulse is at least 0.001 in size.' }
  oracle: pulse-taken-off
  properties:
  - scores-by-quarter-squares
  - largest-score-first-place
  - least-is-left
  trace:
    path: steps
    adapter: pulse-along-signal
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the whole run over fractions, that after every place the loop holds the first of the places so far whose score is largest in size; that the pulse taken off the signal at the place found, at the strength given, leaves no more than at any other place and any other strength; that the squared answer of any filter to the pulse is at most the energy of the filter times the energy of the pulse, and reaches it only for the pulse itself, louder, softer or turned over; that the score of a pulse in noise is the sum of both scores; and that every reference case has the scores, the best places, the place, the strength and the rest stated. Nothing proves that the power of the noise goes with the energy of the filter, that a pulse is found in noise, anything about a pulse changed on its way or about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.MatchedFilter
      title: Matched filter, the reference cases stated to Lean
      statement: 'Answers {samples} {pulse} {energy} {scores} {bests} {at} {amplitude_of} {left_of}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'input.samples[at + i];', replace: 'input.samples[at + size - 1 - i];' }
    editViolates: scores-by-quarter-squares
    editLabel: the direction of the pulse
    stepWord: Place
    lieViolates: [scores-by-quarter-squares]
---

A receiver often knows exactly what it is waiting for. The shape of the pulse is agreed. What it does not know is when the pulse comes, how loud it is, and what the noise will do to it.

**Lay it over.** Take the pulse and hold it against the signal at one place. Multiply sample by sample and add up. Where the signal goes the way of the pulse every product is above zero and the sum grows. Where there is only noise the products are as often below zero as above, and they mostly cancel. Move on by one sample and do it again.

**Why it is the best.** Any filter is a row of weights. Noise comes out of it with a power that goes with the energy of the weights. The answer to the pulse, squared, is at most that energy times the energy of the pulse, and only weights in the shape of the pulse reach it. Lean proves both. So the ratio of pulse to noise behind the filter is the energy of the pulse over the power of the noise in one sample. The shape does not matter, and nothing does better. Better is not certain: in loud noise another place may win by chance.

**Two pulses.** A bit of RDS on 57 kHz is biphase: first up and then down for a one, the other way for a nought. The two are the same pulse with opposite signs, and the sign of the score is the bit. A key fob on 433 MHz switches its carrier on and off. Its pulse is flat, so the matched filter is a plain sum over the length of the pulse.

**The name.** The filter is matched to the signal. George Turin's introduction of 1960 tells how it came out of the work on radar during the war, where the echo has the shape of what was sent and only its delay is of interest.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `pulse` | json | [1.0, 1.0, 1.0, -1.0, -1.0, -1.0] | at most 64 items |
| `samples` | json | [0.4, -0.3, -1.2, -0.7, … 10 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `amplitude` | -1.05 |
| `at` | 2 |
| `energy` | 6.0 |
| `left` | 0.415 |
| `steps` | [{"at":0,"best":0,"score":0.19999999999999996}, {"at":1,"best":1,"score":-2.9000000000000004}, {"at":2,"best":2,"score":-6.3}, {"at":3,"best":2,"score":-3.6999999999999997}, {"at":4,"best":2,"score":0.10000000000000014}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `amplitude`, `at`, `energy`, `left`
- a table of `steps` (["at", "best", "score"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.matched-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/matched-filter) |
| CLI | `echo '{"pulse":[1.0,1.0,1.0,-1.0,-1.0,-1.0],"samples":[0.4,-0.3,-1.2,-0.7,-1.4,0.8,1.3,0.9,0.2,-0.5]}' \| just capabilities invoke algoglyph.matched-filter -` |
| Rhai | `matched_filter(#{ … })` or `invoke("algoglyph.matched-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.matched-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_matched-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
