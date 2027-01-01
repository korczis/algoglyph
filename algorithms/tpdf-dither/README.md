---
id: tpdf-dither
title: TPDF dither
taxonomy: signals/sampling
status: live
engine: stochastic
schema: algoglyph.entry/v2
sources:
  - id: lipshitz-dither-1992
    ref: 'Dither without subtraction: how many even numbers have to be added up for the mean and for the power of the error to let go of the signal'
    purpose: algorithm-reference
  - id: wannamaker-dither-2000
    ref: 'The same theory in full, with the conditions for every power of the error'
    purpose: further-reading
tags:
  - dither
  - quantisation
  - noise
complexity: O(1) for every sample
interaction: Switch from no dither to the even one and then to the triangular one. First the mean lies down on nought, then the power on a quarter.
motivation: Every recording is rounded in the end, and a fading note dies in a crackle. A little noise put in before turns the crackle into a quiet, steady hiss, with the note still in it below the last step.
bounds:
  model: random numbers for one sample
  best: '2'
  worst: '2'
relations:
  - type: related_to
    target: noise-shaping
    reason: It moves the hiss to where the ear hears it least; the dither has to be there first.
  - type: related_to
    target: quantisation-noise
    reason: The usual rule for rounding noise takes the error for independent of the signal; dither makes that true of its mean and power.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the error of plain rounding follows the signal.
    - Say what the even dither mends and what it leaves.
    - Say what the triangular dither costs in power, and what it buys.
  misconceptions:
    - Dither does not hide the error under noise; it changes the error itself, so that nothing of the signal is left in its mean.
    - The error is not independent of the signal in every respect; only its mean and its power are.
    - The noise has to be added before rounding; added after it, it mends nothing.
  exercises:
  - id: one-number
    prompt: Build the triangular noise from one number taken twice, run it and read which property the independent oracle names. The noise is as wide as before, but no longer a triangle.
    input: { samples: [0.25, 0.25, 0.25, 0.25], step: 1, kind: triangle, uniforms: [0.875, 0.625, 0.25, 0.5, 0.5, 0.625, 0.125, 0] }
    mutations:
    - { find: 'dither = one + two - 1.0;', replace: 'dither = one + one - 1.0;' }
    violates: [noise-from-its-numbers]
  - id: check-lies
    prompt: Round down instead of to the nearest level, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0.25, 0.25, 0.25, 0.25], step: 1, kind: triangle, uniforms: [0.875, 0.625, 0.25, 0.5, 0.5, 0.625, 0.125, 0] }
    mutations:
    - { find: 'dither + 0.5).floor()', replace: 'dither).floor()' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [nearest-level]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The random numbers are even, independent of each other and of the signal.
  invariants:
    - No level lies nearer to the sample with its noise than the one it goes to.
  limitations:
    - The error has three times the power that is usual for plain rounding, a quarter of a step squared and not a twelfth.
    - The third power of the error still depends on the signal; the ear does not hear that.
    - A signal at the top of the range can be pushed over it by the noise.
experiments:
  - id: no-dither
    title: No dither
    params: { dither: none }
    observe: The mean of the error is a saw over the place between two levels, and nothing is left of the quiet tone.
  - id: even-dither
    title: Even dither
    params: { dither: even }
    observe: The mean lies on nought, but the power swells between two levels and vanishes on them, so the hiss breathes with the signal.
  - id: louder-tone
    title: A tone of two steps without dither
    params: { dither: none, quiet: 2 }
    observe: The tone comes out a little too strong, and the rest of the error is a buzz that belongs to it.
claims:
  - id: mean-lets-go
    statement: With the triangular dither the mean error is below four hundredths of a step at every place between two levels.
    readout: Largest mean error, in steps
    expect: { below: 0.04 }
  - id: power-lets-go
    statement: With the triangular dither the power of the error is nowhere far from a quarter of a step squared; the most of it is within three hundredths.
    readout: Most power, in steps squared
    expect: { value: 0.25, tolerance: 0.03 }
  - id: power-lets-go-below
    statement: And the least of it is within three hundredths of a quarter as well.
    readout: Least power, in steps squared
    expect: { value: 0.25, tolerance: 0.03 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: steps-to-round-to, statement: 'step is a number from 1e-9 to 1e6, and kind is none, even or triangle.' }
  - { id: samples-within-a-million-steps, statement: 'samples holds 1 to 4096 numbers, none beyond a million steps.' }
  - { id: two-numbers-a-sample, statement: 'uniforms holds two numbers from 0 to just under 1 for every sample.' }
  oracle: no-level-is-nearer
  properties:
  - noise-from-its-numbers
  - nearest-level
  - errors-averaged
  trace:
    path: steps
    adapter: dithered-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the whole run over fractions, that every sample gets the level within half a step of it with its noise, half-way the upper one; that without dither a sample within half a step of nought has itself, turned over, as its error; and, for random numbers spread evenly over the middles of equal parts of a step and a sample anywhere, that with the even dither the mean error is less than a part while the power follows the sample; that with the triangular dither over an odd count m of parts the mean error is at most half a part and the power lies between a quarter of a step squared and a quarter less 1/(4 m²); and that every reference case has the levels and the two means stated. Nothing proves the passage from evenly spread numbers to random ones, that higher powers of the error still follow the signal, anything about rounding of floats, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.TpdfDither
      title: TPDF dither, the reference cases stated to Lean
      statement: 'Answers {kind_of} {over} {step_of} {samples_of} {uniforms_of} {levels} {mean_of} {power_of}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'dither = one + two - 1.0;', replace: 'dither = one + one - 1.0;' }
    editViolates: noise-from-its-numbers
    editLabel: how the noise is made
    stepWord: Sample
    lieViolates: [nearest-level]
---

A note fades away. In the recording it must be rounded to whole steps like everything else, and once it is lower than half a step, every sample goes to nought. The note does not fade, it breaks off, and just before that it turns into a rough crackle.

**The error is the signal.** Where a sample lies between two levels decides where it goes and how much is missing. The same place always gives the same error. So the error repeats with the signal, and the ear takes it for part of the sound.

**Add noise first.** Put a random number of one step's width on every sample before rounding. A sample a quarter above a level now goes up one time in four and down three times in four. On average it is right. The quiet note is in the rounded signal again, lower than the last step.

**Two numbers instead of one.** With one number the mean is right, but the strength of the hiss still tells where the signal is: on a level there is none, between two levels there is most. The hiss breathes. The sum of two such numbers has a density like a triangle, and with it the power of the error is a quarter of a step squared everywhere. Lean proves it for numbers spread evenly over ever finer parts, wherever the sample lies. Stanley Lipshitz, Robert Wannamaker and John Vanderkooy showed in their survey of 1992 that every further number lets go of one more power of the error. Two are enough for the ear.

**The price.** Plain rounding is said to leave a twelfth of a step squared, and here it is a quarter, three times as much or nearly five decibels. That is what a steady hiss costs.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `kind` | string | "triangle" |  |
| `samples` | json | [0.25, 0.25, 0.25, 0.25] | at most 4096 items |
| `step` | number | 1.0 |  |
| `uniforms` | json | [0.875, 0.625, 0.25, 0.5, … 8 items] | at most 8192 items |

## Result of the reference request

| Field | Value |
|---|---|
| `mean` | -0.25 |
| `power` | 0.5625 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `mean`, `power`
- a table of `steps` (["dither", "error", "level", "n", "value"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.tpdf-dither) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/tpdf-dither) |
| CLI | `echo '{"kind":"triangle","samples":[0.25,0.25,0.25,0.25],"step":1.0,"uniforms":[0.875,0.625,0.25,0.5,0.5,0.625,0.125,0.0]}' \| just capabilities invoke algoglyph.tpdf-dither -` |
| Rhai | `tpdf_dither(#{ … })` or `invoke("algoglyph.tpdf-dither", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.tpdf-dither/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_tpdf-dither` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
