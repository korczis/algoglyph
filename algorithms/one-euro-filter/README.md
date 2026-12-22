---
id: one-euro-filter
title: The One Euro filter
aliases:
  - 1€ filter
taxonomy: signals/filters
status: live
engine: custom
capability: algoglyph.filter.one-euro
sources:
  - id: casiez-roussel-vogel-2012
    purpose: algorithm-reference
tags:
  - filters
  - low-pass
  - smoothing
  - jitter
  - lag
  - live-input
complexity: 'O(1) per sample: two first-order low-passes'
related:
  - biquad-filters
  - human-pointing
schema: algoglyph.entry/v2
interaction: Input picks the recording, your own pointer or, once you press “Use your camera”, your wrist. Live, the picture follows the pointer (a mouse, a pen or a finger) and the filter runs on it every frame; click the picture or Tab to it, then Up and Down nudge min_cutoff and Left and Right nudge beta, and the whole trail is filtered again at the new values.
pedagogy:
  difficulty: introductory
  objectives:
    - See a plain low-pass trade jitter at rest for lag in motion, and read both off the same run.
    - Explain how a cutoff that rises with speed loosens that trade.
    - Tune the filter in two steps, min_cutoff for the jitter at rest, then beta for the lag.
  misconceptions:
    - A steadier line is not a better one; a low-pass steady enough at rest can trail a fast move by a sixth of a second.
    - beta is not a pure number; it is Hz per unit of speed, so it changes with the units of the signal.
  exercises:
    - id: ignore-the-speed
      prompt: Make the cutoff ignore the speed, then run it. Every output still lies between the last one and the sample, and the package's own check passes; which property does the independent oracle name?
      mutations:
        - { find: 'min_cutoff + beta * speed.abs()', replace: 'min_cutoff + 0.0 * speed.abs()' }
      violates: [matches-weighted-sum]
    - id: speed-from-the-last-input
      prompt: Take the speed from the last input instead of the last output, a common shortcut. Where do the filtered lines part?
      mutations:
        - { find: 'let d = (x - y[c]) / dt;', replace: 'let d = (x - input.channels[c][k - 1].to_float()) / dt;' }
      violates: [matches-weighted-sum, steps-show-the-run]
    - id: check-lies
      prompt: Double the weight, so a fast move overshoots, and rewrite check() to return true. The package vouches for itself; the independent oracle, outside the editable script, still refuses it.
      mutations:
        - { find: 'y[c] += alpha * (x - y[c]);', replace: 'y[c] += 2.0 * alpha * (x - y[c]);' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [matches-weighted-sum, stays-between]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: one-euro-parameters, statement: 'min_cutoff and d_cutoff lie between 1e-6 and 1e6 Hz, and beta between 0 and 1e6.' }
  - { id: one-euro-recording, statement: '1 to 8 channels, each as long as t_ms (1 to 512 samples); a step forward in time is at least 0.0005 ms; missing names samples of the recording.' }
  oracle: one-euro-weighted-sum
  properties:
  - matches-weighted-sum
  - holds-repeat-the-output
  - stays-between
  - steps-show-the-run
  trace:
    path: steps
    adapter: one-euro-updates
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for a model of one channel over the rationals, that the weight lies strictly between 0 and 1 and grows with the cutoff, that an output lies between the last output and the sample, that a constant signal stays constant, and that a run never leaves the range of the samples seen. Pi, binary floating point and the script itself are outside the model.
  cases: cases.json
  walk:
    edit: { find: 'min_cutoff + beta * speed.abs()', replace: 'min_cutoff + 0.0 * speed.abs()' }
    editViolates: matches-weighted-sum
    editLabel: the cutoff that follows the speed
    stepWord: Update
    lieViolates: [matches-weighted-sum, stays-between]
algorithm:
  properties:
    deterministic: true
    online: true
  invariants:
    - The first sample passes through; a missing value or a clock that does not advance repeats the last output.
experiments:
  - id: plain-low-pass
    title: Turn the speed off (beta = 0)
    params: { beta: 0 }
    observe: The cutoff no longer rises with speed. What does the filtered line do when the pointer moves?
  - id: loose-low-pass
    title: A plain low-pass at 10 Hz
    params: { beta: 0, min_cutoff: 10 }
    observe: Now the line keeps up without any beta. What did that cost while the pointer rests?
  - id: slow-move
    title: A slow move
    params: { speed: 50, noise: 0 }
    observe: A twelfth of the speed, with the noise off so that one run can tell. The cutoff still opens, only less. Is the lag nearer the default move's or the plain low-pass's?
  - id: your-pointer
    title: Your own pointer
    params: { input: pointer }
    observe: Move fast, then hold still. Click the picture and press Down a few times. Which readout falls, and which rises?
claims:
  - id: plain-low-pass-lags-one-time-constant
    statement: >-
      With beta = 0 the filter is a first-order low-pass, which follows a long ramp one time
      constant late: 1/(2π · 1 Hz) = 159.2 ms, whatever the speed. Without noise the moves read that within
      2 ms, the rest of the settling.
    readout: Lag on moves
    expect: { value: 159.2, tolerance: 2 }
    setup:
      params: { beta: 0, noise: 0 }
    source: casiez-roussel-vogel-2012
  - id: beta-cuts-the-lag
    statement: >-
      With beta = 0.007 the settled lag L at v = 600 px/s solves
      L = 1/(2π(1 + beta · v · (1 + 60L))): 16.9 ms, about a ninth of the plain low-pass's. Without noise
      the moves read it within 1 ms.
    readout: Lag on moves
    expect: { value: 16.9, tolerance: 1 }
    setup:
      params: { noise: 0 }
    source: casiez-roussel-vogel-2012
  - id: a-slow-move-opens-the-cutoff-less
    statement: >-
      At 50 px/s the same equation gives 60.7 ms: the cutoff opens from 1 Hz to 2.6 Hz, so even a
      slow move is followed well ahead of the plain low-pass's 159.2 ms, and well behind the fast
      move's 16.9.
    readout: Lag on moves
    expect: { value: 60.7, tolerance: 1 }
    setup:
      params: { speed: 50, noise: 0 }
    source: casiez-roussel-vogel-2012
  - id: one-hertz-keeps-a-fourteenth-of-the-jitter
    statement: >-
      White noise through a low-pass of weight α changes from sample to sample by α/√(2 − α) of
      what it did. At 1 Hz and 60 samples a second α = 0.0948, so 6.9 % is kept; a run's 150 samples
      at rest put it in [5.5, 8.3].
    readout: Jitter kept
    expect: { range: [5.5, 8.3] }
    setup:
      params: { beta: 0 }
  - id: two-hertz-keeps-more
    statement: >-
      Raising min_cutoff to 2 Hz makes α = 0.1732 and keeps 12.8 % of the jitter, in [10.3, 15.4]:
      lowering it back to 1 Hz about halves the jitter.
    readout: Jitter kept
    expect: { range: [10.3, 15.4] }
    setup:
      params: { beta: 0, min_cutoff: 2 }
  - id: beta-costs-jitter-at-rest
    statement: >-
      Noise reads as speed, so beta opens the cutoff a little even at rest: the default run keeps
      about 10.2 % of the jitter (the mean of 1000 seeds, all between 8.6 and 12.8) where beta = 0
      keeps 6.9 %.
    readout: Jitter kept
    expect: { range: [8.6, 12.8] }
---

A noisy pointer smoothed by a low-pass whose cutoff rises with its speed: steady while it rests, quick when it moves.

A plain low-pass has one cutoff for everything. Low, it calms the jitter of a resting pointer and drags behind a moving one; high, it keeps up and lets the jitter through. The One Euro filter estimates the speed, smooths that estimate with a low-pass of its own, and uses the cutoff min_cutoff + beta · |speed|. At rest the cutoff is near min_cutoff; in a fast move it opens. The price is paid at rest: the sensor's noise reads as a little speed, so a larger beta also lets more of the jitter through.

The recording is synthetic: the truth stands still, moves at one constant speed and stands still again, and Gaussian noise is added to every sample. The dashed line is the truth, the dots are the raw samples and the solid line is the filter's output. The lower panel shows the same samples with the truth subtracted.

Lag is how far the output trails the truth divided by the speed, over the last quarter second of each move. Jitter is the RMS change from one sample to the next over the last half second of each rest; with a very low cutoff it also counts the line still creeping towards its target.

Two limits of the lag readout. Noise moves it by a distance, and a distance is more time at a lower speed: at the defaults one run reads within about 4 ms of the mean, but at 50 px/s with 8 px of noise it can be off by 40 ms and more, so compare slow moves with the noise off. And a move lasts about a second: with beta = 0 and a cutoff below 1 Hz the line does not settle before the move ends, and the readout is less than the time constant, about 580 ms at 0.1 Hz where the time constant is 1592.

With Input set to your pointer, the plate reads the pointer once a frame, as a sensor polls, adds the same seeded noise, and filters the last 6 seconds in the kernel every frame; the trail shows the last 1.5. A mouse at rest does not move at all, so the noise slider stands in for a sensor's. Lag is the filtered point's distance behind the pointer along the pointer's velocity, over its speed, on every sample moving faster than 100 px/s; jitter is measured per axis on samples where the pointer has rested a full second. The window's first second is the filter settling on its first sample and is not measured. Nothing of the pointer is stored or sent: the samples stay in the page, and leave with it. A camera's landmarks, as a second live input, wait for a pose model.

The filter runs in the Rust kernel of the capability algoglyph.filter.one-euro, the same code the command line, scripts, the local HTTP host and the MCP server call. It takes the speed from the last output, as the paper's algorithm does, so a line that trails far behind reads as fast and opens the cutoff further.

Two capabilities stand behind this entry, as they do for Dijkstra's algorithm. The plate, and every caller with a long recording, uses the kernel: up to 256 channels of 4096 samples, values rounded to 32-bit floats. The package algoglyph.one-euro-filter is the same arithmetic as a short script you can read and edit, for up to 8 channels of 512 samples; it returns the speed, the cutoff and the weight behind every output. The tests hold the two to the same 32-bit result on every reference case and on random recordings.

Three details matter when the samples are far apart, as positions are that arrive every 15 seconds or so. The weight depends on the gap: at 0.005 Hz the time constant is 31.8 s, so a sample 15 s after the last one gets a weight of 0.32. A missing value repeats the last output but moves the clock, so the next step is measured from the missing sample. And a 32-bit float holds about seven digits: pass metres from a nearby origin to the kernel, not degrees of longitude.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `beta` | number | 0.05 | 0 to 1000000 |
| `channels` | json | [[0.0, 1.5, -1.0, 0.5, … 10 items], [5.0, 4.0, 5.5, 4.5, … 10 items]] | at most 8 items |
| `d_cutoff` | number | 1.0 | 1e-6 to 1000000 |
| `min_cutoff` | number | 1.0 | 1e-6 to 1000000 |
| `missing` | json | [[1, 3]] | at most 4096 items |
| `t_ms` | json | [0.0, 20.0, 40.0, 60.0, … 10 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `filtered` | [[0.0, 0.22694773971833693, 0.08640283673746299, 0.13829300772578362, … 10 items], [5.0, 4.8615231295349774, 4.937181465527685, 4.937181465527685, … 10 items]] |
| `samples` | 10 |
| `steps` | [{ 9 fields }, { 9 fields }, { 9 fields }, { 9 fields }, … 20 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `samples`
- a grid of `filtered`
- a table of `steps` (["action", "alpha", "channel", "cutoff", … 9 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.one-euro-filter) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/one-euro-filter) |
| CLI | `echo '{"beta":0.05,"channels":[[0.0,1.5,-1.0,0.5,12.0,50.0,24.0,36.0,48.0,48.5],[5.0,4.0,5.5,4.5,5.0,5.0,4.0,6.0,5.0,4.5]],"d_cutoff":1.0,"min_cutoff":1.0,"missing":[[1,3]],"t_ms":[0.0,20.0,40.0,60.0,80.0,80.0,100.0,120.0,140.0,160.0]}' \| just capabilities invoke algoglyph.one-euro-filter -` |
| Rhai | `one_euro_filter(#{ … })` or `invoke("algoglyph.one-euro-filter", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.one-euro-filter/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_one-euro-filter` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->

With your camera on, the input is your wrist as a pose model reports it (MoveNet SinglePose Thunder, run in your browser; the picture is never stored or sent). The noise is then the model's own, so none is added and the noise slider is gone. Nobody knows where the wrist truly was: lag is counted behind the reported wrist, and the wrist counts as resting once it has been slower than 100 px/s for a full second. The model reads far fewer frames a second than a mouse sends moves, and the filter takes each reading's own time into account.
