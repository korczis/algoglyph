---
id: allpass-phaser
title: Allpass phaser
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: smith-phasing-1984
    ref: 'A chain of allpass stages added to the sound, and a notch wherever the chain has made half a turn'
    purpose: algorithm-reference
tags:
  - phaser
  - allpass
  - phase
  - modulation
complexity: O(n · s) for n samples and s stages, in memory for s values
interaction: Sweep the gain and watch the notches slide, close together at the bottom and far apart at the top. Add two stages and there is one more.
motivation: A flanger cancels pitches in even steps, all the way up, and sounds like metal. A phaser has two notches or three and can put them where they are wanted. It needs no delay line, only one value for each stage, which is why it once fitted into a box under a guitarist's foot.
bounds:
  model: multiplications for n samples and s stages
  best: 2 · n · s
  worst: 2 · n · s
relations:
  - type: related_to
    target: flanger-chorus
    reason: The flanger moves its notches by a delay and has them evenly spaced.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain how two sounds of full strength can cancel.
    - Say from the number of stages how many notches there are.
    - Say which way the notches move when the gain grows.
  misconceptions:
    - The chain alone does nothing to the strength of a tone; only the sum has notches.
    - One stage is not one notch; it takes two stages for one.
    - The notches are not evenly spaced as in a flanger.
  exercises:
  - id: bare-delays
    prompt: Leave out the second use of the gain, run it and read which property the independent oracle names. The stages now weaken and raise tones, and the notches are no longer deep.
    input: { samples: [8, 0, 0, 0, 0, 0], stages: 2, low: 0, high: 0.5, period: 4, mix: 1 }
    mutations:
    - { find: 'v = old - gain * now;', replace: 'v = old;' }
    violates: [sound-plus-turned-copy]
  - id: check-lies
    prompt: Say that the stages hold nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [8, 0, 0, 0, 0, 0], stages: 2, low: 0, high: 0.5, period: 4, mix: 1 }
    mutations:
    - { find: 'kept: kept }', replace: 'kept: [] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [kept-in-every-stage]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The gain is below one in size, and low is not above high.
  invariants:
    - For every sample the energy the chain takes in and does not give out is what its stages gain, times one less the squared gain.
  limitations:
    - While the gain moves the chain does not keep the energy exactly, and a very fast sweep is heard as a tone of its own.
    - All stages share one gain, so the notches cannot be placed one by one.
experiments:
  - id: taken-off
    title: The chain taken off
    params: { mix: -1 }
    observe: The constant is cancelled, and the notches stand where the peaks were.
  - id: twelve-stages
    title: Twelve stages
    params: { stages: 12 }
    observe: Six notches, crowded together at the bottom when the gain is high.
  - id: only-the-sound
    title: Nothing of the chain
    params: { mix: 0 }
    observe: Every tone comes out as it went in.
claims:
  - id: notch-at-the-start
    statement: The lowest notch, found by sending tones, lies where the chain has made half a turn, to two ten-thousandths of the rate.
    readout: Lowest notch at the start (measured)
    expect: { against: 'By the phase, at the start', tolerance: 0.0002 }
  - id: notch-in-the-middle
    statement: So it does when the gain is at its highest.
    readout: Lowest notch in the middle (measured)
    expect: { against: 'By the phase, in the middle', tolerance: 0.0002 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: sound-to-phase, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: stages-and-mix-of-the-chain, statement: 'stages is a whole number from 1 to 12 and mix from -1 to 1.' }
  - { id: gain-that-sweeps, statement: 'low and high are from -0.95 to 0.95, low not above high, and period a whole number from 2 to 1000000.' }
  oracle: stage-after-stage
  properties:
  - sound-plus-turned-copy
  - gain-on-the-triangle
  - kept-in-every-stage
  trace:
    path: steps
    adapter: phased-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that for every sample and any number of stages the energy that came into the chain less the energy that went out is one less the squared gain times what the stages gained, that a chain whose gain stands still therefore loses nothing and makes nothing over any signal, that the whole phaser, its gain moving, is the sample and the mix of what the stages make of the signal one after the other, that the moving gain stays between low and high, and that every reference case has the values stated. Nothing proves that energy is kept while the gain moves, which is not so, where the notches stand, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.AllpassPhaser
      title: Allpass phaser, the reference cases stated to Lean
      statement: 'Answers {stages} {period} {low_of} {high_of} {mix_of} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'v = old - gain * now;', replace: 'v = old;' }
    editViolates: sound-plus-turned-copy
    editLabel: the second use of the gain
    stepWord: Sample
    lieViolates: [kept-in-every-stage]
---

A flanger needs a delay. A phaser gets its notches from a filter that seems to do nothing at all.

**A stage that only turns.** An allpass stage lets every tone pass as loud as it came, but later. Low tones are hardly turned, the highest by half a turn. How quickly it goes from one to the other is set by the gain.

**Several in a row.** Four stages turn a tone by up to two whole turns. Somewhere on the way there is a tone turned by half a turn, and another turned by one and a half.

**Added to the sound.** Those two tones now meet themselves upside down and are gone. All others are only weakened or raised. Two stages make one notch, four make two, and the notches are where the turn puts them, not in even steps.

**The sweep.** Raise the gain and the low tones are turned sooner, so the notches slide down and crowd together. The triangle takes the gain up and down, and the ear follows the notches.

**What is kept.** With the gain at rest the chain keeps all energy, and Lean proves it for any number of stages. While the gain moves the balance holds for each single sample but no longer adds up over the whole sound.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `high` | number | 0.5 | -0.95 to 0.95 |
| `low` | number | 0.0 | -0.95 to 0.95 |
| `mix` | number | 1.0 | -1.0 to 1.0 |
| `period` | integer | 4 | 2 to 1000000 |
| `samples` | json | [8.0, 0.0, 0.0, 0.0, 0.0, 0.0] | at most 4096 items |
| `stages` | integer | 2 | 1 to 12 |

## Result of the reference request

| Field | Value |
|---|---|
| `kept` | [0.0, 0.0625] |
| `steps` | [{"chain":0.0,"gain":0.0,"n":0,"value":8.0}, {"chain":-1.875,"gain":0.25,"n":1,"value":-1.875}, {"chain":4.875,"gain":0.5,"n":2,"value":4.875}, {"chain":4.6875,"gain":0.25,"n":3,"value":4.6875}, {"chain":2.25,"gain":0.0,"n":4,"value":2.25}, {"chain":0.234375,"gain":0.25,"n":5,"value":0.234375}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a chart of `kept`
- a table of `steps` (["chain", "gain", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-phaser) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/allpass-phaser) |
| CLI | `echo '{"high":0.5,"low":0.0,"mix":1.0,"period":4,"samples":[8.0,0.0,0.0,0.0,0.0,0.0],"stages":2}' \| just capabilities invoke algoglyph.allpass-phaser -` |
| Rhai | `allpass_phaser(#{ … })` or `invoke("algoglyph.allpass-phaser", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.allpass-phaser/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_allpass-phaser` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
