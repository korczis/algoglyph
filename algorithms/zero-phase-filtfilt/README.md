---
id: zero-phase-filtfilt
title: Forward-backward zero-phase filtering
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: gustafsson-initial-states-1996
    ref: 'Filtering forwards and backwards, and how to choose what the filter holds at both ends; the settled start used here is a simpler choice than the one the paper derives'
    purpose: further-reading
tags:
  - filtfilt
  - zero-phase
  - offline
complexity: O(n · s) for n samples and s sections
interaction: Watch the first pass push the bump to the right and the second one bring it back. Then switch the settled ends off and look at both ends of the recording.
motivation: A filter that smooths a heartbeat also moves it, and a doctor measures when things happen. Once the whole recording is there, the delay can be undone by the same filter, run the other way.
bounds:
  model: multiplications for n samples and s sections, the start and the end aside
  best: 10 · n · s
  worst: 10 · n · s
relations:
  - type: related_to
    target: butterworth-filter
    reason: The filter used on the plate, once in each direction.
  - type: related_to
    target: biquad-filters
    reason: Each row of five numbers is one of these sections.
  - type: compares_with
    target: savitzky-golay
    reason: It smooths without delay as well, from a window around each sample and with no recursion.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain how a second pass from the end takes back the delay of the first.
    - Say what two passes do to the strength of a tone at the edge.
    - Say why the ends of a recording need a start of their own.
  misconceptions:
    - The two passes do not leave the strength as one pass has it; it is squared, so the edge lies lower.
    - It cannot be done live, because the second pass starts at the last sample.
    - No delay does not mean no trace of an event before it; an edge is blurred to both sides.
  exercises:
  - id: both-from-the-start
    prompt: Let the second pass run from the start too, run it and read which property the independent oracle names. The delay is now doubled, not undone.
    input: { samples: [0, 0, 0, 8, 0, 0, 0], sections: [[0.5, 0, 0, -0.5, 0]], settled: true }
    mutations:
    - { find: 'let n = count - 1 - m;', replace: 'let n = m;' }
    violates: [same-pass-from-both-ends]
  - id: check-lies
    prompt: Say that the first pass had no energy, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0, 0, 0, 8, 0, 0, 0], sections: [[0.5, 0, 0, -0.5, 0]], settled: true }
    mutations:
    - { find: 'energy: energy }', replace: 'energy: 0.0 }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [first-pass-energy]
algorithm:
  properties:
    deterministic: true
    online: false
  preconditions:
    - The whole recording is there before the second pass begins, and every section settles.
  invariants:
    - From silence, the samples have as much in common with the filtered recording as the first pass has energy.
  limitations:
    - The strength of the filter is squared, so a filter meant to be used once is too strict when used both ways.
    - What the recording was before its start and after its end is a guess; the settled start guesses a constant.
experiments:
  - id: from-silence
    title: From silence
    params: { settled: false }
    observe: Both ends of the recording sag, because the filter takes the start for a jump from nothing.
  - id: low-and-steep
    title: A low edge and many sections
    params: { edge: 0.02, sections: 4 }
    observe: One pass is late by some forty samples and flattens the bump; both together flatten it more and leave it in its place.
  - id: one-section
    title: One section
    params: { sections: 1 }
    observe: The delay of one pass is smaller and more of the ripple is left.
claims:
  - id: brought-back
    statement: After both passes a bump is where it was, to a hundredth of a sample.
    readout: A bump comes late after both
    expect: { below: 0.01 }
  - id: strength-squared
    statement: A tone at the edge comes out as strong as the square of what one pass leaves of it.
    readout: Tone at the edge after both
    expect: { against: Square of its strength after one, tolerance: 0.001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: recording-to-filter, statement: 'samples holds 1 to 4096 numbers within ±1e6, and settled is true or false.' }
  - { id: sections-that-settle, statement: 'sections holds 1 to 8 rows of five numbers within ±1000, with a2 within ±0.99999 and a1 below 1 + a2 in size by 0.00001 at least.' }
  oracle: plain-form-twice
  properties:
  - same-pass-from-both-ends
  - first-pass-energy
  trace:
    path: steps
    adapter: both-passes-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, every signal and every row of sections, that from silence each section gives the recursion it is known by, that from silence the way back of the whole row is the way there of the signal read from its end, that one signal has as much in common with another filtered there and back as the other with the one, that a signal has in common with its filtered self what the first pass has of energy, never below zero, that taking a value off and giving back its share by the gain is the same as sections that have each held their first value for ever, that with this start a constant comes out at every sample as itself times the squared gain, and that every reference case has the values stated. Nothing proves that an event keeps its place or its sign, which frequencies pass and how strongly, that a section settles, that the ends of a recording that is not constant are right, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.ZeroPhaseFiltfilt
      title: Forward-backward filtering, the reference cases stated to Lean
      statement: 'Answers {sections_of} {settled_of} {samples} {forwards} {forward_dens} {values} {value_dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let n = count - 1 - m;', replace: 'let n = m;' }
    editViolates: same-pass-from-both-ends
    editLabel: the direction of the second pass
    stepWord: Sample
    lieViolates: [first-pass-energy]
---

A filter that works in time can only look back. To smooth a sample it leans on those before it, and so whatever it lets through comes out late, some pitches later than others. In a recording of a heart or an earthquake the time is the very thing one wants to know.

**Once more, from the end.** A recording is all there. Run the filter over it, take the result, and run the same filter again from the last sample to the first. Now it leans on the samples after. What the first pass made late, the second makes early by exactly as much, at every pitch.

**Squared.** The strength is not undone; it is applied again. A tone that one pass halves, both leave at a quarter. At the edge of a Butterworth filter 0.71 becomes 0.5. Whoever wants the old edge must design the filter for it.

**The ends.** A filter starts with an empty memory, as if there had been silence before. A recording that starts at some level then looks like a jump, and the filter answers with a sag. So it is told that the first value had been there for ever: take the value off, filter, and give back what the filter makes of a constant. The same is done at the other end. Fredrik Gustafsson showed in 1996 how to choose both memories so that it does not matter which direction goes first. The start used here is simpler, and exact only for a constant.

**Not live.** The second pass begins with the last sample. As long as the sound goes on, there is none.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `samples` | json | [0.0, 0.0, 0.0, 8.0, … 7 items] | at most 4096 items |
| `sections` | json | [[0.5, 0.0, 0.0, -0.5, 0.0]] | at most 8 items |
| `settled` | boolean | true |  |

## Result of the reference request

| Field | Value |
|---|---|
| `energy` | 21.25 |
| `steps` | [{"forward":0.0,"n":0,"value":0.3359375}, {"forward":0.0,"n":1,"value":0.671875}, {"forward":0.0,"n":2,"value":1.34375}, {"forward":4.0,"n":3,"value":2.6875}, … 7 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `energy`
- a table of `steps` (["forward", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.zero-phase-filtfilt) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/zero-phase-filtfilt) |
| CLI | `echo '{"samples":[0.0,0.0,0.0,8.0,0.0,0.0,0.0],"sections":[[0.5,0.0,0.0,-0.5,0.0]],"settled":true}' \| just capabilities invoke algoglyph.zero-phase-filtfilt -` |
| Rhai | `zero_phase_filtfilt(#{ … })` or `invoke("algoglyph.zero-phase-filtfilt", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.zero-phase-filtfilt/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_zero-phase-filtfilt` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
