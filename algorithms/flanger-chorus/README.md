---
id: flanger-chorus
title: Flanger and chorus
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: dattorro-effects-1997
    ref: 'Reading a line between its samples, and the flanger and the chorus as one circuit with different delays'
    purpose: algorithm-reference
tags:
  - flanger
  - chorus
  - delay
  - modulation
complexity: O(n) for n samples; the script keeps all it has fed in, and the longest delay would do
interaction: Let the delay sweep and watch one tone fade out and return. Make the sweep steeper and the copy goes out of tune; feed it in again and the dips turn into sharp peaks.
motivation: Two tape machines play the same song, and a thumb on the flange of one reel slows it down a little. The sound seems to fly past. The same moving delay, longer and slower, makes one voice sound like several.
bounds:
  model: multiplications for n samples
  best: 4 · n
  worst: 4 · n
pedagogy:
  difficulty: intermediate
  objectives:
    - Say from the delay and the pitch of a tone whether the tone is raised or cancelled.
    - Read a line between two of its samples.
    - Explain why a moving delay changes the pitch.
  misconceptions:
    - The copy is not weaker or duller; the notches come from the sum of two sounds of the same strength.
    - A chorus is not another circuit; it is the same one with a longer delay.
    - It is not the length of the delay that puts the copy out of tune, but how fast the length changes.
  exercises:
  - id: whole-samples-only
    prompt: Read the line at whole samples only, run it and read which property the independent oracle names. On a real sound the sweep would crackle.
    input: { samples: [8, 0, 0, 0, 8, 0, 0, 0], delay: 1, sweep: 2, period: 8, mix: 1, feedback: 0 }
    mutations:
    - { find: '(1.0 - part) * near + part * far', replace: 'near' }
    violates: [sound-plus-moving-copy]
  - id: check-lies
    prompt: Say that the longest delay is nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [8, 0, 0, 0, 8, 0, 0, 0], delay: 1, sweep: 2, period: 8, mix: 1, feedback: 0 }
    mutations:
    - { find: 'longest: longest }', replace: 'longest: 0.0 }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [delay-on-the-triangle]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The delay is never shorter than one sample.
    - The copy fed in again is weaker than the sound.
  invariants:
    - The delay stays between the shortest one and the shortest one plus the sweep.
  limitations:
    - The weighted mean of two samples is a little dull for the highest pitches when the delay falls between them.
    - The triangle turns sharply, so the pitch of the copy jumps where the delay turns.
experiments:
  - id: turned-round
    title: The copy taken off
    params: { mix: -1 }
    observe: The tone is strong where it was weak, and the constant is cancelled.
  - id: fed-again
    title: The copy fed in again
    params: { feedback: 0.7, mix: 0.7, sweep: 30 }
    observe: The hills become narrow peaks, and the strongest moment is more than three times the tone.
  - id: chorus
    title: Towards a chorus
    params: { delay: 60, sweep: 60, period: 12000 }
    observe: The tone comes and goes several times in one sweep, and the copy is a hundredth out of tune.
claims:
  - id: weakest-at-half-a-turn
    statement: A tone of 0.04 of the rate is weakest when the delay is 12.5 samples, half of its turn.
    readout: The tone is weakest at a delay of
    expect: { value: 12.5, tolerance: 0.1 }
  - id: pitch-by-the-slope
    statement: While the delay grows the copy is lower in pitch by the slope of the delay, to a twentieth of a per cent.
    readout: Pitch of the copy while the delay grows (measured)
    expect: { against: By the slope of the delay, tolerance: 0.05 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: sound-to-flange, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: delay-that-sweeps, statement: 'delay is from 1 to 1024, sweep from 0 to 1024 and period a whole number from 2 to 1000000.' }
  - { id: mix-and-feedback-of-the-copy, statement: 'mix is from -1 to 1 and feedback from -0.95 to 0.95.' }
  oracle: rounds-of-the-moving-delay
  properties:
  - sound-plus-moving-copy
  - delay-on-the-triangle
  trace:
    path: steps
    adapter: flanged-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that the delay never leaves the stretch from the shortest one to the shortest one plus the sweep, that a reading between two samples is no larger than they are, that for every signal and every sweep the values stay below a bound given by the loudest sample, the feedback and the mix, and that every reference case has the values stated. Nothing proves where the notches stand, what happens to the pitch, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.FlangerChorus
      title: Flanger and chorus, the reference cases stated to Lean
      statement: 'Answers {period} {delay_of} {sweep_of} {mix_of} {back_of} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '(1.0 - part) * near + part * far', replace: 'near' }
    editViolates: sound-plus-moving-copy
    editLabel: how the line is read between two samples
    stepWord: Sample
    lieViolates: [delay-on-the-triangle]
---

Play one recording on two machines at once. As long as they run together, nothing is heard of the second. Slow one down a little and the sound goes hollow, and the hollow place glides through all pitches.

**Two sounds, one delay.** Add to a tone the same tone a little later. If the delay is a whole turn of the tone, the two add up. If it is half a turn, they cancel. For a delay of `d` samples that happens at one half over `d` of the rate, and again at every further whole step. That is the comb filter.

**The delay moves.** Here it goes up and down in a triangle, and the notches go with it. When the delay grows they come closer together and slide down.

**Between the samples.** A delay of 12.3 samples has no sample to read. The script takes the two neighbours and weighs them, seven to three. Without that the copy would jump at every whole sample and crackle.

**Out of tune.** While the delay grows, the copy falls behind more and more, so its waves come further apart. It sounds lower by exactly the slope of the delay. With a short delay the ear hears moving notches and calls it a flanger. With a longer one it hears a second player who is not quite in tune, and calls it a chorus.

**Safe.** The copy may be fed in again to sharpen the notches. One could fear that a moving delay makes such a loop run away. Lean proves that it cannot, for any sweep, while less than the whole copy is fed in.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `delay` | number | 1.0 | 1.0 to 1024.0 |
| `feedback` | number | 0.0 | -0.95 to 0.95 |
| `mix` | number | 1.0 | -1.0 to 1.0 |
| `period` | integer | 8 | 2 to 1000000 |
| `samples` | json | [8.0, 0.0, 0.0, 0.0, … 8 items] | at most 4096 items |
| `sweep` | number | 2.0 | 0.0 to 1024.0 |

## Result of the reference request

| Field | Value |
|---|---|
| `longest` | 3.0 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `longest`
- a table of `steps` (["copy", "fed", "late", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.flanger-chorus) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/flanger-chorus) |
| CLI | `echo '{"delay":1.0,"feedback":0.0,"mix":1.0,"period":8,"samples":[8.0,0.0,0.0,0.0,8.0,0.0,0.0,0.0],"sweep":2.0}' \| just capabilities invoke algoglyph.flanger-chorus -` |
| Rhai | `flanger_chorus(#{ … })` or `invoke("algoglyph.flanger-chorus", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.flanger-chorus/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_flanger-chorus` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
