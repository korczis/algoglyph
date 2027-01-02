---
id: welch-psd
title: Welch's method
taxonomy: signals/spectral-estimation
status: live
engine: signal
capability: algoglyph.dsp.spectrum
schema: algoglyph.entry/v2
sources:
  - id: welch-1967
    ref: 'The averaged, windowed and overlapped periodogram, and the formula for how far its values stray'
    purpose: algorithm-reference
tags:
  - psd
  - periodogram
  - overlap
  - spectrum
complexity: O(n log s) for n samples in segments of s, for a fixed overlap
interaction: Shorten the segments and the strong line grows calm but its peaks grow wide. Turn on the overlap and it calms down further at no cost in sharpness. The faint line behind is the same signal, not averaged.
motivation: The spectrum of a noisy signal looks like grass, and a longer recording only gives more blades of it. A receiver that has to tell a weak station from the noise needs the height of the lawn. Averaging many short spectra gives it.
bounds:
  model: butterflies for n samples in m segments of s
  best: m · (s / 2) · log2 s
  worst: m · (s / 2) · log2 s
relations:
  - type: related_to
    target: fft-butterfly
    reason: Every segment goes through this transform.
  - type: related_to
    target: window-leakage
    reason: Shows what the faded ends of a segment are for.
  - type: related_to
    target: stft-spectrogram
    reason: The same segments, kept side by side over time instead of averaged.
pedagogy:
  difficulty: intermediate
  objectives:
    - Explain why a longer transform does not make a spectrum calmer.
    - Weigh the length of the segments between a calm line and sharp peaks.
    - Say what the overlap wins back that the window took away.
  misconceptions:
    - One transform of the whole signal is not the best spectrum of noise; its values stray by as much as they are high.
    - Overlapping segments are not independent; twice as many do not calm twice as well.
    - A density is not a power; a tone's height in it grows with the length of the segment, that of noise does not.
  exercises:
  - id: one-side-only
    prompt: Count every frequency once, without its mirror image, run it and read which properties the independent oracle names. Part of the power is lost.
    input: { samples: [1, 1, 3, 1, 0, -2, 1, 1], rate: 8, segment: 4, hop: 2, window: hann }
    mutations:
    - { find: 'v *= 2.0;', replace: 'v *= 1.0;' }
    violates: [density-of-the-autocorrelation, power-of-the-segments]
  - id: check-lies
    prompt: Say that there is no power, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { samples: [1, 1, 3, 1, 0, -2, 1, 1], rate: 8, segment: 4, hop: 2, window: hann }
    mutations:
    - { find: 'power: power, steps: steps }', replace: 'power: 0.0, steps: steps }' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [power-of-the-segments]
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The signal is at least one segment long.
  invariants:
    - The density added up over the frequencies is the mean power of the weighted segments.
  limitations:
    - Samples after the last whole segment are not used.
    - Two tones closer than about two places of a segment melt into one.
    - A signal that changes while it is averaged gives the mean of what it was.
experiments:
  - id: short-segments
    title: Short segments of the signal
    params: { segment: '64' }
    observe: The line is calmest, and the tones have become hills.
  - id: long-segments
    title: Long segments without overlap
    params: { segment: '1024', overlap: '1' }
    observe: The tones are needles again, and only eight segments are left to calm the noise.
  - id: no-window
    title: Without fading
    params: { window: rect }
    observe: The strong tone leaks far to both sides and lifts the floor.
claims:
  - id: strays-as-welch-says
    statement: The values of the averaged spectrum stray from their mean by as much as Welch's formula says, within half a per cent of the mean.
    readout: A value strays by (measured)
    expect: { against: By Welch’s formula, tolerance: 0.5 }
  - id: density-of-white-noise
    statement: Noise of power one has the density two over half the rate, within a fiftieth.
    readout: Mean density of the noise
    expect: { value: 2, tolerance: 0.02 }
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: signal-of-a-segment, statement: 'samples holds 2 to 4096 numbers within ±1e6, at least one segment, and rate is from 0.001 to 1e10.' }
  - { id: segment-hop-and-window, statement: 'segment is a power of two from 2 to 256, hop a whole number from a quarter of it to all of it, window hann or rect.' }
  oracle: autocorrelation-of-the-segments
  properties:
  - density-of-the-autocorrelation
  - power-of-the-segments
  trace:
    path: steps
    adapter: averaged-segments
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model over any field, so for the real numbers too: that the script's reordering of the samples and its stages of butterflies give the plain sum over the samples at every frequency, for every segment length that is a power of two; that for real samples a frequency and its mirror image have the same size; that the first half with both ends, all but the ends counted twice, therefore holds the whole energy; and that for every hop, window and count of segments the density, summed over the frequencies, is the mean of the segments' energies under the window, each divided by the window's own. The segments start one hop apart, as many as fit. The sine and the cosine are not computed: it is assumed that the turning factors have length one, that each squared is the one before, and that the first two are 1 and -1. Every reference case, with segments of two or four samples, has the density stated. Nothing proves that the script's sines and cosines are such factors but for rounding, how much averaging calms the estimate, which frequency is called the strongest, or that the Rhai script computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.WelchPsd
      title: Welch's method, the reference cases stated to Lean
      statement: 'Answers {depth} {hop} {count} {rate} {halves} {samples} {nums} {dens}'
      proof: 'by unfold Answers; decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'v *= 2.0;', replace: 'v *= 1.0;' }
    editViolates: density-of-the-autocorrelation
    editLabel: the share of the mirror image
    stepWord: Segment
    lieViolates: [power-of-the-segments]
---

Take the spectrum of a minute of noise and it is all spikes. Take an hour, and there are sixty times as many, just as high. The transform spends everything the longer recording gives on finer places, and nothing on certainty.

**Cut and average.** In 1967 Peter Welch gave the recipe that nearly every spectrum analyser follows. Cut the signal into segments, take the spectrum of each, and average the squares. The places are coarser, by the count of segments. In return each value is a mean of many, and strays less by about the root of that count.

**Faded ends.** A segment starts and stops abruptly, and that alone smears a strong tone over all frequencies. The window fades both ends to nothing. The energy it takes away is known, and divided out.

**Overlap.** What the window fades is nearly lost to the average. If the next segment starts half way, the samples at one's faded end stand in the middle of the other. With the Hann window, an overlap of a half brings nearly all of it back.

**Per hertz.** Divided by the rate and by the window's energy the result is a density: power for every hertz. Added up over all frequencies it gives the power of the weighted segments, on average. Samples left over at the end, too few for a segment, count nowhere. That the transform loses nothing of what it is given is what Lean proves here.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `hop` | integer | 2 | 1 to 256 |
| `rate` | number | 8.0 | 0.001 to 10000000000.0 |
| `samples` | json | [1.0, 1.0, 3.0, 1.0, … 8 items] | at most 4096 items |
| `segment` | integer | 4 | 2 to 256 |
| `window` | string | "hann" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `density` | [0.4583333333333333, 0.8055555555555556, 0.18055555555555555] |
| `power` | 2.888888888888889 |
| `steps` | [{"n":0,"power":6.333333333333333,"start":0,"strongest":1}, {"n":1,"power":0.8333333333333336,"start":2,"strongest":1}, {"n":2,"power":1.5,"start":4,"strongest":1}] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `power`
- a chart of `density`
- a table of `steps` (["n", "power", "start", "strongest"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.welch-psd) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/welch-psd) |
| CLI | `echo '{"hop":2,"rate":8.0,"samples":[1.0,1.0,3.0,1.0,0.0,-2.0,1.0,1.0],"segment":4,"window":"hann"}' \| just capabilities invoke algoglyph.welch-psd -` |
| Rhai | `welch_psd(#{ … })` or `invoke("algoglyph.welch-psd", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.welch-psd/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_welch-psd` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
