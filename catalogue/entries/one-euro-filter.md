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
complexity: 'O(1) per sample: two first-order low-passes'
related:
  - biquad-filters
  - human-pointing
schema: algoglyph.entry/v2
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
    params: { speed: 50 }
    observe: At this speed beta adds little to the cutoff. Does the filter still keep up?
claims:
  - id: plain-low-pass-lags-one-time-constant
    statement: >-
      With beta = 0 the filter is a first-order low-pass, which follows a ramp one time constant
      late: 1/(2π · 1 Hz) = 159.2 ms, whatever the speed. Without noise the moves read that within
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
---

A noisy pointer smoothed by a low-pass whose cutoff rises with its speed: steady while it rests, quick when it moves.

A plain low-pass has one cutoff for everything. Low, it calms the jitter of a resting pointer and drags behind a moving one; high, it keeps up and lets the jitter through. The One Euro filter estimates the speed, smooths that estimate with a low-pass of its own, and uses the cutoff min_cutoff + beta · |speed|. At rest the cutoff is near min_cutoff; in a fast move it opens.

The recording is synthetic: the truth stands still, moves at one constant speed and stands still again, and Gaussian noise is added to every sample. The dashed line is the truth, the dots are the raw samples and the solid line is the filter's output. The lower panel shows the same samples with the truth subtracted.

Lag is how far the output trails the truth divided by the speed, over the last quarter second of each move. Jitter is the RMS change from one sample to the next over the last half second of each rest; with a very low cutoff it also counts the line still creeping towards its target.

The filter runs in the Rust kernel of the capability algoglyph.filter.one-euro, the same code the command line, scripts, the local HTTP host and the MCP server call. It takes the speed from the last output, as the paper's algorithm does, so a line that trails far behind reads as fast and opens the cutoff further.
