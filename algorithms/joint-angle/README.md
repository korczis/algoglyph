---
id: joint-angle
title: A joint angle from three noisy landmarks
aliases:
  - elbow angle
  - angle from pose landmarks
  - error propagation of an angle
taxonomy: motion/kinematics
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: winter-biomechanics-2009
    ref: 'ch. 2 (signal processing: noise in marker coordinates) and ch. 3 (kinematics: joint angles from segment directions)'
    purpose: algorithm-reference
  - id: bazarevsky-2020-blazepose
    ref: 'the 33 body landmarks a single camera tracks'
    purpose: further-reading
tags:
  - human motion
  - pose estimation
  - joint angle
  - error propagation
  - foreshortening
  - landmarks
  - seeded
complexity: O(1) a frame, one atan2 of a cross and a dot product
interaction: The sliders set the elbow's angle, the noise on every landmark, the two limb lengths as the picture shows them and how far the arm is turned from the camera; drag on the arm to bend it. Every change starts a new run of 600 frames. Or press “Use your camera” and bend your own elbow; the camera stays on until you stop it, leave the plate or hide the tab.
motivation: A camera-based trainer judges an elbow, a knee or a hip by the angle between three tracked points, and every rule it applies (a locked-out arm, a deep push-up) is a threshold on that angle. The plate shows how much a few pixels of landmark noise move it, why a straight arm never reads straight, and why the picture's angle is not the joint's when the body turns.
relations:
  - type: related_to
    target: one-euro-filter
    reason: The angle's frame-to-frame spread measured here is the jitter that filter is tuned against; the filter smooths each landmark before the angle is taken.
pedagogy:
  difficulty: introductory
  objectives:
    - Compute the angle at a joint from three points with atan2 of the cross and the dot product, and say why that form stays accurate near 0° and 180° where acos does not.
    - Predict the spread of a measured angle from the landmark noise and the limb lengths with first-order error propagation, and check it against the histogram.
    - Explain why a straight arm reads a few degrees short of 180° on average, and size a lockout threshold with that bias in mind.
    - Tell landmark noise from foreshortening, the error that no amount of filtering removes.
  misconceptions:
    - A noisy angle is not noisy around the true value at every angle; at 180° the noise can only bend the arm, so the mean reads low.
    - The angle in the picture is not the joint's angle; a body turned from the camera foreshortens every limb that does not lie along the turn's axis.
    - The spread is not set by the noise alone; it is the noise divided by the limb lengths, so the same noise costs twice as much on an athlete twice as far away.
  questions:
    - At the defaults the spread is about 4°. What landmark noise would keep it under 1° at the same limb lengths?
    - Why does the bias at 180° not shrink when you take more frames?
    - Turn the arm 60° from the camera at an elbow angle of 120°. Which way does the picture's angle move, and why does a straight arm not move at all?
algorithm:
  properties:
    deterministic: true
    online: true
  preconditions:
    - The three landmarks are distinct; an angle at a point that coincides with a neighbour is undefined.
  invariants:
    - Each frame's angle lies in [0°, 180°]; the sign of the bend is not measured, only its size.
  limitations:
    - First-order propagation assumes the noise is small against the limb lengths and the angle away from 0° and 180°; near the ends the measured spread falls below the prediction because the angle folds back.
    - The noise is independent, isotropic and Gaussian on each landmark; a real tracker's errors are correlated between neighbouring landmarks and between frames.
experiments:
  - id: locked-out
    title: A straight arm
    params: { angle: 180 }
    observe: The elbow is exactly straight, yet the mean reads about 176°. Where does the histogram's left tail come from, and why is there no right tail?
  - id: far-away
    title: The same noise, an athlete twice as far away
    params: { upper: 60, fore: 55 }
    observe: The limbs are half as long in the picture. Compare the spread with the default run's.
  - id: turned
    title: Turned from the camera
    params: { angle: 120, turn: 60, noise: 0 }
    observe: No noise at all, and still the picture reads an angle far from 120°. Drag the arm and watch which angles the turn changes most.
  - id: clean
    title: Perfect landmarks
    params: { noise: 0 }
    observe: Every frame reads the same angle. The rest of the plate is what a few pixels of noise add.
claims:
  - id: spread-matches-propagation
    statement: >-
      At the defaults (90°, 4 px of noise, limbs of 120 and 110 px) error propagation predicts a
      spread of 4 px · √(1/120² + 1/110² + 162.8²/(120² · 110²)) = 4.00°, and the 600 frames read
      a spread within a tenth of it (3.75° at the claim's seed; seeds 1 to 40 read 3.80 to 4.19).
    readout: Spread, measured
    expect: { range: [3.6, 4.4] }
  - id: prediction-at-defaults
    statement: >-
      The predicted spread at the defaults is 4.00°, from the picture's limb lengths and the
      shoulder–wrist distance alone.
    readout: Spread, predicted
    expect: { value: 4.0, tolerance: 0.005 }
  - id: half-the-length-twice-the-spread
    statement: >-
      Halving both limbs in the picture (60 and 55 px) doubles the predicted spread to 8.00°: the
      error is the noise over the length, so a far-away athlete reads twice as noisy.
    readout: Spread, predicted
    expect: { value: 8.0, tolerance: 0.01 }
    setup:
      params: { upper: 60, fore: 55 }
  - id: straight-arm-reads-bent
    statement: >-
      A straight arm cannot read straighter than 180°, so the noise only ever bends it: with a
      linearised spread of 4.89° the folded mean sits 4.89 · √(2/π) = 3.90° low, and the run's
      bias reads −4.07° (seeds 1 to 40 read −3.68 to −4.12).
    readout: Bias
    expect: { range: [-4.4, -3.4] }
    setup:
      params: { angle: 180 }
  - id: straight-arm-spread-folds
    statement: >-
      Folded at 180°, the angles spread less than the linearised 4.89°: a folded normal has
      4.89 · √(1 − 2/π) = 2.95°, and the run reads 2.88°.
    readout: Spread, measured
    expect: { range: [2.6, 3.3] }
    setup:
      params: { angle: 180 }
  - id: turn-foreshortens
    statement: >-
      With no noise at all, an elbow of 120° on an arm turned 60° from the camera reads 84.74° in
      the picture: the turn halves every horizontal distance, and the picture's angle is the
      angle between the halved limbs.
    readout: Angle in the picture
    expect: { value: 84.74, tolerance: 0.01 }
    setup:
      params: { angle: 120, turn: 60, noise: 0 }
---

The angle at an elbow measured, frame after frame, from three tracked landmarks that each carry a few pixels of noise: what the noise does to the angle, why a straight arm never reads straight, and why a body turned from the camera reads a different angle altogether.

A pose tracker gives a trainer points, not angles. The angle at the elbow is the angle between two directions, elbow to shoulder and elbow to wrist, and the plate computes it the robust way: atan2 of the length of their cross product and their dot product. That form is as accurate at 179° as at 90°, where acos of a normalised dot product loses half its digits. The result lies between 0° and 180°: it says how far the joint bends, not which way.

On the left is the arm. The dashed lines are where the limbs truly are in the picture; the dots are the landmarks the tracker reported over the last frames, each pulled away from the truth by Gaussian noise of the chosen size in x and in y; the solid arm and its arc are the current frame and the angle it reads. On the right is the histogram of every angle read so far. The upright line in the foreground colour is the elbow's true angle, the thicker one in the palette colour is the mean of what was read, and the dashed curve is the normal distribution that error propagation predicts around the picture's angle.

The prediction is first-order error propagation. A landmark moved sideways by a small distance turns its limb by that distance over the limb's length, so noise σ on each of the three points spreads the angle by σ · √(1/a² + 1/c² + b²/(a²c²)) radians, where a and c are the two limbs and b the distance from shoulder to wrist, all as the picture shows them. The middle landmark moves both limbs at once, and its share, b/(a·c), is the largest of the three once the elbow opens past about 60°. Two consequences are worth remembering: the spread grows with the noise and shrinks with the limb lengths, so an athlete standing twice as far from the camera reads twice as noisy at the same pixel noise; and the spread is larger for a straight arm (b at its longest) than for a bent one.

At 180° the prediction stops describing the readings, because the angle cannot pass 180°. Noise that would straighten the arm further bends it the other way, so the readings fold back: their mean sits about 0.8 of the linearised spread below 180° and their spread shrinks to six tenths of it. A trainer that waits for an elbow to read 180° before it counts a locked-out arm will wait for ever; a threshold a few spreads below 180° (the 150° to 165° that push-up and punch counters use) is what the bias asks for. More frames make the mean steadier but never remove the bias: it is a property of the measurement, not of the sample size.

The turn is a different kind of error. Turning the arm's plane about the picture's vertical axis multiplies every horizontal distance by the cosine of the turn and leaves vertical ones alone, so the picture shows the angle between two squashed limbs. It is systematic: the same in every frame, unaffected by the noise slider, and no filter on the landmarks can remove it. How much it matters depends on the elbow and on where the limbs point. Three points on a line stay on a line, so a straight arm reads 180° however far it turns. With the upper arm as drawn here, 20° above the horizontal, a turn of 60° leaves elbows of 20° and 40° within about 3°, but reads 64.3° for 90° and 84.7° for 120°. A trainer can only correct it with depth, from a second camera, a 3D landmark model or a pose that keeps the joint facing the lens.

Each run draws 600 frames, about 20 seconds of a 30 frames-a-second camera, from the plate's seed: the same seed and settings give the same frames. The landmarks' noise here is independent from point to point and frame to frame; a real tracker's errors are correlated from frame to frame, which makes them harder to smooth away: averaging neighbouring frames removes less of an error they share.

Your own elbow. Pressing “Use your camera” downloads a pose model, MoveNet SinglePose Thunder by Google, from this site and runs it in your browser. It reports the shoulder, elbow and wrist in the camera's picture, and the plate takes the angle from them with the same atan2. The picture is never stored or sent, and no point enters a link. There is no true angle here to compare with, so the plate shows the lowest of the three points' scores instead, and no angle at all when that score is under 0.3, the threshold the model's own card recommends. What the turned arm above showed holds for you too: the number is the angle in the picture, not the joint's, and it is not a medical measurement. Show the arm from the side, or your head, trunk and arms. On ten video clips of real people seen from the side, half of the model's angles were within 4.0° of angles marked by hand and nine tenths within 10.5° (docs/evidence/movenet-arm-trial.md).
