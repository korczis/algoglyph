---
id: schroeder-reverb
title: Schroeder reverberator
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: schroeder-reverb-1962
    ref: 'The reverberator of combs side by side and allpass filters in a row, with the delays used here'
    purpose: algorithm-reference
tags:
  - reverb
  - comb
  - allpass
complexity: O(n · (c + a)) for n samples, c combs and a allpass filters
interaction: Ask for a longer time and the tail stretches while the echoes stay where they are. Take the gain of the allpass filters down to nothing and the hall falls apart into ten separate knocks.
motivation: A dry recording sounds as if it had been made in a cupboard. A real hall answers with thousands of echoes, too many to compute one by one. Six short delay lines, fed back on themselves, are enough to give the ear the same impression.
bounds:
  model: multiplications for n samples, c combs and a allpass filters
  best: n · (c + 2 · a)
  worst: n · (c + 2 · a)
relations:
  - type: related_to
    target: schroeder-backward-integration
    reason: The way the plate measures how long the hall rings.
pedagogy:
  difficulty: intermediate
  objectives:
    - Say what the combs do for the hall and what the allpass filters do.
    - Work out the gain of a comb from its delay and the time the hall should ring.
    - Explain why the delays should have no common divisor.
  misconceptions:
    - The combs do not get the same gain; the longer one gets the smaller, so that all die away together.
    - The allpass filters do not make the hall ring longer to speak of; they make it denser.
    - A longer time is not a larger hall; the size is in the delays.
  exercises:
  - id: one-gain-for-all
    prompt: Give every comb the gain of the first, run it and read which properties the independent oracle names. The longer comb now rings on after the shorter one has gone.
    input: { samples: [16, 0, 0, 0, 0, 0, 0, 0, 0], combs: [2, 3], allpasses: [1], decay: 0.8, gain: 0.5 }
    mutations:
    - { find: 'combs.map(|d| decay ** d)', replace: 'combs.map(|d| decay ** 2)' }
    violates: [hall-of-added-echoes, combs-die-together]
  - id: check-lies
    prompt: Say that the hall rings for no time at all, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [16, 0, 0, 0, 0, 0, 0, 0, 0], combs: [2, 3], allpasses: [1], decay: 0.8, gain: 0.5 }
    mutations:
    - { find: 'tail: tail }', replace: 'tail: 0.0 }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [combs-die-together]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The decay is below one and the gain of the allpass filters below one in size.
  invariants:
    - After a click, at every moment n each comb whose delay divides n gives the decay to the power of n, and the others give nothing.
    - The allpass filters never give out more energy than they were given.
  limitations:
    - All pitches die away at the same rate; in a real hall the high ones go first.
    - With four combs a sharp click still flutters, and with few or related delays the tail has a pitch of its own.
experiments:
  - id: no-allpass
    title: The combs alone
    params: { gain: 0 }
    observe: Ten echoes in the first tenth of a second, each of them to be heard.
  - id: cathedral
    title: Three seconds
    params: { time: 3, size: 1.5 }
    observe: The straight fall of the energy takes ten times as long as at its shortest, and the echoes stand further apart.
  - id: bathroom
    title: A small hard room
    params: { time: 0.6, size: 0.3 }
    observe: The echoes crowd together at once.
claims:
  - id: rings-as-asked
    statement: The time to lose 60 dB, measured on the tail, is the one asked for within a twentieth of a second.
    readout: Time to lose 60 dB (measured)
    expect: { against: Asked for, tolerance: 0.05 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: dry-sound, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: delays-of-the-hall, statement: 'combs holds 1 to 8 and allpasses up to 4 whole numbers from 1 to 2048.' }
  - { id: decay-and-reverb-gain, statement: 'decay is from 0 to 0.99999 and gain from -0.99 to 0.99.' }
  oracle: clicks-in-a-hall
  properties:
  - hall-of-added-echoes
  - combs-die-together
  - allpasses-add-no-energy
  trace:
    path: steps
    adapter: hall-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that a comb whose gain is the decay to the power of its delay turns a click into echoes that lie on the one curve of the powers of the decay, that for combs side by side the echoes of a moment add up to that power times the number of combs whose delay divides the moment, that one allpass filter gives out the energy that came in less what its line holds, that a chain of them never gives out more energy than it was given, and that every reference case has the values stated. Nothing proves that the echoes are dense enough, how long the tail is in seconds, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.SchroederReverb
      title: Schroeder reverberator, the reference cases stated to Lean
      statement: 'Answers {combs} {allpasses} {decay_of} {gain_of} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'combs.map(|d| decay ** d)', replace: 'combs.map(|d| decay ** 2)' }
    editViolates: hall-of-added-echoes
    editLabel: the gains of the combs
    stepWord: Sample
    lieViolates: [combs-die-together]
---

In 1962 Manfred Schroeder described how to give a recording a hall it never was in. Up to then studios had used an empty room with a loudspeaker and a microphone, or a steel plate. He used delay lines.

**The tail.** A sound that goes round in a loop of 30 milliseconds comes back every 30 milliseconds, weaker each time. One loop alone sounds like a pipe. Four loops side by side, with lengths that have little to do with each other, repeat their common pattern only after a very long time.

**One decay.** A long loop goes round less often, so each round must take more off it. The script takes `decay` for one sample and gives every comb that number to the power of its delay. All echoes of a click, from whichever comb, then lie on one falling curve. Lean proves this, and counts them: at every moment there are as many as there are delays that divide it.

**The filling.** Four combs give about a hundred echoes a second. A hall gives thousands. Two allpass filters with short lines turn each echo into a row of its own. They cannot make the hall louder or ring at a pitch: what leaves them never has more energy than what went in.

**What is missing.** Real walls swallow high pitches first, and the first few echoes tell the ear the shape of the room. Later designs add a small filter to every loop and a set of early echoes. The plan is still this one.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `allpasses` | json | [1] | at most 4 items |
| `combs` | point | [3, 4] | at most 8 items |
| `decay` | number | 0.8 | 0.0 to 0.99999 |
| `gain` | number | 0.5 | -0.99 to 0.99 |
| `samples` | json | [16.0, 0.0, 0.0, 0.0, … 10 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `gains` | [0.5120000000000001, 0.4096000000000001] |
| `steps` | [{"n":0,"ring":16.0,"value":-8.0}, {"n":1,"ring":0.0,"value":12.0}, {"n":2,"ring":0.0,"value":6.0}, {"n":3,"ring":4.096000000000001,"value":0.9519999999999995}, … 10 items] |
| `tail` | 30.956553475548514 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `tail`
- a chart of `gains`
- a table of `steps` (["n", "ring", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.schroeder-reverb) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/schroeder-reverb) |
| CLI | `echo '{"allpasses":[1],"combs":[3,4],"decay":0.8,"gain":0.5,"samples":[16.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.schroeder-reverb -` |
| Rhai | `schroeder_reverb(#{ … })` or `invoke("algoglyph.schroeder-reverb", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.schroeder-reverb/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_schroeder-reverb` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
