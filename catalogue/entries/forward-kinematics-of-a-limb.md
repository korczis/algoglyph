---
id: forward-kinematics-of-a-limb
title: Forward kinematics of a limb
aliases:
  - forward kinematics
  - planar two-link arm
  - wrist position from joint angles
schema: algoglyph.entry/v2
taxonomy: motion/kinematics
status: live
engine: custom
sources:
  - id: craig-robotics-1986
    ref: 'homogeneous rotate-translate transforms and the forward kinematics of a serial chain of links'
    purpose: algorithm-reference
  - id: winter-biomechanics-2009
    ref: 'ch. 3 (kinematics: segment angles and linked segments)'
    purpose: further-reading
tags:
  - joints and landmarks
  - human motion
  - forward kinematics
  - kinematic chain
  - homogeneous transform
  - reach
complexity: O(n) for a chain of n links, one cosine and one sine a link
interaction: The sliders set the shoulder and elbow angles and the two limb lengths; drag the upper arm to turn the shoulder and the forearm or the wrist to turn the elbow, which carries everything beyond the joint with it. The wrist cannot be dragged to an arbitrary point; it only follows the turn of a joint, and leaves a trace of where it has been.
motivation: Every pose model of a body, every animation rig and every robot arm turns joint angles into positions the same way. The plate shows the sum that does it, why the reach depends on the elbow alone, and why a turn at the shoulder moves the hand more than the same turn at the elbow.
relations:
  - type: related_to
    target: joint-angle
    reason: That plate reads a joint angle from three tracked points; this one goes the other way, from the angles to the points.
  - type: related_to
    target: kinetic-chain
    reason: The punch's chain of segments is this chain with masses and speeds; the hand's position there is the same sum of turned links.
pedagogy:
  difficulty: introductory
  objectives:
    - Compute the wrist position of a planar two-link arm from its joint angles and link lengths, as a sum of two link vectors each turned by the running sum of the angles.
    - Explain why the reach depends on the elbow's angle alone, and find it with the law of cosines.
    - Estimate how far the wrist moves for a small turn at a joint from the distance between the joint and the wrist.
  misconceptions:
    - The elbow's angle is not the forearm's direction; the forearm points along the sum of the shoulder's and the elbow's angles.
    - The wrist is not a free point; with two joints and fixed limbs it can only be where some pair of angles puts it, inside the ring between the reach bounds.
  questions:
    - Turn the shoulder from −90° to 180° with the elbow held. What shape does the trace draw, and what sets its radius?
    - Why does a 1° turn at the shoulder usually move the wrist further than a 1° turn at the elbow, and in which poses does the elbow win?
    - With an upper arm of 30 cm and a forearm of 27 cm, can the wrist come within 3 cm of the shoulder? What stops it here?
algorithm:
  paradigm: transform
  properties:
    deterministic: true
  invariants:
    - The reach lies between |L1 − L2| and L1 + L2 for every pair of angles.
    - The forearm points along θ1 + θ2, the angle sum, whatever the two angles are separately.
  limitations:
    - The chain is planar and its joints turn about one axis each; a real shoulder turns about three, and the forearm also twists.
    - The links are rigid segments of fixed length; soft tissue, a moving shoulder joint centre and the hand itself are not modelled.
    - The elbow is held to 0° to 150°, so the inner reach bound |L1 − L2| is a bound of the sum, not a reach this arm attains.
experiments:
  - id: straight-arm
    title: Straighten the elbow
    params:
      elbow: 0
    observe: "Straighten the elbow to 0 deg: reach hits L1+L2 exactly, and a joint change of 1 deg moves the hand by at most (L1+L2)·π/180 cm (the 1° arc on the outer circle; the chord it moves along is a hair shorter)."
  - id: sweep-the-shoulder
    title: Sweep the shoulder, hold the elbow
    params:
      shoulder: -90
      elbow: 90
    observe: Drag the upper arm from straight down to straight up. The trace is an arc of a circle about the shoulder, its radius the reach that the elbow alone sets.
claims:
  - id: wrist-at-defaults
    statement: >-
      At the defaults (shoulder 30°, elbow 45°, limbs of 30 and 27 cm) the wrist lies at
      x = 30·cos 30° + 27·cos 75° = 32.97 cm.
    readout: End-point x
    expect:
      value: 32.97
      tolerance: 0.005
  - id: wrist-height-at-defaults
    statement: >-
      At the defaults the wrist lies at y = 30·sin 30° + 27·sin 75° = 41.08 cm.
    readout: End-point y
    expect:
      value: 41.08
      tolerance: 0.005
  - id: reach-by-law-of-cosines
    statement: >-
      The reach depends on the elbow alone: at an elbow of 45° the law of cosines gives
      √(30² + 27² + 2·30·27·cos 45°) = 52.67 cm, here with the shoulder at 150°.
    readout: Reach
    expect:
      value: 52.67
      tolerance: 0.005
    setup:
      params:
        shoulder: 150
  - id: straight-arm-reach
    statement: >-
      With the elbow straight at 0° the reach hits L1 + L2 = 30 + 27 = 57 cm exactly.
    readout: Reach
    expect:
      value: 57
      tolerance: 0.005
    setup:
      params:
        elbow: 0
  - id: straight-arm-one-degree
    statement: >-
      With the elbow straight, a 1° turn at the shoulder moves the wrist along a chord of
      2·57·sin 0.5° = 0.9948 cm, just under the arc 57·π/180 = 0.9948 cm that bounds it.
    readout: Wrist moved by 1° at the shoulder
    expect:
      value: 0.9948
      tolerance: 0.0001
    setup:
      params:
        elbow: 0
  - id: angle-sum
    statement: >-
      The forearm points along the angle sum: a shoulder of −60° and an elbow of 150° give 90°.
    readout: Angle sum
    expect:
      value: 90
      tolerance: 0
    setup:
      params:
        shoulder: -60
        elbow: 150
---

A two-link arm in the plane, a shoulder, an upper arm, an elbow and a forearm: the wrist's position is the sum of the two link vectors, each turned by the sum of the joint angles up to it, and the plate draws that sum as the angles move.

**How it works.** Put the shoulder at the origin, x straight ahead and y up. The upper arm, of length L1, points at the shoulder's angle θ1 measured from straight ahead, so the elbow is at (L1 cos θ1, L1 sin θ1). The elbow's angle θ2 is measured from the upper arm's line, not from straight ahead, so the forearm points at θ1 + θ2, and the wrist is the elbow plus (L2 cos(θ1 + θ2), L2 sin(θ1 + θ2)). For a chain of any length the rule is the same: link i points along θ1 + … + θi, and the end is the sum of the links, x = Σ Lᵢ cos(θ1 + … + θi), y = Σ Lᵢ sin(θ1 + … + θi). The robotics form of the same computation writes each joint as a 3 × 3 homogeneous matrix that rotates by the joint's angle and then translates along the link, and multiplies them from the base outwards; the product's last column is the end's position. The plate computes the sum; its test computes the matrix product independently and finds the same point.

**What the picture shows.** The two thick bars are the links, the dots the shoulder and the elbow, the ring the wrist. The arcs mark the two joint angles, the shoulder's from the dashed straight-ahead line and the elbow's from the dashed continuation of the upper arm. Along the straight-ahead line and the vertical through the shoulder, each link's share of x and of y is drawn in that link's colour: the wrist's x is the two coloured stretches on the horizontal laid end to end, and the same for y. The two lines at the top write the sum out with the pose's own numbers. The circles are the reach bounds |L1 − L2| and L1 + L2. The pale line is the wrist's trace: every position it has taken since the limb lengths last changed, up to the last 720.

**What the readouts count.** End-point x and y are the wrist's coordinates in cm from the shoulder; reach is its distance from the shoulder; reach bounds are |L1 − L2| and L1 + L2; angle sum is θ1 + θ2, the forearm's direction. The two "moved by 1°" readouts recompute the wrist after turning one joint by one degree with the other held, and give how far it went. A turn at a joint swings everything beyond it on a circle about that joint, so the wrist moves along a chord of 2·d·sin 0.5°, d the distance from that joint to the wrist: the reach for the shoulder and the forearm's length for the elbow. The chord is just under the arc d·π/180, about d/57.3. The shoulder's readout is the larger whenever the reach is longer than the forearm, that is unless the elbow is folded past the angle whose cosine is −L1/(2 L2) (124° for the default limbs, 104° for the shortest upper arm under the longest forearm): in most poses a degree at the shoulder costs more than a degree at the elbow, so a small error in a measured shoulder angle moves a reconstructed hand further than the same error at the elbow.

**What the experiment shows.** With the elbow straight the two links point the same way, and the reach is L1 + L2 exactly: 57 cm at the defaults. The reach depends on the elbow alone (by the law of cosines it is √(L1² + L2² + 2 L1 L2 cos θ2)), so sweeping the shoulder with the elbow held makes the trace an arc of a circle about the shoulder, and the chart beside the plate is the reach for every elbow angle with the current limbs. Dragging the wrist shows it is not a free point: it turns the elbow only, and the wrist slides round the elbow on a circle of radius L2, whatever path the pointer takes.

**Limits.** The arm is planar, with one axis per joint. A human shoulder turns about three axes and the forearm twists, and real limb lengths come from landmarks with the noise that [the joint-angle plate](#/p/joint-angle) measures. The elbow is held to 0° to 150°, so the inner bound |L1 − L2| is never reached here: the closest the wrist comes is at a 150° elbow, 15.03 cm for the default limbs. Forward kinematics answers where the hand is for given angles; the reverse question, the angles that put the hand at a given point, has none, one or two answers and is a different algorithm.
