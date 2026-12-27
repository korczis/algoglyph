---
id: allpass-filter
title: Allpass filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: schroeder-reverb-1962
    ref: 'The delay line with one gain used twice, made to thicken echoes without colouring them'
    purpose: history
tags:
  - allpass
  - phase
  - delay
complexity: O(n) for n samples, in memory for one line of delay
interaction: Turn the gain up and one short knock becomes a longer row. Move the tone and watch the burst come late or early, always with all of its energy.
motivation: Echoes from a plain loop of delay ring at some pitches and swallow others. A hall does not do that. With one more product the same loop scatters a sound in time and leaves every pitch as loud as it was.
bounds:
  model: multiplications for n samples
  best: 2 · n
  worst: 2 · n
relations:
  - type: related_to
    target: schroeder-reverb
    reason: Two of these in a row turn the echoes of the reverb into a dense tail.
  - type: related_to
    target: allpass-phaser
    reason: A chain of the shortest ones, mixed with the sound itself, moves the notches of a phaser.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain how a filter can change a sound without changing the strength of any frequency.
    - Write down what one click becomes.
    - Read off the gain and the delay which frequencies come latest.
  misconceptions:
    - It is not a filter that does nothing; clicks are smeared and the ear hears that.
    - The delay of the line is not the delay of the sound; at some frequencies it is several times longer, at others shorter.
    - Mixed with the sound it came from it does change strengths; the notches of a phaser come from that sum.
  exercises:
  - id: one-gain-only
    prompt: Leave out the second use of the gain, run it and read which property the independent oracle names. What is left is a comb, and it makes energy.
    input: { samples: [16, 0, 0, 0, 0, 0], gain: 0.5, delay: 2 }
    mutations:
    - { find: 'value: end - input.gain * fed', replace: 'value: end' }
    violates: [sum-of-the-clicks, no-energy-lost]
  - id: check-lies
    prompt: Say that nothing is held in the line, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [16, 0, 0, 0, 0, 0], gain: 0.5, delay: 2 }
    mutations:
    - { find: 'held: (1.0 - input.gain * input.gain) * held', replace: 'held: 0.0' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [no-energy-lost]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The gain is below one in size.
  invariants:
    - The energy that came in is the energy that went out and one less the squared gain times the energy in the line.
  limitations:
    - A gain near one keeps a click alive for a very long time.
    - The latest frequencies lie evenly apart, a whole number of turns to the line, and with a short line that is heard as a pitch.
experiments:
  - id: early
    title: A gain below zero
    params: { gain: -0.9 }
    observe: The burst that was the latest is now the earliest, less than half a sample late.
  - id: long-line
    title: A long line
    params: { delay: 40, tone: 0.3 }
    observe: The peaks of the lateness stand close together, and the click becomes echoes one can count.
  - id: plain-delay
    title: No gain
    params: { gain: 0, delay: 5 }
    observe: Every frequency is five samples late, and the click stays one click.
claims:
  - id: late-by-the-formula
    statement: At these settings a long burst comes late by the formula's number of samples, within a tenth of a sample. Where the delay changes steeply with the pitch, it is off by more.
    readout: The burst is late by (measured)
    expect: { against: By the formula, tolerance: 0.1 }
  - id: energy-kept
    statement: The burst goes out with the energy it came in with, to a thousandth of a per cent.
    readout: Energy out for energy in
    expect: { value: 100, tolerance: 0.001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-pass, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: gain-below-one-and-a-line, statement: 'gain is from -0.999 to 0.999 and delay a whole number from 1 to 1024.' }
  oracle: clicks-added-up
  properties:
  - sum-of-the-clicks
  - no-energy-lost
  trace:
    path: steps
    adapter: line-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that for every signal, gain and length of the line the energy that came in and that of the line at the start are the energy that went out and that of the line at the end, the line's counted one less the squared gain times, that the loop itself, from an empty line, obeys the recursion between input and output at every sample, that a click comes out at once and then once in every length of the line with the sizes stated, that silence weakens the line by the gain in every length, and that every reference case has the values stated. Nothing proves the strength or the delay of a single frequency, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.AllpassFilter
      title: Allpass filter, the reference cases stated to Lean
      statement: 'Answers {delay} {gain_of} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'value: end - input.gain * fed', replace: 'value: end' }
    editViolates: sum-of-the-clicks
    editLabel: the second use of the gain
    stepWord: Sample
    lieViolates: [no-energy-lost]
---

Around 1960 Manfred Schroeder at Bell Laboratories wanted a hall made of electronics. A loop of delay gives echoes, but it also gives a ring: the frequencies that fit the loop come back stronger each time. He found that one more product takes the ring away.

**One gain, twice.** The end of the line is fed back with a gain. What goes out is not that end alone, but that end less the same gain times what was just fed in. A frequency that the loop makes strong is weakened by the second path by exactly as much.

**One click.** It comes out at once, turned round and scaled by the gain, and then once in every length of the line, each time weaker by the gain. The first echo has the size one less the squared gain. Square them all and add up, and the sum is one: the energy of the click.

**Late, not weak.** What differs from pitch to pitch is when it arrives. A frequency that makes whole turns in the line goes round many times before it leaves. One that is half a turn off leaves early. Both arrive in full.

**The balance.** At any moment the energy that has come in is either out again or still in the line. The script gives the part still under way as `held`, and the balance is proved for every signal.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `delay` | integer | 2 | 1 to 1024 |
| `gain` | number | 0.5 | -0.999 to 0.999 |
| `samples` | json | [16.0, 0.0, 0.0, 0.0, … 8 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `held` | 3.0 |
| `steps` | [{"end":0.0,"fed":16.0,"n":0,"value":-8.0}, {"end":0.0,"fed":0.0,"n":1,"value":0.0}, {"end":16.0,"fed":8.0,"n":2,"value":12.0}, {"end":0.0,"fed":0.0,"n":3,"value":0.0}, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `held`
- a table of `steps` (["end", "fed", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/allpass-filter) |
| CLI | `echo '{"delay":2,"gain":0.5,"samples":[16.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.allpass-filter -` |
| Rhai | `allpass_filter(#{ … })` or `invoke("algoglyph.allpass-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.allpass-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_allpass-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
