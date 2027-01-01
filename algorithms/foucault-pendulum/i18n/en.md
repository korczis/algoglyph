---
schema: algoglyph.i18n/v1
id: foucault-pendulum
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A swing that turns with the Earth is the simplest motion in which a rotating frame shows itself, and
the same equations describe the vibrating gyroscope in a phone and a charged particle in a trap with a magnetic field. They
are stepped by the classical Runge–Kutta method, one of the most widely used. A simulation
is worth as much as its steps, so here every step can be checked: the answer lists each state, and
whoever doubts one can recompute it from the state before.

## steps

1. Take the bob's place and velocity on the floor, [x, y, x′, y′], with x east and y north.
2. Compute the derivative [x′, y′, −ω₀²x + 2Ωz·y′, −ω₀²y − 2Ωz·x′]: the pull back to the middle and the Coriolis force.
3. Take four of them: at the state, twice half a step ahead, each time along the last derivative, and once a full step ahead.
4. Add h/6 times the first, twice the second, twice the third and the fourth. That is the next state.
5. For every state write down the time, the energy and J, and name the states farther out than both their neighbours.

## complexity-interpretation

A step costs four derivatives, whatever the state, so a run costs four derivatives a step and one
row of output. Halving the step doubles that cost. Over a fixed time it divides the energy lost by
about 32, because one step loses a share that falls with the sixth power of its length and there are
twice as many steps.

## experiment

1. Run the reference request. The turning points are states 12, 24 and 36, at 1.2, 2.4 and 3.6 s. Read x and y there: the direction has turned clockwise by about 11.4° each time.
2. Compare the energy of the first and the last state. It fell by 0.018 %. Halve `h` and double `steps`: the loss is about 32 times smaller.
3. Run `pushed-off-sideways`. J is 0 at the start, and the swing now goes through the middle, where the reference run misses it by 0.0127 of a rope length. The nearest listed state still lies 0.0015 away, because the states are 0.05 s apart.
4. Run `southern-hemisphere` and compare its end with the reference end: only y and y′ change their sign.
5. Run `fastest-and-coarsest`. Twelve steps that are too long for this motion lose half of the energy, yet every step is a right Runge–Kutta step. The oracle accepts the run, since it judges the steps and not how well they follow the pendulum.
6. Run the broken variants and read what the independent oracle says about each state.

## teaching

Let the class guess first which way the plane turns in Prague, in Nairobi and in Sydney. Then ask
what is kept: most will say the angular momentum, and the variant that reports it in the floor's own
frame shows it swinging with the bob. Keep the fifth experiment for the end, because it separates two
questions that are easily mixed up: whether the computer did what the method says, and whether the
method says what nature does. The package answers the first. The second is answered on the plate,
where the measured rate of turning stands beside Ω·sin φ.

## accessibility

The result is a table with one row a state, so the motion can be read as numbers without the
picture. Every step has a caption with the state's number, the time, the place, the energy and J.
The bob is a filled disc at the end of a line from the middle, so its place does not depend on
colour. The Step slider moves with the arrow keys.

## objective.plane-turns

Measure the swing plane's turning and compare it with Ω sin φ at several latitudes.

## objective.half-swing-shortened

See the Coriolis force alone shorten the half-swing of these equations, from π/ω₀ to π/√(ω₀² + Ωz²), a change of the same order as that of the centrifugal force they leave out.

## objective.two-kept-quantities

Find the two quantities the rotating-frame equations keep, the energy and J = xy′ − yx′ + Ωz r², and watch them held.

## misconception.a-force-in-space

No force pushes the plane of swing round. At a pole the plane stays put in space while the floor turns, and in the floor's frame the same turning is ascribed to the Coriolis force.

## misconception.full-rate-everywhere

The turning is not the Earth's full rate everywhere; only the vertical component Ω sin φ turns the plane, so on the equator it does not turn.

## misconception.coriolis-gives-energy

The Coriolis force does not change the bob's energy, since it is always at right angles to its velocity.
