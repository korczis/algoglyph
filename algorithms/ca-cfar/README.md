---
id: ca-cfar
title: Cell-averaging CFAR detection
taxonomy: signals/radio
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: finn-johnson-1968
    ref: 'The threshold set from the mean of the cells around the one under test, and its factor for a chosen rate of false alarms'
    purpose: algorithm-reference
tags:
  - radar
  - cfar
  - detection
  - threshold
complexity: O(n · t) for n cells with t neighbours to a side; O(n) with running sums
interaction: Let the noise grow half way and watch the threshold climb with it while the fixed line drowns. Take the guard away, or the neighbours, and see targets sink and the threshold get restless.
motivation: A receiver looks for signals in noise whose strength it does not know, and which changes with the frequency, the weather and the gain. A threshold set once is too high here and too low there. The noise beside a signal tells what the noise under it is.
bounds:
  model: multiplications for n cells with running sums
  best: n
  worst: n
relations:
  - type: related_to
    target: matched-filter
    reason: The filter raises a known pulse out of the noise; this decides whether what is left is one.
  - type: related_to
    target: welch-psd
    reason: Its averaged spectrum is a row of cells in which stations are looked for this way.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the threshold is a multiple of the noise and not a level.
    - Say what the guard cells are for.
    - Tell how the count of neighbours trades a calm threshold for a sharp eye.
  misconceptions:
    - A constant rate of false alarms is not a rate of zero; it is chosen, and the hits hold it.
    - The rate of targets found is not constant; it falls with their strength.
    - More neighbours do not always help; where the noise changes they tell of another place.
  exercises:
  - id: no-guard
    prompt: Let the neighbours begin right beside the cell, run it and read which property the independent oracle names. The target's own skirt now counts as noise.
    input: { powers: [1, 1, 1, 12, 40, 12, 1, 1, 1], guard: 1, train: 2, false_alarm: 0.05 }
    mutations:
    - { find: 'for d in input.guard + 1..=input.guard + input.train {', replace: 'for d in 1..=input.train {' }
    violates: [threshold-from-the-neighbours]
  - id: check-lies
    prompt: Say that nothing was found, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { powers: [1, 1, 1, 12, 90, 12, 1, 1, 1], guard: 1, train: 2, false_alarm: 0.05 }
    mutations:
    - { find: 'steps: steps, hits: hits }', replace: 'steps: steps, hits: [] }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [hits-above-the-threshold]
algorithm:
  properties:
    deterministic: true
    online: false
  preconditions:
    - The powers are powers, not decibels.
    - For the promised rate the noise's power is exponentially distributed and equal over the neighbours.
  invariants:
    - Multiplying every power by the same number changes no hit.
    - A cell's own power has no part in its threshold.
  limitations:
    - Another target among the neighbours lifts the threshold and can hide this one.
    - Where the noise jumps, quiet cells just inside the loud side pass more often than promised.
experiments:
  - id: no-guard
    title: No guard cells
    params: { guard: 0 }
    observe: The threshold jumps up under the targets, because their skirts count as noise.
  - id: few-neighbours
    title: Two neighbours to a side
    params: { train: 2 }
    observe: The threshold is restless and stands far higher, for a mean of four says little.
  - id: steep-edge
    title: The noise grows by 30 dB
    params: { step: 30 }
    observe: The threshold begins to climb before the edge and arrives after it; the fixed one is useless beyond.
claims:
  - id: rate-as-asked
    statement: In steady noise the share of false alarms is the one asked for, within a fifth of it.
    readout: Measured over asked for
    expect: { value: 1, tolerance: 0.2 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: powers-in-cells, statement: 'powers holds 2 to 4096 numbers from 0 to 1e12.' }
  - { id: guard-leaves-neighbours, statement: 'guard is a whole number from 0 to 64 with at least 2 · guard + 2 powers, train a whole number from 1 to 32.' }
  - { id: rate-of-false-alarms, statement: 'false_alarm is from 1e-9 to 0.5.' }
  oracle: neighbours-by-distance
  properties:
  - threshold-from-the-neighbours
  - hits-above-the-threshold
  trace:
    path: steps
    adapter: cells-against-noise
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that multiplying every power by one number multiplies every threshold by it, that for a positive number the very same cells are then hits, that a cell's threshold does not depend on its own power, that its neighbours are exactly the cells at the distances stated, that where the factor obeys the law of the rate a cell is a hit exactly when a test by the rate alone says so, that a case has one list of thresholds and one of hits, and that every reference case has factors that obey the law of the rate and the thresholds and hits stated. Nothing proves the law of the rate itself, which is a statement of probability about the noise, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CaCfar
      title: Cell-averaging CFAR detection, the reference cases stated to Lean
      statement: 'Answers {rate_of} {factors} {guard} {train} {powers} {thresholds} {hits}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'for d in input.guard + 1..=input.guard + input.train {', replace: 'for d in 1..=input.train {' }
    editViolates: threshold-from-the-neighbours
    editLabel: where the neighbours begin
    stepWord: Cell
    lieViolates: [hits-above-the-threshold]
---

A radar's operator once turned a knob until the screen was calm. When rain came the screen filled with false echoes, and with the knob turned down the aircraft went too. In 1968 Finn and Johnson at RCA worked out how a machine can turn the knob for every spot by itself.

**The noise next door.** To judge one cell, look at the cells around it. They most likely hold noise only, and noise of the same strength. Their mean is the estimate.

**A gap between.** A strong target is never confined to one cell. Its skirt would count as noise and lift the threshold against itself. So the nearest cells, the guard, are left out.

**The factor.** Noise of a known mean passes a level of `k` times that mean with the probability `e` to the power `-k`. But the mean is only estimated, from `m` cells, and is itself restless. For that the law becomes `(1 + k / m)` to the power `-m`. Solved for `k` it gives the factor: for one false alarm in a thousand it is 6.9 with endless neighbours and 8.0 with 24. The difference is what not knowing the noise costs.

**Constant.** The factor holds no word of the noise's strength. Make everything ten times as loud and the same cells are hits. Lean proves that for every signal. The rate is constant for this reason.

**Where it fails.** The promise holds while the neighbours are like the cell. At an edge half of them tell of another place. And two targets within reach of each other can both stay hidden.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `false_alarm` | number | 0.05 | 1e-9 to 0.5 |
| `guard` | integer | 1 | 0 to 64 |
| `powers` | json | [1.0, 2.0, 1.0, 1.0, … 10 items] | at most 4096 items |
| `train` | integer | 2 | 1 to 32 |

## Result of the reference request

| Field | Value |
|---|---|
| `hits` | [4] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 10 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["cells", "hit", "n", "noise", "threshold"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ca-cfar) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/ca-cfar) |
| CLI | `echo '{"false_alarm":0.05,"guard":1,"powers":[1.0,2.0,1.0,1.0,40.0,3.0,1.0,2.0,1.0,1.0],"train":2}' \| just capabilities invoke algoglyph.ca-cfar -` |
| Rhai | `ca_cfar(#{ … })` or `invoke("algoglyph.ca-cfar", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.ca-cfar/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_ca-cfar` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
