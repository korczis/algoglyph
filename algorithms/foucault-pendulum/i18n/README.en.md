---
# Derived by `node scripts/i18n.mjs --write` from algorithms/foucault-pendulum (i18n/*.md, algorithm.rhai, contract.json), algorithms/foucault-pendulum/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: foucault-pendulum
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Foucault's Rosette

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/foucault-pendulum?file=algorithms%2Ffoucault-pendulum%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A small swing on the turning Earth, in the floor's own frame, by the classical fourth-order Runge–Kutta method, with every state it computes in the answer.

## Motivation

A swing that turns with the Earth is the simplest motion in which a rotating frame shows itself, and
the same equations describe the vibrating gyroscope in a phone and a charged particle in a trap with a magnetic field. They
are stepped by the classical Runge–Kutta method, one of the most widely used. A simulation
is worth as much as its steps, so here every step can be checked: the answer lists each state, and
whoever doubts one can recompute it from the state before.

## How it works

With x east, y north, ω₀ the swing's rate and Ωz the vertical part of the Earth's turning, the bob obeys x″ = −ω₀²x + 2Ωz y′ and y″ = −ω₀²y − 2Ωz x′. `start` is [x, y, x′, y′], and each step of length `h` takes four derivatives. `states` holds the start and the state after every step, each with its time, its energy ½(x′² + y′²) + ½ω₀²(x² + y²) and its J = xy′ − yx′ + Ωz(x² + y²), the two quantities the equations keep. `turning_points` names the states farther out than the one before and the one after. Only sums, differences and products are used, and one division, by 6, in an order that is written down, each rounded as IEEE 754 says, so every machine gets the same digits.

### Step by step

1. Take the bob's place and velocity on the floor, [x, y, x′, y′], with x east and y north.
2. Compute the derivative [x′, y′, −ω₀²x + 2Ωz·y′, −ω₀²y − 2Ωz·x′]: the pull back to the middle and the Coriolis force.
3. Take four of them: at the state, twice half a step ahead, each time along the last derivative, and once a full step ahead.
4. Add h/6 times the first, twice the second, twice the third and the fourth. That is the next state.
5. For every state write down the time, the energy and J, and name the states farther out than both their neighbours.

## Assumptions

- start is [x, y, x′, y′] with x and y at most 1 and x′ and y′ at most 10 in size, omega0 is 0.1 to 10, omega_z -10 to 10, h 0.0001 to 0.1 and steps an integer 1 to 400.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `h` | number | `0.1` | from 0.0001, to 0.1 | the length of one step in seconds |
| `omega0` | number | `2.6` | from 0.1, to 10 | ω₀, the rate of the swing in these equations when Ωz is 0, in radians a second |
| `omega_z` | number | `0.165` | from -10, to 10 | Ωz = Ω·sin(latitude), the Earth's turning about the vertical there, in radians a second |
| `start` | list of numbers | `[0.2, 0, 0, 0]` | at most 4 items | the bob's place and velocity [x, y, x′, y′] on the floor, x and y at most 1 rope length, x′ and y′ at most 10 a second |
| `steps` | integer | `40` | from 1, to 400 | how many steps are taken |

## Output

| Field | Type |
|---|---|
| `derivatives` | integer |
| `states` | list of records (energy, j, k, t, vx, vy, x, y) |
| `turning_points` | list of integers |

## Complexity

**RK4, constant per step**

A step costs four derivatives, whatever the state, so a run costs four derivatives a step and one
row of output. Halving the step doubles that cost. Over a fixed time it divides the energy lost by
about 32, because one step loses a share that falls with the sixth power of its length and there are
twice as many steps.

## Learning objectives

- Measure the swing plane's turning and compare it with Ω sin φ at several latitudes.
- See the Coriolis force alone shorten the half-swing of these equations, from π/ω₀ to π/√(ω₀² + Ωz²), a change of the same order as that of the centrifugal force they leave out.
- Find the two quantities the rotating-frame equations keep, the energy and J = xy′ − yx′ + Ωz r², and watch them held.

## Common misconceptions

- No force pushes the plane of swing round. At a pole the plane stays put in space while the floor turns, and in the floor's frame the same turning is ascribed to the Coriolis force.
- The turning is not the Earth's full rate everywhere; only the vertical component Ω sin φ turns the plane, so on the equator it does not turn.
- The Coriolis force does not change the bob's energy, since it is always at right angles to its velocity.

## Exercises

- **one-derivative** · Take the whole step along the first derivative alone (Euler's method). Run it and read the energy column, which should not grow.
- **half-the-coriolis-force** · Drop the 2 of the Coriolis force in the eastward equation only. The force then has a part along the velocity and does work; read by how much the energy moves in one swing.
- **floor-angular-momentum** · Report the angular momentum in the floor's own frame, without Ωz(x² + y²). Run it and see it swing with the bob instead of staying put.
- **one-state-late** · Name the state at which the bob is first seen to come back, not the farthest one. Run it and compare the distances around each named state.
- **check-lies** · Euler's step again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference request. The turning points are states 12, 24 and 36, at 1.2, 2.4 and 3.6 s. Read x and y there: the direction has turned clockwise by about 11.4° each time.
2. Compare the energy of the first and the last state. It fell by 0.018 %. Halve `h` and double `steps`: the loss is about 32 times smaller.
3. Run `pushed-off-sideways`. J is 0 at the start, and the swing now goes through the middle, where the reference run misses it by 0.0127 of a rope length. The nearest listed state still lies 0.0015 away, because the states are 0.05 s apart.
4. Run `southern-hemisphere` and compare its end with the reference end: only y and y′ change their sign.
5. Run `fastest-and-coarsest`. Twelve steps that are too long for this motion lose half of the energy, yet every step is a right Runge–Kutta step. The oracle accepts the run, since it judges the steps and not how well they follow the pendulum.
6. Run the broken variants and read what the independent oracle says about each state.

## What the independent oracle checks

- `states-follow-the-clock`: the first state is the start, digit for digit, one state follows for each step, its time is k·h rounded once, and a step takes four derivatives
- `steps-are-runge-kutta`: each state is one exact Runge–Kutta step from the state before it, within what 19 roundings of 2⁻⁵³ can do to the terms of that step
- `energy-and-j-keep-the-law`: from the start to every state the energy and J have changed by the exact law, −h⁶/72 of the third derivative’s plus h⁸/576 of the fourth’s at each step, within what the roundings of all the steps so far can add up to
- `energy-and-j-recompute`: the energy ½(x′² + y′²) + ½ω₀²(x² + y²) and J = xy′ − yx′ + Ωz(x² + y²) of every state follow from its place and velocity, within the roundings of those sums
- `turning-points-are-farthest`: turning_points names, in order, every state farther out than the one before and the one after, judged from the exact x² + y²; states whose distances agree to rounding may be named or not

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for the step in exact fractions: its four stages add up to the Taylor polynomial of degree 4; it changes the energy by exactly −h⁶/72 times the energy of the third derivative plus h⁸/576 times that of the fourth, and J by the same two terms of J; for every accepted request no step adds energy; if each state misses one exact step from the state before it by at most a given amount, the last state misses the exact run by at most their sum, measured by the root of the energy; a wider swing turns alike, the southern hemisphere mirrors the northern, and with no turning about the vertical a swing keeps to its line. Not proved: that algorithm.rhai, which rounds, computes these steps (the oracle judges each one), how much rounding can do to a step (a test counts it), how near the steps are to the motion in continuous time, and the turning points.

## Teaching notes

Let the class guess first which way the plane turns in Prague, in Nairobi and in Sydney. Then ask
what is kept: most will say the angular momentum, and the variant that reports it in the floor's own
frame shows it swinging with the bob. Keep the fifth experiment for the end, because it separates two
questions that are easily mixed up: whether the computer did what the method says, and whether the
method says what nature does. The package answers the first. The second is answered on the plate,
where the measured rate of turning stands beside Ω·sin φ.

## Accessibility

The result is a table with one row a state, so the motion can be read as numbers without the
picture. Every step has a caption with the state's number, the time, the place, the energy and J.
The bob is a filled disc at the end of a line from the middle, so its place does not depend on
colour. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"h":0.1,"omega0":2.6,"omega_z":0.165,"start":[0.2,0,0,0],"steps":40}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.foucault-pendulum) · [its plate](https://korczis.github.io/algoglyph/#/p/foucault-pendulum) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/foucault-pendulum?file=algorithms%2Ffoucault-pendulum%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"h":0.1,"omega0":2.6,"omega_z":0.165,"start":[0.2,0,0,0],"steps":40}' \| just capabilities invoke algoglyph.foucault-pendulum -` |
| HTTP | `POST /capabilities/algoglyph.foucault-pendulum/invoke` (`just capabilities http`) |
| MCP | `algoglyph_foucault-pendulum` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:3c8216ae88add376e82110a38c61e6ba37438ab7d0d8ddf3a4e6b698ec77ee32` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/foucault-pendulum/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:9a66670b00194fe39a42fb1c491a6f74df2a2c1fca5ca6933dc4ab7be7982c7b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
