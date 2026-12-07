---
id: reaction-time
title: Reaction time through a camera
aliases:
  - Hick's law
  - Hick–Hyman law
  - choice reaction time
  - punch onset detection
  - detector latency
taxonomy: motion/grading
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: hick-1952
    purpose: algorithm-reference
  - id: hyman-1953
    purpose: algorithm-reference
  - id: flash-hogan-1985
    ref: 'the minimum-jerk profile of the punch'
    purpose: data
tags:
  - human motion
  - Hick's law
  - reaction time
  - minimum jerk
  - event detection
  - hysteresis
  - sampling latency
  - linear regression
  - seeded
complexity: O(samples) a trial, one comparison a sample; the fit is O(trials)
interaction: The sliders set the athlete (Hick's intercept and slope, the spread from trial to trial, how long a punch takes), the camera (frame rate, noise on the speed) and the detector (its on and off lines). Drag either line on the strip to move it. Every change runs the session again; each trial is drawn as it happens and lands on Hick's plot when it is done.
motivation: A reaction drill on a camera-based trainer lights one of several targets and times the punch. What it times is not the reaction but the moment a detector decides a punch has begun, and that decision comes late by an amount that depends on the detector's threshold, the camera's frame rate and how fast the athlete punches. The plate draws the session from a known Hick's law, so it can show what survives the detector (the slope) and what does not (the intercept).
relations:
  - type: related_to
    target: human-pointing
    reason: Both move a hand on the minimum-jerk profile; that plate times the movement by Fitts' law, this one the decision before it by Hick's law.
  - type: related_to
    target: rep-counting
    reason: The punch detector is the same idea as the repetition counter, an on line, an off line and a state, applied to a speed instead of an angle.
  - type: related_to
    target: landmark-filters
    reason: Smoothing the landmarks adds its own lag on top of the detector's; that plate measures it.
pedagogy:
  difficulty: intermediate
  prerequisites:
    - rep-counting
  objectives:
    - State Hick's law, reaction = a + b·log2(N + 1), and read its two constants off a plot of measured reactions.
    - Derive the latency of a threshold detector on a minimum-jerk punch from the profile, and add the half frame that sampling costs on average.
    - Explain why a constant latency leaves the fitted slope alone and moves the intercept by itself.
    - Trade the detector's on line between latency, misses and false firings.
  misconceptions:
    - A lower on line is not simply better; under noise it fires on the wait before the cue, and every false firing is a reaction that never happened.
    - A faster camera does not remove the latency; it removes only the sampling's share of it, half a frame, while the threshold's share stays.
    - The fitted intercept is not the athlete's simple reaction; with log2(N + 1) a single cue is already one bit, so the simple reaction is a + b, and the measurement adds its latency to both.
  questions:
    - The firing's latency is about 88 ms for this model's 250 ms punch at 30 frames a second. How much of it is the threshold and how much the frame rate? Check by switching to 240 frames a second.
    - Make the punch take 400 ms. Why does the detector miss some punches and catch others, though none of them reaches 2.5 m/s?
    - Back-dating removes most of the latency. Why does it not remove all of it, and what would?
algorithm:
  paradigm: simulation
  properties:
    deterministic: true
    online: true
  invariants:
    - The detector fires at most once between two visits under the off line, and never within the refractory time of its last firing.
    - Without noise a firing comes after the punch's true start by the time the profile takes to reach the on line, plus less than one frame.
  limitations:
    - The minimum-jerk profile was found in reaching movements; that a punch follows it is this plate's assumption, and the latency depends on it.
    - The athlete is a model; real reaction times are skewed to the right, and the spread grows with the mean.
    - Back-dating to the off line assumes the speed leaves the rest cleanly; a tracker whose noise at rest reaches the off line back-dates to noise.
    - Hick's law holds for choices that are equally likely and practised; with practice the slope falls, which the plate does not model.
experiments:
  - id: fast-camera
    title: A camera at 240 frames a second
    params: { fps: '240', noise: 0, spread: 0 }
    observe: Nothing but the sampling disturbs the measurement. Compare the fitted slope with the true one, and the latency with the threshold's share alone.
  - id: slow-punch
    title: A punch of 400 ms
    params: { punch_ms: 400 }
    observe: The profile now peaks at 2.34 m/s, under the on line. Count the misses, and look at the trials the detector does catch.
  - id: hair-trigger
    title: A hair trigger on a noisy tracker
    params: { noise: 1.2, on: 1 }
    observe: The detector fires on the wait before the cue. What does Hick's plot make of the reactions it measures?
  - id: no-choice-cost
    title: Choices that cost nothing
    params: { b: 0 }
    observe: The athlete reacts as fast to eight targets as to one. Does the fitted slope say so?
claims:
  - id: slope-survives
    statement: >-
      At the defaults the line fitted to the 40 measured reactions has a slope of 137.7 ms a bit
      against the true 150; over 1000 seeds it averages 149.7 with a standard deviation of 8. The spread of 40 ms from trial to
      trial, not the detector, is what moves it.
    readout: Hick slope fitted
    expect: { range: [120, 180] }
  - id: firing-latency
    statement: >-
      The detector fires about 88 ms after this model's 250 ms, 3.75 m/s punch truly begins: the
      profile takes 71.5 ms to reach 2.5 m/s, and a camera at 30 frames a second adds half a
      frame, 16.7 ms. The claim's seed averages 85.6 ms over its 40 trials; 1000 seeds average
      88.4, from 82 to 94. Noise does not bring it forward on average (88.1 without it).
    readout: Detector latency, firing
    expect: { range: [80, 92] }
  - id: back-dating-helps
    statement: >-
      Back-dated to the last frame under the off line, the same firings are 13.9 ms late (16 over
      1000 seeds): the profile reaches 0.8 m/s 33.3 ms into the punch, and the last frame under it lies half a
      frame earlier on average.
    readout: Detector latency, back-dated
    expect: { range: [8, 22] }
  - id: intercept-carries-the-latency
    statement: >-
      The intercept fitted to the firings sits 71 ms above the one fitted to the back-dated
      frames (310 ms against 239, the true one 200): a constant latency moves the line, not its
      slope.
    readout: Hick intercept fitted, firing
    expect: { against: 'Hick intercept fitted, back-dated', above: 50 }
  - id: sampling-only
    statement: >-
      At 240 frames a second with no noise and no spread, the fitted slope is the true one within
      a fraction of a millisecond, 150.2 ms a bit.
    readout: Hick slope fitted
    expect: { value: 150, tolerance: 1 }
    setup:
      params: { fps: '240', noise: 0, spread: 0 }
  - id: sampling-only-latency
    statement: >-
      There the latency is the threshold's share and half a frame at 240 frames a second: 71.5 ms
      plus 2.1 ms, measured 73.4 ms.
    readout: Detector latency, firing
    expect: { value: 73.6, tolerance: 0.5 }
    setup:
      params: { fps: '240', noise: 0, spread: 0 }
  - id: slow-punch-missed
    statement: >-
      A punch of 400 ms peaks at 2.34 m/s, under the on line: 17 of the 40 punches are missed,
      and the 23 caught are caught only because the noise lifts a frame over the line, one of them
      on the way back. Over 1000 seeds 10 to 27 are missed.
    readout: Punches missed
    expect: { above: 5 }
    setup:
      params: { punch_ms: 400 }
  - id: hair-trigger-fires-early
    statement: >-
      An on line at 1 m/s on a tracker with 1.2 m/s of noise fires 193 times before a punch has
      begun (183 to 212 over 200 seeds), and the fitted slope collapses to −13.8 ms a bit (about 0
      on average).
    readout: False firings
    expect: { above: 20 }
    setup:
      params: { noise: 1.2, on: 1 }
  - id: faster-camera-less-latency
    statement: >-
      At 120 frames a second the firing's latency falls to 74.7 ms: the sampling's half frame
      shrinks to 4.2 ms, the threshold's 71.5 ms stays.
    readout: Detector latency, firing
    expect: { below: 80 }
    setup:
      params: { fps: '120' }
---

A choice-reaction drill as a camera-based trainer runs it: one of N targets lights, the athlete punches, and a detector watching the wrist's speed decides when the punch began. The session is drawn from a known Hick's law, so the plate can say how much of what the trainer measures is the athlete and how much is the measurement.

Hick's law says that the time to choose among N equally likely responses grows with the information in the choice: reaction = a + b·log2(N + 1), the +1 counting the possibility that no cue comes. Hyman showed that the time follows the information itself, also when the cues are not equally likely. Here a is 200 ms and b is 150 ms a bit by default, round values; a single cue is one bit in this form, so the simple reaction is a + b = 350 ms, not 200; each trial draws its reaction from that line with a Gaussian spread of 40 ms, never shorter than 100 ms. The session runs 10 trials at each of 1, 2, 4 and 8 choices, in a seeded random order, the cue after a wait of 0.5 to 1 s.

When the reaction is over the punch begins: the wrist travels 0.5 m on the minimum-jerk profile that Flash and Hogan found in reaching movements, in 250 ms, peaking at 1.875 times its mean speed, 3.75 m/s. It holds for 100 ms and comes back more slowly, in 500 ms, peaking at 1.875 m/s. The camera samples the speed at its frame rate, on a clock of its own (the first frame falls anywhere in the first interval), and adds Gaussian noise; a tracker reports the size of a speed, so the noise folds to positive values at rest.

The detector is the usual one: an on line, an off line and a state. Armed, it fires at the first frame at or above the on line, provided its refractory time of 200 ms since the last firing has passed, and re-arms when the speed falls to the off line. The trial's reaction is the time from the cue to the first firing after it. A second estimate back-dates each firing to the last frame at or under the off line before it, where the punch left the rest.

The top strip draws the trial in progress: the cue, the punch's true start (dashed, in the warm colour), the camera's samples, the two lines, the firing (filled) and its back-dated frame (ring), and the latency of each against the true start. The lamps above it are the choices in play; the cued one lights when the cue comes. Hick's plot on the right (below on a phone) gets one filled dot for each trial's reaction by firing and one ring by back-dating; the dashed line is the law the session was drawn from, the solid line the least-squares fit to the firings, the dashed grey line the fit to the back-dated frames. The chart sweeps the on line from 0.5 to 3.5 m/s and plots the firing's latency, the back-dated latency and how far the fitted intercept lands from the true one.

What the numbers say. The latency of a threshold detector on a known profile has a closed form: the minimum-jerk speed is (D/T)·30u²(1 − u)², so it reaches a line v when u(1 − u) = √(v·T / (30·D)), the smaller root. For 2.5 m/s that is 71.5 ms into a 250 ms punch. Sampling adds a uniform delay between none and one frame, half a frame on average, 16.7 ms at 30 frames a second. The latency is the same at every number of choices, so it cancels in the slope and lands whole in the intercept: a trainer that reports the fitted slope reports the athlete, and one that reports the simple reaction reports the athlete plus the latency. That is about 88 ms for this model's 250 ms, 3.75 m/s punch at 30 frames a second; it is 46 ms when the extension takes 150 ms and 160 ms when it takes 350, so no single correction fits every athlete. Back-dating cuts the latency to the time the profile takes to reach the off line, less half a frame, about 16 ms here. The fitted intercept is less certain than that: it carries the 16 ms as a bias, and a fit to 40 trials scatters it by a standard deviation of 18 ms, so only 40 % of 1000 seeds land within 15 ms of the true one.

The on line is a trade. Lower, it fires sooner, but a noisy tracker reaches it at rest and the detector fires on the wait before the cue, which ruins the fit. Higher, it fires later, and above a slow punch's peak it misses the punch unless noise happens to lift a frame over it. A faster camera removes only the sampling's share of the latency. The session is synthetic and seeded: the same seed and settings give the same reactions, the same camera phases and the same noise.
