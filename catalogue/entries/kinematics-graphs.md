---
id: kinematics-graphs
title: Position, Velocity and Acceleration Graphs
taxonomy: physics/mechanics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - x–t, v–t and a–t graphs
  - motion graphs
  - velocity as a slope
  - displacement as an area
sources:
  - id: feynman-lectures
    ref: 'Vol. I, ch. 8 (motion: speed as the limit of distance over time, distance as the integral of speed, acceleration)'
    purpose: further-reading
tags:
  - kinematics
  - derivative
  - finite differences
  - trapezoid rule
  - order of accuracy
complexity: O(n) per setting, three differences and two running sums over the samples, done for n and for 2n intervals
interaction: The menu picks the motion; its sliders shape it, five of them drawing it through five positions; the last slider sets how many intervals sample the 10 s.
motivation: A velocity graph is the slope of the position graph and an acceleration graph the slope of that, and going back is two areas; the plate does each step from samples alone and shows how close the numbers come to the motion's own formulas.
relations:
  - type: derived_from
    target: finite-differences
    reason: The velocity and acceleration graphs are that plate's central first and second differences applied to a sampled motion, with its second-order one-sided stencils at the two ends; the order 2 measured there under halving is measured here between n and 2n intervals.
  - type: related_to
    target: simpson-quadrature
    reason: The way back from acceleration to position is two running trapezoid sums, the order-2 rule that plate measures before Simpson's improves it to order 4.
  - type: related_to
    target: driven-oscillator
    reason: The harmonic and damped motions here are that plate's free oscillator, x = A·e^(−γt)·cos ωt, drawn with its velocity and acceleration instead of integrated in time.
pedagogy:
  difficulty: introductory
  objectives:
  - Read velocity as the slope of the position graph and acceleration as the slope of the velocity graph, and see each computed from samples by a difference.
  - See that a difference of two samples h apart is exact for a quadratic and has an error falling as h² for any smooth motion.
  - Integrate the acceleration twice from the start's position and velocity, and land back on the position graph.
  misconceptions:
  - A graph of position against time is not the path of the object; the object moves along one line and the curve is its record over time.
  - Zero velocity does not mean zero acceleration; at the turning points of an oscillation the velocity is zero and the acceleration largest.
algorithm:
  paradigm: numerical-integration
bounds:
  model: samples of the position
  worst: 'O(n) for n intervals, and once more for 2n; at most 2,000 intervals'
experiments:
  - id: thrown-up
    title: A ball thrown up
    params: { motion: uniform, x0: 0, v0: 5, acc: -1 }
    observe: The position is a parabola, the velocity a straight line through zero at the top, the acceleration a constant; every difference is exact but for rounding.
  - id: coarse-oscillation
    title: Four samples a period
    params: { motion: harmonic, samples: 10 }
    observe: With one sample a second the central difference misses the peaks of the velocity by over a third and those of the acceleration by a fifth.
  - id: fine-oscillation
    title: Four hundred samples a period
    params: { motion: harmonic, samples: 1000 }
    observe: Ten times the default samples, a hundred times smaller errors; the measured orders sit at 2.
  - id: dying-away
    title: A damped oscillation
    params: { motion: damped, damping: 0.5 }
    observe: The acceleration stays nearly opposite the position, as in any oscillation, and all three die away together at the rate γ.
  - id: drawn
    title: Drawn through five points
    params: { motion: drawn, k0: 0, k1: 4, k2: -2, k3: 3, k4: 0 }
    observe: The polynomial through the five positions has velocity zero at every turn of the position graph and acceleration zero at every turn of the velocity graph.
claims:
  - id: harmonic-velocity-error-is-the-closed-form
    statement: >-
      For x = A·cos ωt the central difference is exactly −A·sin ωt·sin(ωh)/h, so its largest error
      over the nodes is A·(ω − sin(ωh)/h) wherever |sin ωt| reaches 1. With A = 2 m, a period of
      4 s and h = 0.1 s that is 0.012903353 m/s, and the plate's largest error matches it within
      1e−8.
    readout: velocity by difference against closed form, largest
    expect: { value: 0.012903353, tolerance: 1.0e-8 }
  - id: harmonic-velocity-order-two
    statement: >-
      Doubling the intervals from 100 to 200 divides the largest velocity error by 4: the measured
      order of the central difference is 2 within 0.01.
    readout: velocity difference, order measured from n and 2n intervals
    expect: { value: 2, tolerance: 0.01 }
  - id: harmonic-acceleration-order-two
    statement: >-
      The largest acceleration error sits at the ends, in the one-sided second difference, and it
      too falls as h²: the measured order is 2 within 0.03.
    readout: acceleration difference, order measured from n and 2n intervals
    expect: { value: 2, tolerance: 0.03 }
  - id: uniform-velocity-is-exact
    statement: >-
      Under a constant acceleration the position is a quadratic, and both the central and the
      one-sided differences are exact for a quadratic: the velocity agrees with v₀ + at within
      1e−9 m/s, the rest is rounding.
    readout: velocity by difference against closed form, largest
    expect: { below: 1.0e-9 }
    setup:
      params: { motion: uniform }
  - id: uniform-acceleration-is-exact-at-the-finest-step
    statement: >-
      The second difference of a quadratic is its constant acceleration exactly; at the finest
      step, 1,000 intervals, its rounding grows as 1/h² and is still below 1e−9 m/s².
    readout: acceleration by difference against closed form, largest
    expect: { below: 1.0e-9 }
    setup:
      params: { motion: uniform, samples: 1000 }
  - id: uniform-integrates-back-exactly
    statement: >-
      Integrated twice by the trapezoid rule from the start's x₀ and v₀, a constant acceleration
      gives a velocity linear in t and a position quadratic in t, both exact: the position at the
      end agrees with x₀ + v₀T + aT²/2 within 1e−9 m.
    readout: position integrated back from the start, against closed form at the end
    expect: { below: 1.0e-9 }
    setup:
      params: { motion: uniform }
  - id: drawn-acceleration-order-two
    statement: >-
      Drawn through five positions, the motion is the degree-4 polynomial through them, whose
      fourth derivative is constant; the acceleration's error is that constant times h² at every
      inner node, and the measured order is 2 within 0.01.
    readout: acceleration difference, order measured from n and 2n intervals
    expect: { value: 2, tolerance: 0.01 }
    setup:
      params: { motion: drawn }
  - id: drawn-integrates-back
    statement: >-
      Integrated twice back from its start, the drawn motion's differenced acceleration lands
      within 0.045 m of the polynomial's position at the end, at 100 intervals.
    readout: position integrated back from the start, against closed form at the end
    expect: { below: 0.045 }
    setup:
      params: { motion: drawn }
  - id: damped-velocity-order-two-at-the-finest-step
    statement: >-
      For the damped oscillation at 1,000 and 2,000 intervals, the largest velocity error falls
      by 4 again: the measured order is 2 within 0.01.
    readout: velocity difference, order measured from n and 2n intervals
    expect: { value: 2, tolerance: 0.01 }
    setup:
      params: { motion: damped, samples: 1000 }
---

The position, velocity and acceleration of a motion along a line, drawn one above the other against time, and each found from the one above it.

The plate samples the position only, at n + 1 instants over 10 s. The velocity graph is taken from those samples by the central difference (x(t + h) − x(t − h))/2h, the acceleration graph by the second difference (x(t + h) − 2x(t) + x(t − h))/h², with the second-order one-sided stencils at the two ends where a neighbour is missing. Each motion also has its velocity and acceleration in closed form, drawn as the lines the dots should sit on, and the readouts give the largest gap. The way back is two areas: the acceleration summed by the trapezoid rule from the start's velocity gives a velocity, and that summed from the start's position gives a position, drawn grey on the top graph.

A difference of samples h apart is exact for a quadratic, so under a constant acceleration every number is right but for rounding. For any other smooth motion its error is proportional to h²: the plate measures that order by doing everything again at 2n intervals. For a cosine the central difference has a closed form of its own, −A·sin ωt·sin(ωh)/h, so its error is known exactly.

**A still.** The graphs are of a whole motion at once; nothing moves, and they are computed again only when a control changes.

**Data.** The plate takes no data of a reader's. A measured record of positions would be a natural input, but it has no closed form to be checked against, and reading one waits on the per-engine upload slices.
