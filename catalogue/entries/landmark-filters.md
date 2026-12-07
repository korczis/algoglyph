---
id: landmark-filters
title: Filtering a tracked landmark, compared
aliases:
  - landmark smoothing
  - EMA vs One Euro vs Kalman
  - jitter and lag
  - pose smoothing
taxonomy: motion/tracking
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: casiez-roussel-vogel-2012
    purpose: algorithm-reference
  - id: kalman-1960
    purpose: algorithm-reference
  - id: winter-biomechanics-2009
    ref: 'ch. 2 (smoothing and differentiating noisy kinematic data, and what it does to velocities)'
    purpose: further-reading
  - id: flash-hogan-1985
    ref: 'the minimum-jerk profile each synthetic jab follows'
    purpose: data
tags:
  - human motion
  - filters
  - smoothing
  - jitter
  - lag
  - Kalman filter
  - One Euro filter
  - exponential moving average
  - comparison
  - seeded
complexity: O(1) a sample for each filter; the chart reruns each one over the recording for every setting it sweeps
interaction: The sliders set the landmark noise and each filter's own setting (the moving average's weight, the One Euro filter's cutoff at rest and speed coefficient, the Kalman filter's process noise); the select brings one filter to the front. Every change re-filters the same recording and re-sweeps the chart.
motivation: Every camera-based trainer smooths its landmarks before it measures anything, and the choice decides whether a punch's speed is read right. The plate runs the three filters such trainers use on one recording of jabs and measures each on what matters for that use, the jitter at rest, the lag on the way out and the peak speed, so the trade-off is read from numbers rather than from a picture.
relations:
  - type: uses
    target: one-euro-filter
    reason: Its One Euro line is that plate's filter, the same Rust kernel of the capability algoglyph.filter.one-euro, asked through the same wasm module.
  - type: compares_with
    target: biquad-filters
    reason: A biquad is a fixed linear low-pass like the moving average here; the adaptive filters trade its one cutoff for one that follows the motion.
  - type: related_to
    target: joint-angle
    reason: The jitter filtered here is that plate's landmark noise; a joint angle is only as steady as the landmarks it is taken from.
pedagogy:
  difficulty: intermediate
  prerequisites:
    - one-euro-filter
  objectives:
    - Measure a filter by three numbers that pull against each other, jitter kept at rest, lag on a move and the share of the peak speed it reports, and say which one a given use needs.
    - Predict a moving average's jitter and lag from its weight alone, α/√(2 − α) and (1 − α)/α samples, and check both against the run.
    - Explain why an adaptive filter (One Euro) and a model-based one (Kalman) sit below the moving average's frontier, each for its own reason.
    - Read a lag-against-jitter chart as a frontier, and compare filters at equal jitter rather than at their default settings.
  misconceptions:
    - A smoother line is not a better measurement; at the same jitter as the One Euro filter the moving average lags a jab by three times as long and reports half its speed.
    - A filter's lag is not one number; on a jab it depends on how the wrist accelerated before the crossing, so a steady ramp's (1 − α)/α samples overstates it.
    - The Kalman filter is not automatically best; its process noise is a setting like any other, and the default here keeps more jitter than the One Euro filter to lag far less.
  questions:
    - Drag the moving average's weight until it keeps as much jitter as the One Euro filter. What does it lose?
    - Lower the Kalman filter's process noise to the bottom of its slider. It still keeps more jitter than the One Euro filter; what has happened to its lag?
    - Why does the raw signal report more than all of the peak speed?
algorithm:
  properties:
    deterministic: true
    online: true
  invariants:
    - Every filter sees the same raw samples, causally, one at a time; none looks ahead.
  limitations:
    - The motion is one-dimensional and synthetic; a real wrist moves in three dimensions and its noise is correlated from frame to frame.
    - The Kalman filter is told the true noise variance; a real one must estimate it, and a wrong value moves it along its frontier.
    - Peak speed is read frame to frame at 30 frames a second, so even a perfect signal reports a little less than the true peak, and noise adds to it.
experiments:
  - id: equal-jitter
    title: The moving average at the One Euro filter's jitter
    params: { alpha: 0.2 }
    observe: Both now keep about a sixth of the raw jitter. Compare their lags and the speed each reports.
  - id: clean
    title: No noise at all
    params: { noise: 0 }
    observe: Nothing to smooth, yet the moving average and the One Euro filter still lag. Which filter does not, and why?
  - id: kalman-calm
    title: A calmer Kalman filter
    params: { kalman_q: 3 }
    observe: Lower process noise tells the filter the wrist barely accelerates. Watch the speed strip at the start of each jab.
  - id: noisy-camera
    title: A noisy camera
    params: { noise: 4 }
    observe: The raw speed strip is now mostly noise. Which filter's peak speed would you trust?
claims:
  - id: ema-keeps-its-closed-form-jitter
    statement: >-
      A moving average of weight 0.5 keeps α/√(2 − α) = 40.8 % of white noise's frame-to-frame
      change; over the run’s rests it keeps 41.5 % (seeds 1 to 10 keep 39 to 45).
    readout: Moving average (EMA)
    expect: { number: 2, range: [35, 47] }
  - id: ema-lags-about-a-frame
    statement: >-
      On a steady ramp a weight of 0.5 lags (1 − α)/α = 1 frame, 33.3 ms; a jab crosses half its
      extension at its fastest after accelerating, and the run reads 26.8 ms there (25 to 28.4 over
      seeds 1 to 10).
    readout: Moving average (EMA)
    expect: { range: [23, 31] }
  - id: one-euro-is-steady-and-quick
    statement: >-
      The One Euro filter at its defaults keeps 16.0 % of the jitter and reports 99.6 % of each
      jab's peak speed (90 to 100 over seeds 1 to 10): steady at rest, open on the move.
    readout: One Euro filter
    expect: { number: 3, above: 85 }
  - id: equal-jitter-ema-lags-far-more
    statement: >-
      At a weight of 0.2 the moving average keeps as little jitter as the One Euro filter, 15.5 %,
      but lags 92.4 ms, 66 ms more than the One Euro filter's 26.0 (more than 60 ms more at seeds
      1 to 10).
    readout: Moving average (EMA)
    expect: { against: One Euro filter, above: 50 }
    setup:
      params: { alpha: 0.2 }
  - id: equal-jitter-ema-loses-speed
    statement: >-
      At that weight the moving average reports 47.6 % of the jabs' peak speed (41 to 50 over seeds
      1 to 10): a trainer reading speed from it would halve every punch.
    readout: Moving average (EMA)
    expect: { number: 3, range: [38, 55] }
    setup:
      params: { alpha: 0.2 }
  - id: raw-has-no-lag
    statement: >-
      Without noise the raw samples cross half extension within a millisecond of the truth: the
      frames are taken where the truth is, and the profile is almost straight at its middle.
    readout: Raw samples
    expect: { value: 0, tolerance: 1 }
    setup:
      params: { noise: 0 }
  - id: kalman-follows-a-clean-jab
    statement: >-
      Told the noise is almost nothing, the constant-velocity Kalman filter trusts every sample and
      follows the clean jabs with no lag, where the moving average still lags 27.3 ms.
    readout: Kalman filter
    expect: { value: 0, tolerance: 1 }
    setup:
      params: { noise: 0 }
---

One recording of jabs, as a camera tracks the wrist, cleaned four ways side by side (the raw samples, an exponential moving average, the One Euro filter and a constant-velocity Kalman filter) and each measured on what a trainer needs: how still it holds at rest, how late it follows a punch, and how much of the punch's speed it reports.

The recording is synthetic and seeded: six jabs, each pushing the wrist 40 to 60 cm forward in 0.15 to 0.25 s on a minimum-jerk profile, holding for a tenth of a second and pulling back, with one to two seconds of rest between them. The camera samples it at 30 frames a second and adds Gaussian noise of the chosen size to every frame. A jab at that rate is only five to eight frames long, which is why the choice of filter decides whether its speed is read right.

The upper strip is the wrist's forward position, the lower one its speed taken frame to frame (the difference of two frames times 30). The thin dashed line is the truth, the dots are the raw samples, the thin solid line is the moving average, the thick solid line is the One Euro filter and the dashed coloured line is the Kalman filter. The select brings one of them to the front and dims the others; the readouts do not change with it.

Each filter's readout holds three numbers. The lag is how much later than the truth the filter crosses half of each jab's extension on the way out, interpolated between frames and averaged over the jabs; a filter so heavy that it never gets there (the moving average at a weight of 0.05) has no lag to report, and the readout says in how many jabs it did. The jitter kept is the root mean square of the frame-to-frame change over the last half second of each rest, as a share of the raw samples' own. The peak speed is the fastest frame-to-frame speed during each jab as a share of the jab's true peak, 1.875 times its mean speed for a minimum-jerk move. The raw samples report more than all of it: the noise adds its own speed.

The moving average moves its output a fixed fraction α of the way to each new sample. Its trade is fixed by that one number: it keeps α/√(2 − α) of the jitter and trails a steady ramp by (1 − α)/α samples, so making it calmer always makes it later. The One Euro filter is a moving average whose weight follows the speed, through a cutoff min_cutoff + beta · |speed| (its own plate explains it); at rest it is calm, in a jab it opens. The Kalman filter models the wrist as moving at a constant speed shaken by random accelerations of size q, and weighs each sample against that prediction with the noise variance it is told; because it carries a speed, it predicts where a jab is going and need not trail it.

The chart reruns each filter over the same recording with its own setting swept (the moving average's weight from 0.1 to 1, the One Euro filter's beta from 0 to 0.16 at the current cutoff, the Kalman filter's process noise from 10² to 10⁷) and plots the lag against the jitter kept. Each sweep is a frontier: a filter whose curve lies lower lags less for the same steadiness. Compare filters along a vertical line, at equal jitter, not at their defaults; that is where the moving average's cost shows.

The comparison is a bespoke plate rather than one of the collection's comparison labs, which race the kernels of one engine on a shared input and measure how their work grows; here the work is the same for every filter, and what differs is the error each one makes. The One Euro line is computed by the Rust kernel of the capability algoglyph.filter.one-euro, the same code the One Euro plate, the command line and the local HTTP and MCP hosts call; it answers in single precision. The moving average and the Kalman filter are written beside the plate and are tested against their closed forms and a matrix implementation.

Common mistakes this plate guards against: tuning a filter by eye on a resting landmark (any filter looks good there), judging lag on a slow movement (it grows with the jitter a slow move tolerates), and reading speed from a heavily smoothed position. A trainer that needs speed should either filter lightly and differentiate a model (as the Kalman filter does) or use an adaptive cutoff (as the One Euro filter does).
