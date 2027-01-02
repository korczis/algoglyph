---
# Derived by `node scripts/i18n.mjs --write` from algorithms/welch-psd (i18n/*.md, algorithm.rhai, contract.json), algorithms/welch-psd/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: welch-psd
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Welch's method

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/welch-psd?file=algorithms%2Fwelch-psd%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

How the power of a noisy signal is spread over the frequencies, read calmly: many short spectra, averaged.

## Motivation

A weak station, a machine's worn bearing, a slow swing in a bridge: all of them are a small hill in the spectrum
of something noisy. The hill can only be seen when the ground around it lies still. Averaging makes it lie still.

## How it works

The signal is cut into segments of `segment` samples, one starting `hop` samples after the other, so that they may overlap. Each is weighed by the window, which fades its ends, and transformed. The squared sizes of all the transforms are averaged and divided by the `rate` and by the window's energy; what comes out is power per hertz. Every frequency but the first and the last stands for itself and its mirror image below zero, and counts twice. One spectrum alone jumps about as much as it is high, however long it is; the mean of many does not. `density` holds the values from 0 to half the rate, `rate / segment` apart, and `power` their sum in the signal's own unit. `steps` holds for every segment where it starts, its own power and the place of its strongest frequency.

### Step by step

1. Cut the signal into segments, each starting a hop after the last.
2. Weigh every segment by the window and transform it.
3. Average the squared sizes of all the transforms.
4. Divide by the rate and by the window's energy, and count the mirror image below zero.

```math
P_k = \frac{2}{f_s \sum_n w_n^2} \cdot \frac{1}{K} \sum_{j=1}^{K} \lvert X_k^{(j)} \rvert^2
```

The density at the frequency k is the mean of the squared sizes over the K segments, over the rate and
the energy of the window w. The 2 counts the mirror image below zero, which the frequency zero and the
last one do not have.

## Assumptions

- samples holds 2 to 4096 numbers within ±1e6, at least one segment, and rate is from 0.001 to 1e10.
- segment is a power of two from 2 to 256, hop a whole number from a quarter of it to all of it, window hann or rect.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `hop` | integer | `2` | from 1, to 256 | from one segment's start to the next, from a quarter of a segment to a whole one |
| `rate` | number | `8` | from 0.001, to 10000000000 | samples in a second, 0.001 to 1e10 |
| `samples` | list of numbers | `[1, 1, 3, 1, … 8 items]` | at most 4096 items | the signal, 2 to 4096 values within ±1e6, at least one segment |
| `segment` | integer | `4` | from 2, to 256 | samples in a segment, a power of two from 2 to 256 |
| `window` | text | `"hann"` |  | hann, which fades the ends, or rect, which does not |

## Output

| Field | Type |
|---|---|
| `density` | list of numbers |
| `power` | number |
| `steps` | list of records (n, power, start, strongest) |

## Complexity

**O(n log s) for n samples in segments of s, for a fixed overlap**

Each segment costs its length times the logarithm of its length. Halving the hop doubles the segments and so
the work. The whole signal need never be held; one segment at a time is enough.

## Learning objectives

- Explain why a longer transform does not make a spectrum calmer.
- Weigh the length of the segments between a calm line and sharp peaks.
- Say what the overlap wins back that the window took away.

## Common misconceptions

- One transform of the whole signal is not the best spectrum of noise; its values stray by as much as they are high.
- Overlapping segments are not independent; twice as many do not calm twice as well.
- A density is not a power; a tone's height in it grows with the length of the segment, that of noise does not.

## Exercises

- **one-side-only** · Count every frequency once, without its mirror image, run it and read which properties the independent oracle names. Part of the power is lost.
- **check-lies** · Say that there is no power, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/welch-psd) and run the request below, three
segments of four samples at 8 samples in a second. The density is 0.458, 0.806 and 0.181 at 0, 2 and 4 hertz.
The places are 2 hertz apart, so the sum times 2 is the power, 2.889. Set `window` to `rect` and the power
is that of the plain segments.

```json input
{"samples":[1,1,3,1,0,-2,1,1],"rate":8,"segment":4,"hop":2,"window":"hann"}
```

## What the independent oracle checks

- `density-of-the-autocorrelation`: the density is the cosine sum of the segments' autocorrelation, over the rate, the window's energy and their count
- `power-of-the-segments`: every segment has the power of its weighted samples, its strongest frequency holds most of it, and power is their mean

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over any field, so for the real numbers too: that the script's reordering of the samples and its stages of butterflies give the plain sum over the samples at every frequency, for every segment length that is a power of two; that for real samples a frequency and its mirror image have the same size; that the first half with both ends, all but the ends counted twice, therefore holds the whole energy; and that for every hop, window and count of segments the density, summed over the frequencies, is the mean of the segments' energies under the window, each divided by the window's own. The segments start one hop apart, as many as fit. The sine and the cosine are not computed: it is assumed that the turning factors have length one, that each squared is the one before, and that the first two are 1 and -1. Every reference case, with segments of two or four samples, has the density stated. Nothing proves that the script's sines and cosines are such factors but for rounding, how much averaging calms the estimate, which frequency is called the strongest, or that the Rhai script computes this model.

## Teaching notes

Let every pupil throw a die ten times and draw how often each face came. The drawings all differ. Then average
the drawings of the whole class. Longer throwing by one pupil would do the same here; ask why it does not for a
spectrum.

## Accessibility

The IDE shows the trace as a table, one row per segment with its start, its power and the place of its strongest
frequency, and the density as a list, so nothing depends on colour. The Step slider moves through the segments
with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"hop":2,"rate":8,"samples":[1,1,3,1,0,-2,1,1],"segment":4,"window":"hann"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.welch-psd) · [its plate](https://korczis.github.io/algoglyph/#/p/welch-psd) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/welch-psd?file=algorithms%2Fwelch-psd%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"hop":2,"rate":8,"samples":[1,1,3,1,0,-2,1,1],"segment":4,"window":"hann"}' \| just capabilities invoke algoglyph.welch-psd -` |
| HTTP | `POST /capabilities/algoglyph.welch-psd/invoke` (`just capabilities http`) |
| MCP | `algoglyph_welch-psd` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:29e87d0da5c37b2135adcef2403ddead198ffb6a215b86b8bed99cc02547ec1d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/welch-psd/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:af6fac65f68be83cba11fab6868f2719d2795a03c705ff26d4532927a89f2d3a` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
