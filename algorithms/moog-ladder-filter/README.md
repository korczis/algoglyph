---
id: moog-ladder-filter
title: Moog ladder filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: zavalishin-va-filters-2020
    ref: 'Chapter 5, Ladder filter: the analog model, feedback and resonance, and the digital model with its loop solved without a delay'
    purpose: algorithm-reference
  - id: stilson-smith-moog-1996
    purpose: further-reading
tags:
  - ladder
  - resonance
  - analog-model
  - synth
complexity: O(n) for n samples, with four numbers of memory
interaction: Turn the resonance up and a peak grows at the cut-off while everything below it sinks. The lower picture plays a sawtooth through the same ladder as its cut-off falls, and shows how each edge begins to ring.
motivation: The sound of the early synthesizers is the sound of this filter. It falls steeply, it sings at its cut-off when it is asked to, and one knob moves all of it.
bounds:
  model: multiplications for n samples, with a tangent and two divisions for each new cut-off besides
  best: 10 · n
  worst: 10 · n
relations:
  - type: related_to
    target: bilinear-transform
    reason: Summing by the rule of the trapezium is that transform, applied to each stage by itself.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why taking the output off the input makes a peak near the cut-off and nowhere else.
    - Say why the whole loop has to be solved at once, and what a delay in it would do.
    - Read from the resonance how strong the peak is and how much of the bass is lost.
  misconceptions:
    - The cut-off is not where the power is halved; without resonance the four stages together have lost twelve decibels there.
    - Resonance does not only add a peak; it takes the bass down as well, to a fifth when the filter sings.
    - Four stages in a row do not ring by themselves, however steep they are; only the way back makes them.
  exercises:
  - id: delay-in-the-loop
    prompt: Feed back what left the ladder a sample ago, as the first digital copies did, run it and read which properties the independent oracle names. The filter is out of tune, the more so the higher the cut-off.
    input: { samples: [4, 0, 0, 0, 0, 0], sample_rate: 48000, cutoffs: [6000], resonance: 3 }
    mutations:
    - { find: 'let steps = [];', replace: "let steps = [];\n    let last = 0.0;" }
    - { find: 'let fed = (x - input.resonance * brings) / (1.0 + input.resonance * share ** 4);', replace: 'let fed = x - input.resonance * last;' }
    - { find: 'steps.push(', replace: "last = left[3];\n        steps.push(" }
    violates: [loop-without-a-delay, stages-one-after-another]
  - id: check-lies
    prompt: Give out what left the third stage as if it were the fourth, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [4, 0, 0, 0, 0, 0], sample_rate: 48000, cutoffs: [6000], resonance: 3 }
    mutations:
    - { find: 'value: left[3]', replace: 'value: left[2]' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [loop-without-a-delay]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - Every cut-off lies from 0.001 to 0.499 of the sample rate, and the resonance from 0 to 4.
  invariants:
    - What enters the ladder is the sample less the resonance times what leaves it in the same instant.
    - Each stage moves towards what enters it, half by how things stood before and half by how they stand now.
  limitations:
    - The transistors of the real ladder bend loud sounds, which tames the resonance and warms the sound; this model is linear and does neither.
    - Near half the rate the fall is squeezed together, as with every filter made by the trapezium rule.
    - With a cut-off that moves every sample is still computed exactly, but nothing is proved about its loudness; with the resonance near four a wild sweep can swell for a while.
experiments:
  - id: no-way-back
    title: No resonance
    params: { resonance: 0 }
    observe: Four stages and nothing else. The curve has no peak and lies twelve decibels down at the cut-off.
  - id: nearly-singing
    title: Nearly singing
    params: { resonance: 3.9 }
    observe: The peak is ten times as strong as what came in, and a constant is left with a fifth.
  - id: high-up
    title: A high cut-off
    params: { cutoff: 8000 }
    observe: A tone at the cut-off still comes out as strong as the resonance says, but the fall beyond it is steeper than the ladder's own.
claims:
  - id: peak-by-the-resonance
    statement: A tone at the cut-off comes out as strong as one over four less the resonance, to a thousandth.
    readout: A tone at the cut-off (measured)
    expect: { against: One over 4 less the resonance, tolerance: 0.001 }
  - id: bass-lost
    statement: A constant comes out as strong as one over one and the resonance, to a thousandth.
    readout: A constant (measured)
    expect: { against: One over 1 and the resonance, tolerance: 0.001 }
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: sound-into-the-ladder, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: cutoffs-below-half-the-rate, statement: 'sample_rate is from 1 to 1e7, and cutoffs holds one number from 0.001 to 0.499 of it or one for each sample.' }
  - { id: resonance-up-to-four, statement: 'resonance is a number from 0 to 4.' }
  oracle: five-equations-at-once
  properties:
  - pull-is-the-tangent
  - loop-without-a-delay
  - stages-one-after-another
  trace:
    path: steps
    adapter: ladder-stages
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the whole run over fractions, which goes through the loop body statement by statement, and for every pull and resonance not below zero, that what enters the ladder is the sample less the resonance times what leaves it in the same instant; that each stage moves by the pull times how far its input is ahead of it, half of it before and half now, also when the pull changes from one sample to the next; that the outputs of the run are the only ones that satisfy these equations; that a weighed sum of sounds gives that sum of answers; that a constant once settled leaves every stage as itself over one and the resonance; that with nothing coming in a steady tone goes on neither louder nor softer just when the squared size of (1 + iw)⁴ + r is zero, which is only at the cut-off and only for a resonance of four; and that every reference case has the outputs stated. Nothing proves that the gain is one over the root of that size, that a click dies away below four, that the pull is the tangent of the cut-off, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.MoogLadderFilter
      title: Moog ladder filter, the reference cases stated to Lean
      statement: 'Answers {resonance_of} {pull_nums} {pull_dens} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'held[i] = into + half;', replace: 'held[i] = into;' }
    editViolates: stages-one-after-another
    editLabel: the second half of a stage's step
    stepWord: Sample
    lieViolates: [loop-without-a-delay]
---

Four small filters stand in a row like the rungs of a ladder, and a wire runs from the last back to the first. Robert Moog built it from pairs of transistors in the 1960s, and his patent of 1969 made it the most copied filter in music.

**Four rungs.** One stage alone is the gentlest filter there is: its output runs after its input and never quite catches fast changes. Above the cut-off each stage takes six decibels an octave off, and four of them take twenty-four.

**The way back.** Each stage is also late. At the cut-off it is late by an eighth of a turn, so four are late by half a turn, and the tone comes out upside down. The wire takes the output off the input, and taking off something upside down adds it. At the cut-off the tone meets itself exactly and grows. Further off the parts meet less and less, and in the bass the wire only takes away. The four stages let lower tones through more easily, so the top of the peak lies below the cut-off and moves up to it as the resonance nears four; up to a resonance of a third there is no peak at all.

**At four it sings.** Four stages without the wire let a quarter of the tone at the cut-off through. When the wire brings back four times as much, the tone feeds itself and needs no input any more. Players tune the filter then and use it as a voice. Lean proves it of the four stages as the script computes them: with nothing coming in, a tone keeps its strength only at the cut-off and only at four.

**No delay in the wire.** A program computes one thing after another, so the first copies fed back the sample before. That sample is late too, and the peak moves off its place. Here the four stages and the wire are solved as one equation in every sample, as in the circuit, where everything happens at once.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `cutoffs` | json | [6000.0] | at most 4096 items |
| `resonance` | number | 2.0 | 0.0 to 4.0 |
| `sample_rate` | number | 48000.0 | 1.0 to 10000000.0 |
| `samples` | json | [1.0, 1.0, 1.0, 1.0, … 8 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["fed", "first", "n", "pull", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.moog-ladder-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/moog-ladder-filter) |
| CLI | `echo '{"cutoffs":[6000.0],"resonance":2.0,"sample_rate":48000.0,"samples":[1.0,1.0,1.0,1.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.moog-ladder-filter -` |
| Rhai | `moog_ladder_filter(#{ … })` or `invoke("algoglyph.moog-ladder-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.moog-ladder-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_moog-ladder-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
