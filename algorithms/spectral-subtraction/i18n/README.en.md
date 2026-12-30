---
# Derived by `node scripts/i18n.mjs --write` from algorithms/spectral-subtraction (i18n/*.md, algorithm.rhai, contract.json), algorithms/spectral-subtraction/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: spectral-subtraction
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Spectral subtraction

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction?file=algorithms%2Fspectral-subtraction%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Listen to the noise alone for a moment, then take its strength away from every frequency.

## Motivation

A fan, a tape's hiss, an engine: such noise stays the same while a voice comes and goes. It can be learnt in a
pause and taken away from everything that follows.

## How it works

The signal is read in frames of `frame` samples, each half a frame after the last, under a window that rises and falls; an FFT turns each into its frequencies. The frames that lie in the first `quiet` samples hold noise alone: the mean of their magnitudes is `noise`. Then every frequency of every frame is made weaker by `over` times that mean, but never below `floor` of what it was, and keeps its phase. The frames are turned back and the halves that overlap are added; the windows of two neighbours add up to one, so with `over` at 0 the signal comes back. `values` is the cleaned signal. `steps` holds, for every frame, where it starts, its energy under the window and what is left of that.

### Step by step

1. Cut the signal into frames that overlap by half, fade each in and out, and transform it.
2. Take the mean magnitude of every frequency over the frames in which nobody speaks.
3. Weaken every frequency of every frame by that mean, but never below the floor, and keep its phase.
4. Transform back and add the halves that overlap.

```math
G_k = \max \left( \beta, 1 - \gamma\,\frac{N_k}{\lvert X_k \rvert} \right)
```

The gain G of a frequency is one less the share of its magnitude that is noise, taken γ times (`over`),
but never below the floor β. Here N is the mean magnitude of the noise.

## Assumptions

- samples holds 4 to 2048 numbers within ±1e6, and the first quiet of them, at least one frame, are noise alone.
- frame is a power of two from 4 to 256, over is from 0 to 10 and floor from 0 to 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `floor` | number | `0.1` | from 0, to 1 | the share of a frequency that is always left, 0 to 1 |
| `frame` | integer | `4` | from 4, to 256 | the length of a frame, a power of two from 4 to 256 |
| `over` | number | `1` | from 0, to 10 | how many times the noise is taken away, 0 to 10 |
| `quiet` | integer | `8` | from 4, to 2048 | how many samples at the start are noise alone, at least one frame |
| `samples` | list of numbers | `[2, 0, -2, 0, … 12 items]` | at most 2048 items | the signal, 4 to 2048 values within ±1e6; it starts with noise alone |

## Output

| Field | Type |
|---|---|
| `noise` | list of numbers |
| `steps` | list of records (after, before, frame, from) |
| `values` | list of numbers |

## Complexity

**O(n log f) for n samples in frames of f**

Every sample lies in two frames, and each frame goes through a transform there and back. So a sample costs about
four times the logarithm of the frame's length, however long the recording is.

## Learning objectives

- Explain why the noise is learnt where nobody speaks.
- Say why frames under a window that overlap by half give the signal back when nothing is taken.
- Weigh the noise that stays against the voice that goes.

## Common misconceptions

- Taking the mean of the noise once does not remove it; its magnitude varies around the mean, and what stands above it stays.
- The phase is not cleaned; every frequency keeps the phase of the noisy signal.
- Taking more is not always better; past a point more of the voice is lost than of the noise.

## Exercises

- **no-floor** · Let a frequency fall below nothing by taking the floor away, run it and read which properties the independent oracle names. Frequencies weaker than the noise come back turned over.
- **check-lies** · Say of every frame that nothing was taken from it, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction) and run the request
below. The first eight samples are a steady hum, and every frequency of it has magnitude 2. With over at 1 and
no floor, nothing is left of its first six values, and the loud ones after it come through a little weaker.

```json input
{"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18,4,12,0,14],"frame":4,"quiet":8,"over":1,"floor":0}
```

## What the independent oracle checks

- `noise-from-the-quiet-start`: noise is the mean magnitude of every frequency over the frames within the quiet start
- `values-less-the-noise`: every value is what the two frames over it give once the noise is taken from their frequencies
- `energy-of-every-frame`: the frames lie half a frame apart, each with its energy before and after

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model of the whole run over any ordered field, so for the real numbers too, that it returns as many values as there are samples; that with over at 0 it gives every signal back exactly, for every frame length that is a power of two and every length of signal; that whatever noise it finds no frequency is weakened below the floor and none made stronger, and where the floor is not reached what is left of a size is the size less the noise taken over times; that a signal which nowhere stands out of the noise found comes out as the floor's share of itself, every sample of it, as a single click does that is its own noise; that the noise is the mean size of the plain sums over the frames of the quiet start; that a frequency and its mirror image are multiplied by one number, so that their phase stays; that what a frame gives back has no more energy than the frame had under its window; that the transform by butterflies is the plain sum and the backward one undoes it; that before is the energy of the frame; and that every reference case, with frames of four, has the noise and the values stated. The turning factors, the window and the size of a complex number are given to the model with the properties they need. Nothing proves that the script's sines, cosines and roots are such numbers but for rounding, what is left of a signal that stands out of the noise at some frequencies only, that a voice survives, how much is left of random noise, or that the Rhai script computes this model.

## Teaching notes

Record a fan and then a sentence beside it. Let the class choose how often the noise is taken and vote on what
sounds best. The measured error and the vote need not agree, which is worth a talk.

## Accessibility

The IDE shows the trace as a table, one row per frame with its start and its energy before and after, so nothing
depends on colour. The Step slider moves through the frames with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"floor":0.1,"frame":4,"over":1,"quiet":8,"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.spectral-subtraction) · [its plate](https://korczis.github.io/algoglyph/#/p/spectral-subtraction) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction?file=algorithms%2Fspectral-subtraction%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"floor":0.1,"frame":4,"over":1,"quiet":8,"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18]}' \| just capabilities invoke algoglyph.spectral-subtraction -` |
| HTTP | `POST /capabilities/algoglyph.spectral-subtraction/invoke` (`just capabilities http`) |
| MCP | `algoglyph_spectral-subtraction` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:6bdd0a0126a56464ca98233b841619e12c88b569d69917380fd1acf704c83d89` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/spectral-subtraction/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:cb1bb3d697ce727f40dfcf0e27ded454c39cd180e23bbb8b94c472eacf785acd` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
