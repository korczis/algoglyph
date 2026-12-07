---
id: punch-impulse
title: A punch as impulse and contact
aliases:
  - punch force
  - impulse–momentum theorem
  - Kelvin–Voigt contact
  - spring-dashpot contact
  - coefficient of restitution
  - effective mass
taxonomy: motion/striking
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: walilko-2005
    ref: 'punch speeds, effective masses, forces and head accelerations of Olympic boxers'
    purpose: data
  - id: feynman-lectures
    ref: 'Vol. I, ch. 10 (conservation of momentum) and ch. 21–23 (the damped oscillator)'
    purpose: algorithm-reference
tags:
  - human motion
  - impulse
  - momentum
  - collision
  - damped oscillator
  - RK4
  - sampling
  - seeded
complexity: O(steps) for the contact, 4000 RK4 steps of a two-body system; O(frames) for the camera
interaction: The sliders set the fist's speed and effective mass, the target's mass, the contact's stiffness and restitution, and the camera's frame rate. Every change lands the punch again, in slow motion. Click or drag across either plot to scrub the replay to that moment.
motivation: Trainers and apps report a punch's force in newtons, but a camera sees only positions, a frame at a time, and a punch's contact is over in about 13 ms, less than half a 30 Hz frame. The plate lands the punch as physics (two bodies, a spring and a damper between them), checks the simulation against its closed forms, and then lets a camera try to read the force from the positions it sees. What a camera measures is the hand's speed. Momentum, impulse and force all need an effective mass it cannot see, and the peak force needs a much faster eye as well.
relations:
  - type: related_to
    target: collisions
    reason: That plate collides bodies through a coefficient of restitution alone; this one opens the contact up as a spring and a damper and shows the force inside it.
  - type: related_to
    target: kinetic-chain
    reason: The fist's speed at contact is what that plate builds from the hips out to the wrist.
  - type: related_to
    target: reaction-time
    reason: Both ask what a camera at its frame rate can and cannot read of a fast event.
pedagogy:
  difficulty: intermediate
  objectives:
    - State the impulse–momentum theorem and compute the impulse a contact passes from the masses, the speed and the restitution, J = (1 + e)·μ·v.
    - Derive the half period π/ω_n and the peak force v·√(k·μ) of an undamped linear contact, and say what damping does to each.
    - Explain why a softer glove lowers the peak force without changing the impulse.
    - Show that a camera estimating force from positions cannot read more than the impulse times its frame rate.
  misconceptions:
    - A heavier fist does not simply hit harder; the contact feels the reduced mass μ = m·M/(m + M), which a light target caps.
    - Impulse and peak force are different measures; padding spreads the same impulse over a longer time.
    - A camera's "punch force" is not a force measurement; it is a change of speed, times an assumed mass, divided by the frame interval, whatever the contact did inside it.
  questions:
    - Make the contact four times softer (20 kN/m). By what factor does the contact time change, and the peak force? Why the square root?
    - Raise the target's mass to 30 kg, a heavy bag. Why does the impulse grow while the target's acceleration falls to a fifth?
    - What frame rate does a camera need before its estimate of the peak is within 10 %? Check against the contact time.
algorithm:
  paradigm: numerical-integration
  properties:
    deterministic: true
  invariants:
    - Momentum is conserved through the contact; the separating speed is e times the closing speed.
    - The energy the contact takes is ½·μ·v²·(1 − e²), whatever the stiffness.
  limitations:
    - The linear spring and damper are a model of a glove and tissue; real contacts stiffen as they compress (a Hertzian contact), which sharpens the peak.
    - The linear damper acts at full speed from the first touch, so the force starts with a jump, 1763 N at the defaults; a real glove's force starts from zero.
    - The contact ends when the force does, with the padding still 11 mm compressed at the defaults; it recovers after the bodies have parted, which the plate does not draw. Below a restitution of about 0.30 the damper's jump at the touch becomes the peak and the model says nothing about a glove, so the slider stops at 0.35; there the jump is already 2888 N of the 3038 N peak.
    - The target is free; a head on a braced neck, or a bag on its chain, takes some of the impulse into the body behind it, which the effective target mass only approximates.
experiments:
  - id: no-loss
    title: A perfectly elastic contact
    params: { e: 1 }
    observe: No damping. The force is a half sine; compare its peak with v·√(k·μ).
  - id: soft-glove
    title: A glove four times softer
    params: { k: 20 }
    observe: The contact lasts twice as long. What happens to the impulse, the peak force and the camera's estimate?
  - id: heavy-bag
    title: A heavy bag
    params: { M: 30 }
    observe: The fist's momentum is the same. Where does the extra impulse come from?
  - id: fast-camera
    title: A camera at 240 frames a second
    params: { fps: '240' }
    observe: Its frames now fall inside the contact. How close does the estimate get to the peak?
claims:
  - id: impulse-value
    statement: >-
      A fist of 2.9 kg effective mass landing at 9 m/s on a free 5 kg target, with a restitution
      of 0.5, passes the closed-form impulse (1 + e)·μ·v = 1.5 × 1.835 kg × 9 m/s = 24.78 N·s, to
      the hundredth: 95 % of the 26.10 N·s of momentum the fist brings.
    readout: Impulse
    expect: { value: 24.78, tolerance: 0.01 }
  - id: contact-time
    statement: >-
      The contact lasts (π − 2·asin ζ)/ω_d = 13.01 ms, until the spring and damper stop pushing;
      undamped it would last the whole half period, 15.05 ms.
    readout: Contact time
    expect: { value: 13.01, tolerance: 0.02 }
  - id: undamped-peak
    statement: >-
      With no damping the force is a half sine peaking at v·√(k·μ) = 9 × √(80 000 × 1.835) =
      3449 N. Walilko and colleagues measured 3427 N (standard deviation 811) for Olympic boxers;
      the match is no evidence for the model, because it follows from the chosen 80 kN/m.
    readout: Peak force
    expect: { value: 3449, tolerance: 1 }
    setup:
      params: { e: 1 }
  - id: camera-cannot-see-the-peak
    statement: >-
      A camera at 30 frames a second reads between 372 and 687 N from the fist's positions,
      depending on where its frames fall (452 N at the claim's seed), against a peak of 2795 N. Its
      frames are 33 ms apart and the contact lasts 13 ms, so it can never read more than the
      impulse times its frame rate, 743 N.
    readout: Camera’s force estimate
    expect: { against: 'Peak force', below: -2000 }
  - id: fast-camera-sees-it
    statement: >-
      At 240 frames a second the camera's frames fall inside the contact and it reads 83 to
      94 % of the peak, depending on where they fall (2339 N at the claim's seed).
    readout: Camera’s force estimate
    expect: { above: 2000 }
    setup:
      params: { fps: '240' }
  - id: softer-is-longer-and-lower
    statement: >-
      A contact four times softer lasts twice as long, 26.01 ms, and peaks at half the force,
      1397 N, passing the same impulse: both go with the square root of the stiffness.
    readout: Peak force
    expect: { below: 1500 }
    setup:
      params: { k: 20 }
  - id: heavy-target-accelerates-less
    statement: >-
      On a 30 kg target the impulse grows to 35.70 N·s, yet the target's peak acceleration falls
      from 57 g to 11 g: the force grows with the reduced mass, the acceleration falls with the
      target's own.
    readout: Target peak acceleration
    expect: { below: 15 }
    setup:
      params: { M: 30 }
  - id: energy-taken
    statement: >-
      From the speeds the simulated contact ends with, it takes 55.8 J of the 117 J the fist
      brings, the closed form ½·μ·v²·(1 − e²).
    readout: Energy the contact takes
    expect: { value: 55.8, tolerance: 0.1 }
---

A punch landing, in slow motion: the fist and a free target as two bodies, the glove and the tissue between them as a spring and a damper, and a camera that tries to read the force from the positions it sees. The simulation is checked against its closed forms; the camera is checked against the simulation.

Two bodies meeting through a contact behave, for the contact, like one body of the reduced mass μ = m·M/(m + M) on a spring. With a stiffness k and a damper chosen to give a coefficient of restitution e, the overlap is the start of a damped oscillation, with ω_n = √(k/μ) and ω_d = ω_n·√(1 − ζ²). A glove pushes and never pulls, so the contact ends when the force falls to zero, (π − 2·asin ζ)/ω_d after the touch, and the damping ratio ζ is the one for which e = exp(−ζ·(π − 2·asin ζ)/√(1 − ζ²)). The impulse it passes is (1 + e)·μ·v, by momentum alone: the contact's details decide how the impulse is spread in time, not how large it is. Without damping the force is a half sine peaking at v·√(k·μ). The plate integrates the two bodies with RK4 in 4000 steps and ends the contact where the force returns to zero; the readouts set the measured contact time, impulse and peak beside the closed forms.

The speed and the effective mass follow Walilko, Viano and Bir's measurements of Olympic boxers: 9.14 m/s (standard deviation 2.06) and 2.9 kg (2.0), here 9 m/s and 2.9 kg. The free 5 kg head, the contact stiffness of 80 kN/m and the restitution of 0.5, half the closing speed coming back, are this plate's choices, not their measurements; they give a contact of about 13 ms. The peak force comes out at 2795 N and the target's peak acceleration at 57 g, against the 3427 N (811) and 58 g (13) they measured; with a stiffness chosen freely, that agreement shows the defaults are reasonable, not that the model is right.

The scene at the top draws both bodies where they are at the replay's moment, the fist's position at each camera frame as a ring, and a mark on the target while the contact lasts. The plot below it draws the force against time, its area shaded: the area is the impulse. The vertical dashes are the camera's frames, and the dashed line in the camera's colour is the largest force the camera reads: the fist's mass times the change between two speeds it computes from consecutive positions. The plot beside it draws both bodies' speeds. Click or drag across either plot to move to a moment. The chart sweeps the stiffness from 5 to 1000 kN/m and plots the peak force, the camera's estimate and the camera's ceiling.

What a camera can read. It measures the hand's speed, before the contact and after it. Everything else is that speed times an effective mass the camera cannot see: 2.9 kg on average in those boxers, with a standard deviation of 2.0, so momentum and impulse carry that uncertainty whatever the frame rate. This plate's camera is told the mass, and the force still escapes it: a camera computes speeds from frames 1/fps apart and accelerations from speeds 1/fps apart, so the largest force it can report is the fist's whole change of momentum divided by one frame interval, the impulse times the frame rate. At 30 frames a second that ceiling is 743 N, about a quarter of the true peak, whatever the punch did inside the frame. Only when the frames are much shorter than the contact does the estimate approach the peak: 83 to 94 % at 240 frames a second, 99 % at 1000. A trainer that reports newtons from a phone camera reports a hand speed times an assumed mass and its own frame rate; it should report the speed.

What padding does. A softer contact lasts longer as one over the square root of the stiffness and peaks lower by the same factor, passing the same impulse: the glove protects by spreading the momentum in time. A heavier target takes more impulse, because the reduced mass grows towards the fist's effective mass, yet it accelerates less, because its own mass grows faster. The contact is deterministic; the seed sets only where the camera's frames fall against the touch.
