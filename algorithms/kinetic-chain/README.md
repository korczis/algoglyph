---
id: kinetic-chain
title: The kinetic chain of a punch
aliases:
  - proximal-to-distal sequencing
  - summation of speed
  - hip–shoulder separation
  - whip effect
taxonomy: motion/striking
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: putnam-1993
    purpose: algorithm-reference
  - id: alexander-1991
    ref: 'why activating proximal muscles first can throw faster: they get time to do more work'
    purpose: algorithm-reference
  - id: hill-1938
    ref: 'the hyperbolic relation between a muscle''s force and its shortening speed'
    purpose: algorithm-reference
  - id: de-leva-1996
    ref: 'segment masses and centres of mass for the upper arm, forearm and hand'
    purpose: data
  - id: winter-biomechanics-2009
    ref: 'ch. 7 (three-dimensional kinematics and kinetics: linked-segment models) and ch. 6 (mechanical work and energy)'
    purpose: further-reading
tags:
  - human motion
  - biomechanics
  - kinetic chain
  - multibody dynamics
  - Lagrangian mechanics
  - Hill muscle model
  - RK4
  - punch
complexity: O(steps) a punch, each step a 4 × 4 linear solve, four times for RK4
interaction: The slider sets the delay between one joint's muscle switching on and the next one's, the select picks which end of the chain starts, and the second slider scales the hips' and trunk's torque (0 is an arm punch). Each change recomputes the punch; the chart then measures one punch a frame across every delay.
motivation: A coach says the punch starts in the feet and the hips, and a camera-based trainer times hips, shoulders and elbow to grade it. The plate is a small physical model in which that advice can be tested. The same muscles, switched on in a different order or at a different rhythm, throw a faster or a slower fist, and the model says why.
relations:
  - type: related_to
    target: double-pendulum
    reason: Both are planar linked chains whose equations of motion couple each link to every other through the cosine and sine of their angle differences; here muscles drive the links and stops hold them.
  - type: related_to
    target: joint-angle
    reason: The joint angles this model integrates are the angles a camera measures on an athlete; the timing it explores is read from them.
pedagogy:
  difficulty: advanced
  objectives:
    - Read a proximal-to-distal sequence from the segments' angular-speed curves, each peaking after the one before as the one before slows down.
    - Explain why the same muscles throw a faster fist when switched on in sequence, from the work each muscle has time to do before the elbow locks out.
    - Find the delay that maximises the fist's speed in the chart, and say why both shorter and longer delays lose.
    - Check a multibody simulation against the work–energy theorem, the work of every joint torque against the chain's kinetic energy.
  misconceptions:
    - Switching every muscle on at once does not add up every muscle's best; the elbow straightens in half the time and ends the punch while the strong hip and trunk muscles have done only a third of the work they do in sequence.
    - The hips do not pass their momentum outwards by being stopped; the stop at the end of their range takes 9.6 J into the ground. Putnam credits the distal segment's own motion with slowing the proximal one.
    - A later fist is not always a faster one; past the best delay the stops take out more than the extra time puts in.
  questions:
    - At a delay of 0 the fist reaches its target in about half the time. Where would a boxer trade speed for that?
    - Set the hip drive to 0. Which muscle does most of the work now, and why is the gain from timing so small?
    - In an elbow-first punch the hips stand still until the trunk's muscle switches on at 200 ms. What would have to act on them before that?
algorithm:
  paradigm: numerical-integration
  properties:
    deterministic: true
  invariants:
    - The work done by the joint torques, muscles and stops alike, equals the kinetic energy gained, up to the integrator's error.
  limitations:
    - The chain is planar and turns about vertical axes only; a real punch also extends the legs, lifts the shoulder and pronates the forearm.
    - Muscles are torque sources with an on-switch and Hill's concentric relation; there is no activation dynamics, no eccentric enhancement and no elastic tendon.
    - The pelvis and trunk turn about a fixed spine and are braked only by the stops at the ends of their range; nothing models the lead leg or the obliques stopping them.
    - The arm's masses follow de Leva's shares of a 75 kg man, 2.03 kg for the upper arm and 1.67 kg for the forearm and hand; the inertias of the pelvis and trunk, the torques and the joint speeds are round values chosen for this plate, not measurements, and the default delay is near the best one for them.
experiments:
  - id: all-at-once
    title: Everything at once
    params: { delay: 0 }
    observe: Every muscle switches on together. Watch which segment's curve peaks first, and compare the fist speed with the default's.
  - id: elbow-first
    title: Elbow first, hips last
    params: { order: distal }
    observe: The arm extends before the body turns. How much of the fist's speed is left?
  - id: arm-punch
    title: An arm punch
    params: { drive: 0 }
    observe: No hip or trunk muscle at all. The body still turns a little; what turns it?
  - id: too-slow
    title: A slow rhythm
    params: { delay: 200 }
    observe: The elbow locks out before its own muscle ever switches on. What straightens it, and where in the chart is this delay?
claims:
  - id: sequencing-is-faster
    statement: >-
      With a delay of 100 ms from hips to trunk to shoulder to elbow the fist leaves the elbow's
      lockout at 14.13 m/s, against 10.87 m/s with every muscle switched on at once: the same
      muscles, 30 % faster.
    readout: Gain from the timing
    expect: { range: [20, 35] }
  - id: peaks-in-order
    statement: >-
      At that delay the segments reach their fastest turn in proximal-to-distal order, hips at
      82 ms, trunk at 292, upper arm at 296 and forearm at 380. The trunk and upper arm are only
      4 ms apart, as good as together: at a delay of 90 ms they swap and 2 of the 3 pairs are in
      order.
    readout: Neighbours peaking in order
    expect: { value: 3 }
  - id: elbow-first-is-slow
    statement: >-
      Elbow first, hips last at the same delay, the elbow locks out at 224 ms, before the hips'
      muscle switches on at 300: the fist reaches only 6.12 m/s, 44 % slower than everything at
      once.
    readout: Fist speed at lockout
    expect: { value: 6.12, tolerance: 0.05 }
    setup:
      params: { order: distal }
  - id: too-slow-loses
    statement: >-
      At a delay of 200 ms the elbow locks out at 560 ms, before its own muscle switches on at 600.
      The hip and trunk muscles do 49 J, the range stops take 26 J back, and the fist reaches
      7.96 m/s, slower than everything at once.
    readout: Gain from the timing
    expect: { below: 0 }
    setup:
      params: { delay: 200 }
  - id: arm-punch-is-slower
    statement: >-
      Without hip and trunk torque the arm alone throws the fist at 8.23 m/s, 42 % less than the
      whole chain's 14.13.
    readout: Fist speed at lockout
    expect: { value: 8.23, tolerance: 0.05 }
    setup:
      params: { drive: 0 }
  - id: sequence-gives-the-body-time
    statement: >-
      In sequence the hip and trunk muscles do 80.6 J (51.1 and 29.5) before the elbow locks out at
      396 ms; the shoulder and elbow muscles do 13.9 J.
    readout: Work by hip and trunk muscles
    expect: { value: 80.6, tolerance: 0.5 }
  - id: at-once-cuts-the-body-short
    statement: >-
      All at once the elbow locks out at 190 ms and the same hip and trunk muscles have done only
      27.9 J (21.1 and 6.8), although the shoulder and elbow muscles do more, 24.5 J.
    readout: Work by hip and trunk muscles
    expect: { value: 27.9, tolerance: 0.5 }
    setup:
      params: { delay: 0 }
  - id: energy-is-accounted-for
    statement: >-
      The work every joint torque has done, muscles and range stops alike, equals the kinetic energy
      the chain has gained: at the defaults they differ by 0.0001 J of 80.4 J. Across the sliders,
      hips first or elbow first, the difference stays under 0.2 % of the work.
    readout: Energy balance, work − kinetic energy
    expect: { number: 2, below: 0.05 }
---

A straight punch as a chain of four bodies seen from above (pelvis, trunk, upper arm, forearm and fist), each joint turned by a muscle that switches on at its own moment. Switched on from the hips outwards with the right rhythm, the same muscles throw the fist 30 % faster than all at once; in the wrong order, or at the wrong rhythm, they throw it slower.

The model is a planar linked chain. The pelvis and the trunk turn about the spine, the trunk carrying the shoulder 20 cm from it; the upper arm turns at the shoulder and the forearm with the fist at the elbow. Its equations of motion come from the chain's kinetic energy: every link's acceleration depends on every other's through the cosine of their angle difference, and every link's speed pushes on the others through the sine. They are integrated with the fourth-order Runge–Kutta method at half a millisecond until the elbow is straight, the moment of impact, and the run is replayed in slow motion.

Each joint has a muscle torque. It switches on over 50 ms at its onset, and it falls with the joint's own speed after Hill's hyperbola: full at rest, a sixth of it at half its top speed, none at the top speed. Each joint also has a range; past its end a stiff, damped stop holds it. The elbow's lockout ends the punch, so whatever delays it gives every other muscle more time to work.

That time is where the gain comes from, and the readout of each muscle's work shows it. All at once, the hip, trunk, shoulder and elbow muscles do 21.1, 6.8, 13.4 and 11.1 J before the elbow locks out at 190 ms. With 100 ms between them they do 51.1, 29.5, 12.3 and 1.6 J before 396 ms: the elbow's muscle does almost nothing, the arm is flung out by the body, and the hips and trunk do nearly three times the work. This is the explanation Alexander gives for his simple models of throwing. Hill's relation is not the cause: with every joint's top speed a thousand times higher, which removes it, the best delay moves to 70 ms and still gains 54 %. Nor are the stops: at the default delay they take 14.0 J out, 9.6 J of it at the hips and into the ground, and pass nothing outwards.

On the left is the chain from above, the target ahead of the fist; the fist's path thickens where it is faster. On the right the upper strip shows each segment's angular speed in its own colour, with a dot at its peak and a dashed line at each muscle's onset; the lower strip shows the fist's speed, beside the dashed speed of the same punch with every muscle switched on at once. The chart measures the fist's speed at lockout for every delay from 0 to 200 ms, hips first and elbow first, one punch a frame.

The readouts are measured on the run: the fist's speed at the lockout (interpolated to the moment the elbow straightens), the same with every muscle at once and the gain between them, the time to lockout, when each segment turned fastest and how many neighbouring pairs peaked in proximal-to-distal order, the widest angle between the hips and the shoulders, and the energy balance: the work all joint torques have done minus the kinetic energy the chain has gained, which the laws of motion make zero and the integrator keeps under 0.2 % everywhere on the sliders. The work is also split by muscle, with the range stops' share apart.

What to take from it, and what not. The best delay is an interior one, flat from about 90 to 110 ms: shorter, and the elbow locks out before the hips and trunk have done their work; longer, and the stops at the ends of the hips' and trunk's range take more out than the extra time puts in. The faster punch is also a later one, about twice the time to lockout here, which is the trade a boxer makes between power and being seen coming. The numbers are the model's, not an athlete's: the arm's masses follow de Leva's segment table for a 75 kg man, but the torques, top speeds and trunk inertias are round values chosen for this plate, and the trunk is braked only by its range, which is why it peaks late, almost with the upper arm. A camera-based trainer reading hips, shoulders and elbow from landmarks can measure the same sequence on an athlete, the order and the gaps between the peaks; it cannot measure the torques.

The model has no randomness, so the seed changes nothing: the same settings give the same punch.
