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
interaction: Input picks the recording or your own pointer. Live, the picture follows the pointer (a mouse, a pen or a finger) and the filter runs on it every frame; click the picture or Tab to it, then Up and Down nudge min_cutoff and Left and Right nudge beta, and the whole trail is filtered again at the new values.
pedagogy:
  difficulty: introductory
  objectives:
    - See a plain low-pass trade jitter at rest for lag in motion, and read both off the same run.
    - Explain how a cutoff that rises with speed loosens that trade.
    - Tune the filter in two steps, min_cutoff for the jitter at rest, then beta for the lag.
  misconceptions:
    - A steadier line is not a better one; a low-pass steady enough at rest can trail a fast move by a sixth of a second.
    - beta is not a pure number; it is Hz per unit of speed, so it changes with the units of the signal.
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
