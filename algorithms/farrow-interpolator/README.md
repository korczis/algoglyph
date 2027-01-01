---
id: farrow-interpolator
title: Farrow variable fractional delay
taxonomy: signals/sampling
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: farrow-delay-1988
    ref: 'The structure: fixed filters whose outputs are combined by a polynomial in the delay'
    purpose: algorithm-reference
  - id: laakso-unit-delay-1996
    ref: 'The survey of fractional delay filters; Lagrange interpolation and the Farrow structure among them'
    purpose: further-reading
tags:
  - fractional-delay
  - polynomial
  - resampling
complexity: O(n) for n samples, with the same work for every delay
interaction: Watch the delay swing and the tone stretch and bunch up with it. Then raise the pitch and see where the cubic, too, begins to miss.
motivation: A vibrato, a passing siren and two clocks that drift apart all need a delay that is never whole and never still. New filter factors for every sample would cost too much; here the filters stay and one number moves.
bounds:
  model: multiplications for n samples
  best: 9 · n
  worst: 9 · n
relations:
  - type: related_to
    target: polyphase-resampler
    reason: It keeps one filter for each of a few fixed places between two samples; here any place will do.
  - type: related_to
    target: flanger-chorus
    reason: Its delay swings in the same way and has to be read between two samples.
  - type: related_to
    target: lagrange-fractional-delay
    reason: The same weights, worked out once for a delay that stays.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain how a delay is cut into whole samples and a part, and what each of the two decides.
    - Say why the four filters do not have to know the delay.
    - Say which tones are read well between two samples, and which are not.
  misconceptions:
    - The cubic is not laid through the signal once; every output has a cubic of its own through the four samples around its place.
    - A moving delay does more than shift the sound; while it changes, it also bends the pitch.
    - More exact arithmetic does not remove the miss for high tones; four samples do not hold enough of them.
  exercises:
  - id: straight-line
    prompt: Leave out the two upper coefficients in the last line, run it and read which property the independent oracle names. The filters still give the right cubic, but nobody reads it.
    input: { samples: [0, 6, 12, 6, 0, -6], delays: [1, 1, 1.25, 1.5, 1.75, 2] }
    mutations:
    - { find: 'let value = ((c3 * part + c2) * part + c1) * part + c0;', replace: 'let value = c1 * part + c0;' }
    violates: [read-with-the-weights-of-the-delay]
  - id: check-lies
    prompt: Halve one of the fixed filters, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [0, 6, 12, 6, 0, -6], delays: [1, 1, 1.25, 1.5, 1.75, 2] }
    mutations:
    - { find: 'let c2 = (after + far) / 2.0 - near;', replace: 'let c2 = (after + far) / 4.0 - near;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [cubic-through-four-samples]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The delay is one sample at least, so that the sample after the place has already come.
  invariants:
    - The four filters never change; the delay stands in the last line alone.
  limitations:
    - High tones come out weaker between two samples than on one, so a moving delay makes them tremble.
    - The slope has a small kink where one cubic takes over from the next.
    - A delay that shrinks reads the signal faster and can push high tones over half the rate, where they fold.
experiments:
  - id: high-tone
    title: A tone near the edge
    params: { pitch: 0.3 }
    observe: Half-way between two samples the cubic loses more than a fifth of the tone.
  - id: low-tone
    title: A low tone
    params: { pitch: 0.03 }
    observe: The miss of the cubic is gone from the picture, that of the straight line is not.
  - id: siren
    title: Wide and fast swings
    params: { depth: 40, swings: 6 }
    observe: The pitch is bent by more than the pitch itself, so at times the tone is read backwards. The miss is no larger.
claims:
  - id: loses-what-half-way-loses
    statement: For the tone shown first, the largest miss of the cubic is the one reckoned for a place half-way between two samples, within a hundredth of a percent of the tone.
    readout: Largest miss of the cubic
    expect: { against: 'Largest it can be, half-way', tolerance: 0.01 }
  - id: small-for-a-tenth
    statement: A tone at a tenth of the rate is read with a miss below half a percent of its height.
    readout: Largest miss of the cubic
    expect: { below: 0.5 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: signal-to-delay, statement: 'samples holds 1 to 4096 numbers within ±1e6.' }
  - { id: delay-for-every-sample, statement: 'delays holds one number from 1 to 2048 for every sample.' }
  oracle: weights-for-every-delay
  properties:
  - delay-cut-in-two
  - cubic-through-four-samples
  - read-with-the-weights-of-the-delay
  trace:
    path: steps
    adapter: moving-delay-samples
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over fractions, that four fixed filters and Horner's rule give what the weights of Lagrange give at every place, that the cubic goes through its four samples, that a signal is read exactly wherever the four samples are of one cubic and by how much a fourth power is missed, that the value does not jump where the whole part of the delay grows by one, that reading from the other side gives the same, that a whole delay gives back the samples, that no output depends on the delay at another sample, and that every reference case has the values stated. Nothing proves how far a tone is missed, that the slope is smooth, anything about rounding, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.FarrowInterpolator
      title: Farrow variable fractional delay, the reference cases stated to Lean
      statement: 'Answers {samples} {delays_of} {over} {values} {value_dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'let value = ((c3 * part + c2) * part + c1) * part + c0;', replace: 'let value = c1 * part + c0;' }
    editViolates: read-with-the-weights-of-the-delay
    editLabel: the line that reads the cubic
    stepWord: Sample
    lieViolates: [read-with-the-weights-of-the-delay]
---

To delay a sound by three samples, one keeps it and reads three places back. To delay it by three and a quarter, one has to know what the sound was between two samples. And if the delay moves, as in a vibrato, the place between them is another one every time.

**A cubic for every place.** Take the two samples around the place and one more on either side. One cubic goes through all four. Its value at the place is the answer.

**Fixed filters.** The cubic has four coefficients, and each is a sum of the four samples with fixed factors, such as a half or a sixth. These are four small filters that never change. The delay only decides where the finished cubic is read. Three multiplications do that by Horner's rule. C. W. Farrow described the structure in 1988, for polynomials of any degree and filters of any length.

**Where it misses.** On a sample the cubic is exact. Half-way between two it is furthest off, and more so for high tones. At a tenth of the rate it loses about a third of a percent of the tone, at three tenths more than a fifth. A straight line between two samples loses almost five percent already at a tenth. Longer filters do better at the top.

**The pitch moves too.** While the delay grows, the sound is read more slowly and sinks; while it shrinks, the sound rises. This is how a vibrato works, and also what a passing siren does to its own tone.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `delays` | json | [1.0, 1.0, 1.25, 1.5, 1.75, 2.0] | at most 4096 items |
| `samples` | json | [0.0, 6.0, 12.0, 6.0, 0.0, -6.0] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `steps` | [{ 8 fields }, { 8 fields }, { 8 fields }, { 8 fields }, { 8 fields }, { 8 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a table of `steps` (["c0", "c1", "c2", "c3", … 8 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.farrow-interpolator) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/farrow-interpolator) |
| CLI | `echo '{"delays":[1.0,1.0,1.25,1.5,1.75,2.0],"samples":[0.0,6.0,12.0,6.0,0.0,-6.0]}' \| just capabilities invoke algoglyph.farrow-interpolator -` |
| Rhai | `farrow_interpolator(#{ … })` or `invoke("algoglyph.farrow-interpolator", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.farrow-interpolator/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_farrow-interpolator` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
