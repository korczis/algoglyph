---
id: comb-filter
title: Comb filter
taxonomy: signals/filters
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: schroeder-reverb-1962
    ref: 'The loop of delay with a gain, its evenly spaced peaks and why they colour the sound'
    purpose: history
tags:
  - comb
  - echo
  - delay
complexity: O(n) for n samples, in memory for one line of delay
interaction: Feed the echo back and watch teeth grow out of a flat line. Lengthen the line and they crowd together; turn the gain below zero and the teeth and the gaps change places.
motivation: A sound that meets its own echo is stronger at some pitches and gone at others. That is the hollow voice in a pipe, the ghost of a second radio path, the hum of the mains and all its overtones taken out in one go, and a plucked string.
bounds:
  model: multiplications for n samples
  best: 2 · n
  worst: 2 · n
relations:
  - type: related_to
    target: allpass-filter
    reason: The same line with one gain used on both paths, so that the teeth and the gaps cancel.
  - type: related_to
    target: schroeder-reverb
    reason: Several of these side by side, each with its own length, are the body of the reverb.
  - type: related_to
    target: flanger-chorus
    reason: When the length of the line moves, the teeth sweep, and that is a flanger.
pedagogy:
  difficulty: introductory
  objectives:
    - Say from the length of the line where the teeth stand.
    - Tell one echo from an echo that echoes, by the shape of the teeth.
    - Undo a comb with another comb.
  misconceptions:
    - A longer line does not make the teeth higher; it only puts them closer together.
    - A single echo of full strength does not double every pitch; it removes some completely.
    - The echo fed back must be weaker than the sound; at full strength it never ends.
  exercises:
  - id: feed-the-sample
    prompt: Feed the bare sample into the line, run it and read which property the independent oracle names. The echo comes once and no more.
    input: { samples: [16, 0, 0, 0, 0, 0], forward: 0, back: 0.5, delay: 2 }
    mutations:
    - { find: 'line[place] = fed;', replace: 'line[place] = x;' }
    violates: [sum-of-the-echoes]
  - id: check-lies
    prompt: Say that the peak is nothing, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [16, 0, 0, 0, 0, 0], forward: 0, back: 0.5, delay: 2 }
    mutations:
    - { find: 'peak: peak }', replace: 'peak: 0.0 }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [peak-is-the-loudest]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The gain fed back is below one in size.
  invariants:
    - Every value is the sample, plus the forward gain times the sample and the back gain times the value of one line ago.
  limitations:
    - The line is a whole number of samples, so a pitch between two lengths cannot be met exactly.
    - With much fed back the answer to a click rings long after it.
experiments:
  - id: one-echo
    title: One echo of full strength
    params: { forward: 1, back: 0 }
    observe: Round hills and gaps that reach down to nothing.
  - id: turned-round
    title: Feedback below zero
    params: { back: -0.7 }
    observe: The teeth stand where the gaps were, and the constant is weakened.
  - id: undone
    title: The two gains opposite
    params: { forward: -0.7, back: 0.7 }
    observe: The curve is flat at one and the click is one click.
claims:
  - id: tooth-by-the-gains
    statement: The strongest tone, sent through, comes out as strong as the two gains say, to a thousandth.
    readout: Strongest tone (measured)
    expect: { against: By the two gains, tolerance: 0.001 }
  - id: gap-by-the-gains
    statement: So does the weakest one.
    readout: Weakest tone (measured)
    expect: { against: Weakest by the two gains, tolerance: 0.001 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-to-comb, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: two-gains-and-a-line, statement: 'forward is from -1 to 1, back from -0.999 to 0.999 and delay a whole number from 1 to 1024.' }
  oracle: echoes-added-up
  properties:
  - sum-of-the-echoes
  - peak-is-the-loudest
  trace:
    path: steps
    adapter: comb-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that for every signal, both gains and every line a second comb with the gains exchanged and turned round gives the signal back exactly when both start with the same line, that one value goes out for each that comes in, that the loop itself, from an empty line, obeys the recursion between input and output at every sample, that the output is therefore the input and its echoes with the weights stated, and that every reference case has the values stated. Nothing proves where the teeth lie or how high they are, that the output stays bounded, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CombFilter
      title: Comb filter, the reference cases stated to Lean
      statement: 'Answers {delay} {forward_of} {back_of} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'line[place] = fed;', replace: 'line[place] = x;' }
    editViolates: sum-of-the-echoes
    editLabel: what is fed into the line
    stepWord: Sample
    lieViolates: [peak-is-the-loudest]
---

Speak into a long pipe and the voice comes back hollow. The far end sends it back a moment later, and the two meet. Whatever pitch fits the delay a whole number of times is doubled, and what is half a turn off is cancelled.

**One echo.** Add to every sample the one of `delay` samples ago. Drawn over the frequencies this gives round hills with narrow gaps between them, all the same distance apart: one over the delay. The picture gave the filter its name.

**An echo that echoes.** Feed the end of the line back in instead. Now the sound goes round and round, weaker by the gain each time. The hills become sharp teeth, as high as one over what is missing from the gain to one. At a gain of 0.7 that is a little over three times.

**Turned round.** With a gain below zero every echo comes back upside down. The teeth and the gaps change places, and a constant is weakened instead of raised.

**Undone.** A comb can be taken out again. Send the result through a comb whose two gains are exchanged and have the other sign, and the first signal is there, exactly, when both lines start with the same values, empty ones for instance. The script takes gains up to 0.999 in size for what goes back, so it can take out a comb whose forward gain is no larger than that. Lean proves that for every signal. This is how a known echo is removed.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `back` | number | 0.5 | -0.999 to 0.999 |
| `delay` | integer | 2 | 1 to 1024 |
| `forward` | number | 0.0 | -1.0 to 1.0 |
| `samples` | json | [16.0, 0.0, 0.0, 0.0, … 8 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `peak` | 16.0 |
| `steps` | [{"end":0.0,"fed":16.0,"n":0,"value":16.0}, {"end":0.0,"fed":0.0,"n":1,"value":0.0}, {"end":16.0,"fed":8.0,"n":2,"value":8.0}, {"end":0.0,"fed":0.0,"n":3,"value":0.0}, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `peak`
- a table of `steps` (["end", "fed", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/comb-filter) |
| CLI | `echo '{"back":0.5,"delay":2,"forward":0.0,"samples":[16.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0]}' \| just capabilities invoke algoglyph.comb-filter -` |
| Rhai | `comb_filter(#{ … })` or `invoke("algoglyph.comb-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.comb-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_comb-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
