---
id: rep-counting
title: Counting repetitions with hysteresis
aliases:
  - Schmitt trigger
  - rep counter
  - push-up counter
  - two-threshold state machine
taxonomy: motion/tracking
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: schmitt-1938
    purpose: history
  - id: winter-biomechanics-2009
    ref: 'ch. 2 (noise on measured kinematics and its smoothing)'
    purpose: further-reading
tags:
  - human motion
  - hysteresis
  - Schmitt trigger
  - state machine
  - event detection
  - debouncing
  - seeded
complexity: O(1) a sample, one comparison or two and a state
interaction: The sliders move the trigger's two lines, the naive counter's one line, the noise on the angle, the smoothing and the frames lost; the toggle adds two shallow repetitions to the set. Drag a line on the strip to move it. Every change starts the set again.
motivation: A camera-based trainer counts push-ups, squats and curls by watching one joint angle go down and come back up. A single threshold counts the noise every time the angle crosses it slowly; two thresholds and a state, the circuit Otto Schmitt built from valves in 1938, count each repetition once. The plate puts the two side by side on the same samples.
relations:
  - type: uses
    target: joint-angle
    reason: The counter reads the elbow angle that plate measures from three landmarks, with the noise that plate explains.
pedagogy:
  difficulty: introductory
  prerequisites:
    - joint-angle
  objectives:
    - Explain why one threshold crossed by a noisy signal fires several times, and why two thresholds and a state fire once.
    - Choose the width of the band between the two lines from the noise on the signal, and see the trigger chatter again when the band is narrower than the noise.
    - Tell a full repetition from a partial one with the trigger's state, without a third threshold doing the counting.
    - Weigh smoothing against hysteresis, the delay one adds against the delay the other does not.
  misconceptions:
    - Smoothing does not fix a single threshold; it makes the extra counts rarer and every count later.
    - Hysteresis does not delay a count by the band's width in time; it counts when the angle reaches the upper line, which a lockout reaches anyway.
    - A wider band is not always safer; a band wider than a shallow athlete's range of motion counts none of their repetitions.
  questions:
    - At the defaults the naive counter counts more than twice as many repetitions as were done. Where on the strip do its extra triangles sit, and why there?
    - Narrow the band to two degrees. How wide must it be, against the noise's 4°, before the trigger is exact again?
    - With the shallow repetitions included, which counter is right about them, and what would you change to count them?
algorithm:
  properties:
    deterministic: true
    online: true
  invariants:
    - The trigger counts a repetition only on a move from down to up, so two counts are always separated by a visit below the lower line.
    - Between the two lines the trigger keeps its state, whatever the samples do there.
  limitations:
    - The trigger cannot tell a repetition from a noise excursion wider than its band; a band narrower than about four noise deviations still chatters.
    - Lost frames repeat the last angle reported; a burst lost across the bottom can hide a repetition from both counters.
experiments:
  - id: smoothed
    title: Smooth the naive counter
    params: { ema: 0.5 }
    observe: The exponential moving average a push-up counter often applies. Does the naive count reach the true one? What happens to the trigger's delay?
  - id: narrow-band
    title: A band of two degrees
    params: { up: 126, down: 124 }
    observe: Two lines almost on top of each other are one line again. Count the numbered circles against the repetitions done.
  - id: no-noise
    title: Perfect landmarks
    params: { noise: 0 }
    observe: Without noise the naive counter is wrong only about the shallow repetitions. Which of its triangles are they?
  - id: lost-frames
    title: A tracker that loses the arm
    params: { dropouts: 20 }
    observe: A fifth of the frames repeat the last angle, in bursts. Which counter cares?
claims:
  - id: trigger-is-exact
    statement: >-
      At the defaults (lines at 150° and 100°, 4° of noise, no smoothing) the trigger counts the 6
      full repetitions done, every one and nothing else, at the claim's seed and at seeds 1 to 11.
    readout: Schmitt trigger count
    expect: { value: 6 }
    setup:
      seeds: [4242, 1, 2, 3]
  - id: naive-chatters
    statement: >-
      On the same samples the single line at 125° counts every fall through it, and a 4° noise on
      an angle that falls about 5° a frame through the line crosses it more than once: the run
      counts 15 where 6 were done (seeds 1 to 11 count 10 to 18).
    readout: Naive count
    expect: { range: [10, 18] }
  - id: naive-counts-shallow-reps
    statement: >-
      Without noise the single line counts each fall through 125° once, so it is wrong only about
      the 2 shallow repetitions, which turn back at about 118°: 8 counts for 6 full repetitions.
    readout: Naive count
    expect: { value: 8 }
    setup:
      params: { noise: 0 }
  - id: trigger-flags-the-partials
    statement: >-
      The trigger flags the 2 shallow repetitions apart: each left the upper line, dipped below
      130° and came back without reaching the lower line.
    readout: Partial repetitions flagged
    expect: { value: 2 }
    setup:
      params: { noise: 0 }
  - id: a-narrow-band-chatters
    statement: >-
      Two lines 2° apart, at 126° and 124°, are one line again for a 4° noise. The two shallow
      repetitions cross so narrow a band, so without noise the trigger counts 8; the noise makes it
      9 (over 1000 seeds 8 to 18, 12 on average).
    readout: Schmitt trigger count
    expect: { above: 8 }
    setup:
      params: { up: 126, down: 124 }
  - id: smoothing-is-not-enough
    statement: >-
      An exponential moving average of weight 0.5 calms the single line but does not cure it:
      without noise it counts 8, the 6 full repetitions and the 2 shallow ones, and with 4° of
      noise 9 (over 1000 seeds 8 to 15, 9.3 on average), while the trigger on the same smoothed
      angle counts 6 at all 1000.
    readout: Naive count
    expect: { range: [9, 15] }
    setup:
      params: { ema: 0.5 }
---

Push-ups counted from the elbow angle a camera reports, by two counters reading the same samples: one that counts every fall through a single line, and a Schmitt trigger, two lines and a state, that counts each repetition once however much the angle wobbles.

A repetition is the angle going down and coming back up. The simplest counter watches one line, here 125°, and counts every time the angle falls through it. On a clean signal that works. On a real one it does not: the elbow angle from three landmarks carries a few degrees of noise, and while the arm is passing the line slowly the noise carries the angle back and forth across it, so one descent counts two or three times. Smoothing the angle first makes the extra counts rarer, but it does not make them impossible, and it delays every count.

The Schmitt trigger has two lines and remembers which side it was last on. It starts once the arms are locked out (the angle at or above the upper line, 150° by default) and is then UP. Falling to the lower line (100°) makes it DOWN, and only coming back up to the upper line makes it UP again, which is when it counts. Between the lines it keeps its state, whatever the samples do there, so noise smaller than the band can never make it count twice. A dip that leaves the upper line, goes below 130° and comes back without reaching the lower line is a partial repetition: flagged, not counted.

On the strip, the light dots are the samples as the tracker reports them (a hollow ring is a lost frame, which repeats the last angle reported), the thin dashed line is the true angle and the thick line is the angle the counters read, after the smoothing. The shaded band lies between the trigger's two lines; the dashed line in the warning colour is the naive counter's single line. Each numbered circle above the strip is one count of the trigger, each triangle below it one count of the naive counter. The two circles beside the strip are the trigger's states, the current one filled. The chart sweeps the noise from 0° to 12° with the rest of the settings as they are and plots what each counter counts against the full repetitions done.

The band should be wider than the noise can swing in one pass: about four noise deviations between the lines is the point where the chatter disappears in this plate's runs. It must also be narrower than the movement: a lower line deeper than the athlete goes counts nothing, which is what the shallow repetitions show. The upper and lower lines are also where the meaning sits. With 150° and 100°, a count means the arms locked out and went down to a bend of 100° on the way, the same two thresholds a push-up counter judges depth and lockout with; any other definition of a repetition is a different pair of lines.

The count delay is measured from the true bottom of each repetition to the frame where the trigger counts it. It is long, most of a second, because the trigger waits for the lockout, and that is deliberate: a repetition that does not lock out is not finished. Smoothing adds its own lag on top of it. The set is synthetic and seeded: eight repetitions of 1.6 to 2.4 seconds sampled at 30 frames a second, two of them shallow when the toggle is on, Gaussian noise on every frame, and lost frames in bursts of five.
