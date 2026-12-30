---
# Derived by `node scripts/i18n.mjs --write` from algorithms/one-euro-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/one-euro-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: one-euro-filter
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# The One Euro filter, step by step

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/one-euro-filter?file=algorithms%2Fone-euro-filter%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Smooth a recording of up to 8 channels with a low-pass whose cutoff rises with speed, and show for every sample the speed, the cutoff and the weight that made the output.

## Motivation

A measured position is never still: a pointer jitters, a camera's landmark trembles, a satellite fix
jumps by metres while its receiver lies on a table. One fixed low-pass has to choose between a calm
line at rest and a line that keeps up in motion. The One Euro filter lets the speed choose: it costs
a few operations a sample, needs no model of the motion, and is tuned by hand: `min_cutoff` first,
then `beta`.

## How it works

For a sample x a time dt after the last one, with y the last output: the speed (x − y)/dt goes through a low-pass at `d_cutoff`; the cutoff is `min_cutoff` + `beta`·|speed|; the output moves towards x by the weight α = 1/(1 + τ/dt), where τ = 1/(2π·cutoff) and dt is in seconds.

The first sample passes through (a missing one reads as 0). A sample listed in `missing`, as [channel, sample], and a sample whose time does not advance repeat the last output; a missing sample still moves the clock. `channels[c][k]` is channel c at `t_ms[k]`, and `filtered` has the same layout.

The arithmetic is that of the capability algoglyph.filter.one-euro, in 64-bit floats throughout: the kernel rounds values to 32-bit floats on the way in and out, takes 256 channels of 4096 samples, and takes a missing value as null.

### Step by step

1. The first sample passes through and starts the clock. A missing first sample reads as 0.
2. If time does not advance, repeat the last output. If the sample is missing, repeat it too, but move the clock.
3. Estimate the speed from the last output and smooth it with a low-pass at `d_cutoff`.
4. Open the cutoff by the size of that speed, `beta` times.
5. Turn the cutoff into a weight and move the output towards the sample by that share.

The weight is always above 0 and below 1, so the output lies between its last value and the sample.

```math
v = \frac{x - y}{\Delta t}, \qquad f_c = f_{\min} + \beta\,\lvert \hat{v} \rvert
```

The speed v is the way from the last output y to the sample x over the time between them. The cutoff is
`min_cutoff` plus `beta` times the size of the smoothed speed.

```math
\tau = \frac{1}{2 \pi f_c}, \qquad \alpha = \frac{\Delta t}{\Delta t + \tau}, \qquad y \leftarrow y + \alpha\,(x - y)
```

The cutoff gives the time constant τ, and the time since the last sample over itself plus τ is the
weight α. The output moves by the share α of the way to the sample.

## Assumptions

- min_cutoff and d_cutoff lie between 1e-6 and 1e6 Hz, and beta between 0 and 1e6.
- 1 to 8 channels, each as long as t_ms (1 to 512 samples); a step forward in time is at least 0.0005 ms; missing names samples of the recording.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `beta` | number | `0.05` | from 0, to 1000000 | how much the cutoff rises with speed, in Hz per (unit per second); 0 is a plain low-pass |
| `channels` | [array] | `[[0, 1.5, -1, 0.5, 12, 50, 24, 36, 48, 48.5], [5, 4, 5.5, 4.5, 5, 5, 4, 6, 5, 4.5]]` | at most 8 items | one list of values per channel, each as long as t_ms |
| `d_cutoff` | number | `1` | from 0.000001, to 1000000 | the cutoff of the speed's own low-pass, in Hz |
| `min_cutoff` | number | `1` | from 0.000001, to 1000000 | the cutoff at rest, in Hz: lower is steadier and later |
| `missing` | [array] | `[[1, 3]]` | at most 4096 items | the samples without a value, as [channel, sample] counted from 0; what stands there is not read |
| `t_ms` | list of numbers | `[0, 20, 40, 60, … 10 items]` | at most 512 items | each sample's time in milliseconds, at most 1e15 either side of 0; a step forward is at least 0.0005 ms |

## Output

| Field | Type |
|---|---|
| `filtered` | [array] |
| `samples` | integer |
| `steps` | list of records (action, alpha, channel, cutoff, dt, sample, speed, x, y) |

## Complexity

**O(1) per sample: two first-order low-passes**

Each sample of each channel costs the same small number of operations, and the only memory is the
last output, the filtered speed and one clock. That is why the filter suits a live input: the
thousandth sample is as cheap as the first. The package also records every step, so its result
grows with samples times channels; the kernel returns the outputs alone.

## Learning objectives

- See a plain low-pass trade jitter at rest for lag in motion, and read both off the same run.
- Explain how a cutoff that rises with speed loosens that trade.
- Tune the filter in two steps, min_cutoff for the jitter at rest, then beta for the lag.

## Common misconceptions

- A steadier line is not a better one; a low-pass steady enough at rest can trail a fast move by a sixth of a second.
- beta is not a pure number; it is Hz per unit of speed, so it changes with the units of the signal.

## Exercises

- **ignore-the-speed** · Make the cutoff ignore the speed, then run it. Every output still lies between the last one and the sample, so bounds alone do not notice; which property does the independent oracle name?
- **speed-from-the-last-input** · Take the speed from the last input instead of the last output, a common shortcut. Where do the filtered lines part?
- **check-lies** · Double the weight, so a fast move overshoots, and rewrite check() to return true. The package vouches for itself; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/one-euro-filter), choose
**Step** and run the request below, a position about every 15 seconds: rest, then a walk. Read the
weight of each update. Then set `beta` to 0 and run it again: how far behind is the last output now?

```json input
{"min_cutoff":0.005,"beta":0.0001,"d_cutoff":0.05,"t_ms":[0,15000,30200,44900,60000,75100,90000,105300],"channels":[[0,4,-3,2,21,42,60,82],[0,-5,2,1,9,22,30,41]],"missing":[]}
```

## What the independent oracle checks

- `matches-weighted-sum`: every output is the weighted sum of the samples accepted so far, with weights recomputed from the clock and the speed
- `holds-repeat-the-output`: the first sample passes through (0 when missing), and a missing sample or a clock that does not advance repeats the output exactly
- `stays-between`: a filtered output lies between the previous output and the sample, so it never leaves the range of the samples seen
- `steps-show-the-run`: steps has one row per sample and channel, in order, whose action, dt, speed, cutoff and weight recompute and whose y is the output

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a model of one channel over the rationals, that the weight lies strictly between 0 and 1 and grows with the cutoff, that an output lies between the last output and the sample, that a constant signal stays constant, and that a run never leaves the range of the samples seen. Pi, binary floating point and the script itself are outside the model.

## Teaching notes

Let learners tune by hand first: lower `min_cutoff` until the line is calm at rest, then raise `beta`
until it keeps up. Ask why `beta` must change when the same motion is given in millimetres. The first
exercise is worth a discussion: with the speed ignored, a check of the bounds alone would pass, because a
plain low-pass also moves between the last output and the sample; only recomputing the weights, as the
package's own check and the independent oracle do, notices. Lean proves the bounds for a model over the rationals, not for the script.

## Accessibility

The picture has one strip per channel: dots for the samples and a line for the output. A held sample
is a hollow dot, so nothing is said by colour alone. The caption under the picture gives the update as
text: channel, sample, what was done, cutoff, weight and output. `steps` holds the same rows as data,
for a screen reader or a table. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"beta":0.05,"channels":[[0,1.5,-1,0.5,12,50,24,36,48,48.5],[5,4,5.5,4.5,5,5,4,6,5,4.5]],"d_cutoff":1,"min_cutoff":1,"missing":[[1,3]],"t_ms":[0,20,40,60,80,80,100,120,140,160]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.one-euro-filter) · [its plate](https://korczis.github.io/algoglyph/#/p/one-euro-filter) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/one-euro-filter?file=algorithms%2Fone-euro-filter%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"beta":0.05,"channels":[[0,1.5,-1,0.5,12,50,24,36,48,48.5],[5,4,5.5,4.5,5,5,4,6,5,4.5]],"d_cutoff":1,"min_cutoff":1,"missing":[[1,3]],"t_ms":[0,20,40,60,80,80,100,120,140,160]}' \| just capabilities invoke algoglyph.one-euro-filter -` |
| HTTP | `POST /capabilities/algoglyph.one-euro-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_one-euro-filter` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:bb46099796c3175939077928070082a6b71b5aaa412e3313c1e908f6fc0e99af` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/one-euro-filter/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:d83b4932d129e27a1eddc679e702b1563c1061426ae8342fac5639f685ef9239` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
