---
id: state-variable-filter
title: State-variable filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: zavalishin-va-filters-2020
    ref: 'The state-variable filter with trapezoidal integrators, its loop solved without a delay'
    purpose: algorithm-reference
tags:
  - svf
  - resonance
  - synth
complexity: O(n) for n samples, with two numbers of memory
interaction: Move the frequency and three curves move together. Turn the resonance up and all three grow a peak where they cross; the lower picture shows that throwing the frequency about never blows the filter up.
motivation: A synthesizer sweeps its filter all the time, and a receiver retunes. Most filters keep a history that only makes sense for one setting, and click or run away when it changes. This one keeps the state of two integrators, which means the same at every setting.
bounds:
  model: multiplications for n samples, with one division for each sample besides
  best: 6 · n
  worst: 6 · n
relations:
  - type: related_to
    target: butterworth-filter
    reason: With a damping of the square root of two its low output is the Butterworth filter of the second order.
  - type: related_to
    target: moog-ladder-filter
    reason: The other filter of the synthesizers, four stages in a ring instead of two integrators.
pedagogy:
  difficulty: intermediate
  objectives:
    - Name the output each integrator gives and what is left for the third.
    - Say what the damping does at the frequency of the filter.
    - Explain why the filter may be moved in every sample.
  misconceptions:
    - The three outputs do not simply add up to the sound; the middle one counts by the damping.
    - More resonance does not move the frequency; it raises the peak that stands there.
    - The pull is not the frequency; it is the tangent of its angle, and it has no bound at half the rate.
  exercises:
  - id: one-half-forgotten
    prompt: Let the first integrator forget half of its step, run it and read which properties the independent oracle names. The rule of the trapezium is gone and the filter is out of tune.
    input: { samples: [4, 0, 0, 0, 0, 0], pulls: [0.5], damping: 0.5 }
    mutations:
    - { find: 'first = band + pull * high;', replace: 'first = band;' }
    violates: [three-parts-of-the-loop, integrator-energy-accounted]
  - id: check-lies
    prompt: Say that the integrators hold nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [4, 0, 0, 0, 0, 0], pulls: [0.5], damping: 0.5 }
    mutations:
    - { find: 'energy: first * first + second * second', replace: 'energy: 0.0' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [integrator-energy-accounted]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - No pull is below zero, and neither is the damping.
  invariants:
    - High, the damping times band, and low add up to the sample.
    - In silence the energy in the two integrators never grows, whatever the pulls.
  limitations:
    - Each sample needs a division, and each new frequency a tangent.
    - Near half the rate the curves are squeezed together, as with every filter made by the trapezium rule.
experiments:
  - id: sharp
    title: High resonance
    params: { resonance: 10 }
    observe: The three curves meet at a peak of ten times, 20 dB.
  - id: flat
    title: No peak
    params: { resonance: 0.7 }
    observe: Low is flat up to its frequency and then falls; so is high from the other side.
  - id: near-the-top
    title: Close to half the rate
    params: { at: 0.45 }
    observe: Low passes nearly everything, and its fall is squeezed into what is left.
claims:
  - id: peak-is-the-resonance
    statement: A tone at the filter's frequency comes out of band as strong as the resonance says, to a thousandth.
    readout: Band at its frequency (measured)
    expect: { against: Resonance, tolerance: 0.001 }
  - id: no-growth-in-silence
    statement: With the frequency thrown to a new place in every sample the energy held never grows from one to the next.
    readout: Largest growth of the energy, frequency thrown about
    expect: { below: 1.000001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sound-to-split, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: pulls-and-damping, statement: 'pulls holds one number from 0 to 1000 or one for each sample, and damping is from 0 to 10.' }
  oracle: trapezium-pair
  properties:
  - three-parts-of-the-loop
  - integrator-energy-accounted
  trace:
    path: steps
    adapter: three-way-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions and for every pull and damping not below zero, that high, the damping times band and low add up to the sample, that the three relations have no other solution, that the loop gives these outputs at every sample of a signal, that the energy in the two integrators changes in a sample by four times the pull times what the input brings less what the damping takes, that it therefore never grows in silence however the pull jumps from sample to sample, that with an input and a damping above zero it grows by at most the pull times the squared sample over the damping, and that every reference case has the outputs stated. Nothing proves which frequencies pass and how strongly, that the pull is the tangent of the frequency, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.StateVariableFilter
      title: State-variable filter, the reference cases stated to Lean
      statement: 'Answers {damping_of} {pull_nums} {pull_dens} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'first = band + pull * high;', replace: 'first = band;' }
    editViolates: three-parts-of-the-loop
    editLabel: the second half of the first integrator's step
    stepWord: Sample
    lieViolates: [integrator-energy-accounted]
---

Two integrators and a sum, wired in a ring: engineers built this with amplifiers long before it was computed. Turn one knob and it is in tune with another pitch; turn the other and it rings more or less. All three outputs are there at once.

**The ring.** What is left of the sound after the other two parts have been taken off is `high`. Add it up over time and it becomes `band`. Add that up and it becomes `low`. Low and band go back to the start, and the ring is closed.

**Solved, not delayed.** Every part depends on the others in the same instant. Hal Chamberlin's well-known digital version put a delay into the ring, and it goes out of tune and breaks at high frequencies. Here both integrators add up trapezia, half a step from before and half from now. The ring is then one equation, and it is solved for `high` with one division.

**At its own frequency** all three outputs are equally strong, one over the damping. Below it the sound is in low, above it in high.

**Moved while it plays.** The two integrators hold energy like a weight on a spring. The input brings some, the damping takes some, and the frequency has no part in it. So in silence the filter can be thrown from one end to the other in every sample and holds no more than before. Lean proves that for every sequence of frequencies. With sound coming in, the damping has to take what the sound brings: without any, a tone at the filter's own frequency makes it louder for ever, like pushes on a swing.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `damping` | number | 0.5 | 0.0 to 10.0 |
| `pulls` | json | [0.5] | at most 4096 items |
| `samples` | json | [4.0, 0.0, 0.0, 0.0, … 8 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["band", "energy", "high", "low", "n", "share"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.state-variable-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/state-variable-filter) |
| CLI | `echo '{"damping":0.5,"pulls":[0.5],"samples":[4.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.state-variable-filter -` |
| Rhai | `state_variable_filter(#{ … })` or `invoke("algoglyph.state-variable-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.state-variable-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_state-variable-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
