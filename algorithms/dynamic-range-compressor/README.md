---
id: dynamic-range-compressor
title: Dynamic range compressor
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: giannoulis-compressor-2012
    ref: 'The gain computer, the smoothing of the reduction in decibels, and a comparison of designs'
    purpose: algorithm-reference
tags:
  - compressor
  - dynamics
  - gain
complexity: O(n) for n samples, in constant memory
interaction: Lower the threshold or raise the ratio and the loud stretch sinks towards the soft one. Lengthen the attack and the start of the loud stretch slips through before the gain follows.
motivation: Speech in a car, or a singer who turns from the microphone, is now too loud and now lost. Turning a knob by hand comes too late. A compressor turns it by a rule, sample by sample.
bounds:
  model: gain computations for n samples
  best: n
  worst: n
relations:
  - type: related_to
    target: am-envelope-detector
    reason: The follower with one pace up and another down is the detector's, applied to a reduction in decibels.
pedagogy:
  difficulty: intermediate
  objectives:
    - Read what goes out for any level off a threshold and a ratio.
    - Tell what attack and release each do to the start and the end of a loud passage.
    - Turn a time in milliseconds into the share kept from sample to sample.
  misconceptions:
    - A compressor does not make soft sounds louder; it turns loud ones down, and a fixed gain afterwards lifts everything.
    - The attack time is not a delay before it acts; it acts at once and has gone 63 % of the way by then.
    - A ratio of four does not divide the level by four, only the part of it above the threshold, in decibels.
  exercises:
  - id: paces-swapped
    prompt: Swap attack and release, run it and read which property the independent oracle names. The gain now lets go fast and takes hold slowly.
    input: { samples: [0.1, 1, -1, 1, 0.1, -0.1], threshold: -20, ratio: 4, attack: 0.5, release: 0.75 }
    mutations:
    - { find: 'if held < asked { input.attack } else { input.release }', replace: 'if held < asked { input.release } else { input.attack }' }
    violates: [reduction-from-the-past]
  - id: check-lies
    prompt: Raise the gain where it should fall, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0.1, 1, -1, 1, 0.1, -0.1], threshold: -20, ratio: 4, attack: 0.5, release: 0.75 }
    mutations:
    - { find: '10.0 ** (-held / 20.0)', replace: '10.0 ** (held / 20.0)' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [gain-of-the-reduction]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The ratio is at least one, and both shares are below one.
  invariants:
    - The reduction in force lies between where it was and where the level asks it to go.
  limitations:
    - The level is that of single samples, so a slow tone's own swing moves the gain and bends its shape.
    - The corner at the threshold is hard; a soft knee is not made here.
    - What slips through during the attack is not caught; a limiter looks ahead.
experiments:
  - id: slow-attack
    title: A slow attack
    params: { attack: 50 }
    observe: The first tenth of a second of the loud stretch stands out above the rest.
  - id: limiter
    title: Twenty to one
    params: { ratio: 20, attack: 1 }
    observe: The loud stretch goes out at the threshold, less than one decibel above it.
  - id: nothing-to-do
    title: At the threshold
    params: { loud: -20 }
    observe: The loud stretch only reaches the threshold, and the gain never moves.
claims:
  - id: settles-on-the-curve
    statement: The loud stretch settles on the level the threshold and the ratio give, within a hundredth of a decibel.
    readout: Loud level going out (measured)
    expect: { against: By the curve, tolerance: 0.01 }
  - id: attack-is-63-percent
    statement: With an attack of 10 ms the reduction has gone 63 % of its way after 10 ms, within a fifth of a millisecond.
    readout: 63 % of the way after (measured)
    expect: { value: 10, tolerance: 0.2 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-of-a-sound, statement: 'samples holds 1 to 4096 numbers within ±1000.' }
  - { id: curve-and-shares, statement: 'threshold is from -80 to 20, ratio from 1 to 100, attack and release from 0 to 0.99999.' }
  oracle: sum-over-the-past
  properties:
  - reduction-from-the-past
  - gain-of-the-reduction
  trace:
    path: steps
    adapter: reduction-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions with levels in decibels: of the curve, that a level up to the threshold is not turned down, that above it a ratio's worth more coming in is one decibel more, and that a louder level is not given a softer one for a ratio of one or more; of the loop over the samples, that the reduction in force moves towards its goal and never past it, is never negative and never above the largest asked for, that on a level that stays its distance from the goal shrinks at every sample by the share chosen at the first, attack or release, so that with shares below one it comes as near to the curve as one likes, and that of two signals the one with the higher levels never has the smaller reduction. If the gain of a reduction lies from 0 to 1, no sample goes out larger than it came in or with the other sign. Every reference case has the reductions stated. A quiet sample after a loud one is still turned down; what is proved of quiet levels is about the curve. Nothing proves the script's logarithm and power, how times relate to shares, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DynamicRangeCompressor
      title: Dynamic range compressor, the reference cases stated to Lean
      statement: 'Answers ({threshold}) {ratio_of} {attack_of} {release_of} {levels} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'if held < asked { input.attack } else { input.release }', replace: 'if held < asked { input.release } else { input.attack }' }
    editViolates: reduction-from-the-past
    editLabel: the two paces
    stepWord: Sample
    lieViolates: [gain-of-the-reduction]
---

A listener's room has a noise of its own, and a loudspeaker has a loudest sound it can make. What was played between a whisper and a shout has to fit between the two. A compressor makes the distance smaller by turning the loud parts down.

**The curve.** Below the threshold what comes in goes out. Above it the line is flatter: with a ratio of four, four decibels more coming in are one more going out. The difference between the two lines is the reduction the level asks for. At a hundred to one hardly anything passes the threshold, and the device is called a limiter.

**The two paces.** If the gain followed the curve at every sample it would bend each wave, because a wave passes through all levels on its way. So the reduction only moves a part of the way at each sample. It moves faster when the sound grows, to catch a loud start, and slower when it fades, so that the gain is not heard to pump.

**Times.** A share kept of `exp(-1 / t)` leaves 37 % of the way after `t` samples, whatever the distance was. That moment is what is called the attack or the release time.

**In decibels.** The smoothing here is done on the reduction, not on the level. The gain then starts to move at once when the threshold is passed, and it lets go of any reduction, deep or shallow, by the same share in the same time.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `attack` | number | 0.5 | 0.0 to 0.99999 |
| `ratio` | number | 4.0 | 1.0 to 100.0 |
| `release` | number | 0.75 | 0.0 to 0.99999 |
| `samples` | json | [0.1, 0.1, 1.0, -1.0, … 9 items] | at most 4096 items |
| `threshold` | number | -20.0 | -80.0 to 20.0 |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 9 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["asked", "held", "level", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dynamic-range-compressor) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dynamic-range-compressor) |
| CLI | `echo '{"attack":0.5,"ratio":4.0,"release":0.75,"samples":[0.1,0.1,1.0,-1.0,1.0,-1.0,0.1,-0.1,0.1],"threshold":-20.0}' \| just capabilities invoke algoglyph.dynamic-range-compressor -` |
| Rhai | `dynamic_range_compressor(#{ … })` or `invoke("algoglyph.dynamic-range-compressor", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dynamic-range-compressor/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dynamic-range-compressor` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
