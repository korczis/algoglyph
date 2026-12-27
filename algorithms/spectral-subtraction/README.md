---
id: spectral-subtraction
title: Spectral subtraction
taxonomy: signals/effects
status: live
engine: signal
schema: algoglyph.entry/v2
sources:
  - id: boll-1979
    ref: 'The mean magnitude of the noise, learnt while nobody speaks, taken from every frame of the speech'
    purpose: algorithm-reference
tags:
  - denoising
  - stft
  - speech
complexity: O(n log f) for n samples in frames of f
interaction: Take the noise once and look at the pauses, where single specks are left. Take it twice and they go, but the soft harmonics go with them.
motivation: A hum of a fan, the hiss of a tape, the engine behind a pilot's voice. Such noise stays the same while the voice comes and goes, so one can learn it in a pause and take it away from what follows.
bounds:
  model: work for n samples in frames of f
  best: n · log₂ f
  worst: n · log₂ f
relations:
  - type: uses
    target: stft-spectrogram
    reason: The signal is read as the same picture of frequencies over time, changed and turned back.
  - type: related_to
    target: overlap-add-convolution
    reason: Its blocks are added in the same way, but there every frequency is multiplied by a fixed filter.
  - type: related_to
    target: wiener-filter
    reason: Weakens every frequency by its share of noise as well, chosen so that the mean square error is least.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why the noise is learnt where nobody speaks.
    - Say why frames under a window that overlap by half give the signal back when nothing is taken.
    - Weigh the noise that stays against the voice that goes.
  misconceptions:
    - Taking the mean of the noise once does not remove it; its magnitude varies around the mean, and what stands above it stays.
    - The phase is not cleaned; every frequency keeps the phase of the noisy signal.
    - Taking more is not always better; past a point more of the voice is lost than of the noise.
  exercises:
  - id: no-floor
    prompt: Let a frequency fall below nothing by taking the floor away, run it and read which properties the independent oracle names. Frequencies weaker than the noise come back turned over.
    input: { samples: [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18], frame: 4, quiet: 8, over: 2, floor: 0.25 }
    mutations:
    - { find: 'max(input.floor.to_float(), 1.0 - input.over * noise[k] / mag)', replace: '1.0 - input.over * noise[k] / mag' }
    violates: [energy-of-every-frame, values-less-the-noise]
  - id: check-lies
    prompt: Say of every frame that nothing was taken from it, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18], frame: 4, quiet: 8, over: 2, floor: 0.25 }
    mutations:
    - { find: 'before: before, after: after', replace: 'before: before, after: before' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [energy-of-every-frame]
algorithm:
  properties:
    deterministic: true
    online: false
  preconditions:
    - The signal starts with at least one frame of noise alone.
  invariants:
    - No frequency of a frame is ever made stronger, and none falls below its floor.
  limitations:
    - Noise that changes after the quiet start is taken wrongly.
    - What is left of the noise is single short tones, known as musical noise.
experiments:
  - id: taken-once
    title: Taken once
    params: { over: 1, floor: 0 }
    observe: About an eighth of the energy of the noise is left in the pauses, in scattered specks.
  - id: taken-twice
    title: Taken twice
    params: { over: 2, floor: 0.05 }
    observe: The pauses are almost empty, and the voice is further from the clean one than before the second helping.
  - id: hardly-any-noise
    title: Hardly any noise
    params: { over: 4, snr: 30, floor: 0 }
    observe: There is little to gain, and taking four times the noise costs soft harmonics.
claims:
  - id: rayleigh-law
    statement: The share of the noise that is left in the pauses follows from the law of the magnitudes of white noise.
    readout: Noise left in the pauses (measured)
    expect: { against: By the law of white noise, tolerance: 3 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: samples-with-a-quiet-start, statement: 'samples holds 4 to 2048 numbers within ±1e6, and the first quiet of them, at least one frame, are noise alone.' }
  - { id: frame-and-what-is-taken, statement: 'frame is a power of two from 4 to 256, over is from 0 to 10 and floor from 0 to 1.' }
  oracle: frequencies-summed-one-by-one
  properties:
  - noise-from-the-quiet-start
  - values-less-the-noise
  - energy-of-every-frame
  trace:
    path: steps
    adapter: cleaned-frames
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model of the whole run over any ordered field, so for the real numbers too, that it returns as many values as there are samples; that with over at 0 it gives every signal back exactly, for every frame length that is a power of two and every length of signal; that whatever noise it finds no frequency is weakened below the floor and none made stronger, and where the floor is not reached what is left of a size is the size less the noise taken over times; that a signal which nowhere stands out of the noise found comes out as the floor's share of itself, every sample of it, as a single click does that is its own noise; that the noise is the mean size of the plain sums over the frames of the quiet start; that a frequency and its mirror image are multiplied by one number, so that their phase stays; that what a frame gives back has no more energy than the frame had under its window; that the transform by butterflies is the plain sum and the backward one undoes it; that before is the energy of the frame; and that every reference case, with frames of four, has the noise and the values stated. The turning factors, the window and the size of a complex number are given to the model with the properties they need. Nothing proves that the script's sines, cosines and roots are such numbers but for rounding, what is left of a signal that stands out of the noise at some frequencies only, that a voice survives, how much is left of random noise, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.SpectralSubtraction
      title: Spectral subtraction, the reference cases stated to Lean
      statement: 'Answers {quiet} {over_of} {floor_of} {samples} {hums} {hum_dens} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: '1.0 - input.over * noise[k] / mag', replace: '1.0 - 2.0 * input.over * noise[k] / mag' }
    editViolates: values-less-the-noise
    editLabel: how much of the noise is taken
    stepWord: Frame
    lieViolates: [energy-of-every-frame]
---

In 1979 Steven Boll described a simple way to clean speech recorded in steady noise. Its key is that people pause: between the words the noise is alone.

**Learn it.** While nobody speaks, the signal is cut into short frames and each is turned into its frequencies. The mean magnitude of every frequency is written down. That is the noise's portrait: how strong it is at each pitch, on average.

**Take it away.** Later every frame is turned into frequencies too, and the portrait is taken from the magnitudes. A frequency that was hardly stronger than the noise nearly vanishes, one that a voice carries stays almost as it was. Its phase is left alone, because nobody knows the phase of the noise.

**Why the frames overlap.** Each frame is faded in and out. The next one starts half a frame later, and where one fades out the other fades in, so that both together always weigh one. Lean proves for frames of four samples that with nothing taken the signal comes back exactly.

**What stays behind.** The magnitude of noise is never just its mean. A little less than half the time it stands above, and that part survives as a short, lonely tone: here one, there one, like drops. It is called musical noise. The law of white noise says how much energy that is, and the plate measures it in the pauses.

**More, or a floor.** Taking the noise twice removes most of the drops, and with them the softest parts of the voice. The other remedy is a floor: a little of every frequency is always left, and in a thin, even hiss the drops are heard less.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `floor` | number | 0.1 | 0.0 to 1.0 |
| `frame` | integer | 4 | 4 to 256 |
| `over` | number | 1.0 | 0.0 to 10.0 |
| `quiet` | integer | 8 | 4 to 2048 |
| `samples` | json | [2.0, 0.0, -2.0, 0.0, … 12 items] | at most 2048 items |

## Result of the reference request

| Field | Value |
|---|---|
| `noise` | [2.0, 2.0, 2.0] |
| `steps` | [{"after":0.04000000000000001,"before":4.0,"frame":0,"from":-2}, {"after":0.04000000000000001,"before":4.0,"frame":1,"from":0}, {"after":0.04000000000000001,"before":4.0,"frame":2,"from":2}, {"after":0.04000000000000001,"before":4.0,"frame":3,"from":4}, … 7 items] |
| `values` | [0.2, 0.0, -0.2, 0.0, … 12 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- a chart of `noise`
- a table of `steps` (["after", "before", "frame", "from"])
- a chart of `values`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.spectral-subtraction) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/spectral-subtraction) |
| CLI | `echo '{"floor":0.1,"frame":4,"over":1.0,"quiet":8,"samples":[2.0,0.0,-2.0,0.0,2.0,0.0,-2.0,0.0,12.0,10.0,-3.0,18.0]}' \| just capabilities invoke algoglyph.spectral-subtraction -` |
| Rhai | `spectral_subtraction(#{ … })` or `invoke("algoglyph.spectral-subtraction", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.spectral-subtraction/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_spectral-subtraction` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
