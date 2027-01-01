---
id: foucault-pendulum
title: Foucault's Rosette
taxonomy: physics/mechanics
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: foucault-1851
    purpose: implementation
  - id: hairer-lubich-wanner
    ref: 'Chapters II.1 and IV.2: Runge–Kutta methods, and which of them keep quadratic invariants such as this energy; the classical one does not'
    purpose: algorithm-reference
tags:
  - Coriolis
  - rotating frame
  - 3D
complexity: RK4, constant per step
interaction: Drag to orbit, scroll to zoom.
relations:
  - type: related_to
    target: charged-particles
    reason: The Coriolis force −2mΩ×v has the form of the magnetic force qv×B; neither does work, so both keep the energy, and Larmor's theorem is the same equivalence read the other way.
  - type: related_to
    target: double-pendulum
    reason: Both are pendulums stepped by classical RK4 at a fixed step; there two links make the motion chaotic, here one small swing turns under the Earth and RK4 keeps its energy and its angular momentum to 1e−8.
pedagogy:
  difficulty: intermediate
  objectives:
    - Measure the swing plane's turning and compare it with Ω sin φ at several latitudes.
    - See the Coriolis force alone shorten the half-swing of these equations, from π/ω₀ to π/√(ω₀² + Ωz²), a change of the same order as that of the centrifugal force they leave out.
    - Find the two quantities the rotating-frame equations keep, the energy and J = xy′ − yx′ + Ωz r², and watch them held.
  misconceptions:
    - No force pushes the plane of swing round. At a pole the plane stays put in space while the floor turns, and in the floor's frame the same turning is ascribed to the Coriolis force.
    - The turning is not the Earth's full rate everywhere; only the vertical component Ω sin φ turns the plane, so on the equator it does not turn.
    - The Coriolis force does not change the bob's energy, since it is always at right angles to its velocity.
  questions:
    - Why does a pendulum on the equator not turn, and one at the pole turn once a sidereal day?
    - What does the Coriolis force alone do to the time between turning points, and what would the centrifugal force, which these equations leave out, do to it at a pole?
    - Why is J, and not the bob's angular momentum in the floor's frame, kept?
  exercises:
  - id: one-derivative
    prompt: Take the whole step along the first derivative alone (Euler's method). Run it and read the energy column, which should not grow.
    input: { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 30 }
    mutations:
    - { find: 'h / 6.0 * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i])', replace: 'h * k1[i]' }
    violates: [steps-are-runge-kutta, energy-and-j-keep-the-law]
  - id: half-the-coriolis-force
    prompt: Drop the 2 of the Coriolis force in the eastward equation only. The force then has a part along the velocity and does work; read by how much the energy moves in one swing.
    input: { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 30 }
    mutations:
    - { find: '-w0 * w0 * s[0] + 2.0 * wz * s[3]', replace: '-w0 * w0 * s[0] + wz * s[3]' }
    violates: [steps-are-runge-kutta, energy-and-j-keep-the-law]
  - id: floor-angular-momentum
    prompt: Report the angular momentum in the floor's own frame, without Ωz(x² + y²). Run it and see it swing with the bob instead of staying put.
    input: { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 30 }
    mutations:
    - { find: 's[0] * s[3] - s[1] * s[2] + wz * r2', replace: 's[0] * s[3] - s[1] * s[2]' }
    violates: [energy-and-j-recompute]
  - id: one-state-late
    prompt: Name the state at which the bob is first seen to come back, not the farthest one. Run it and compare the distances around each named state.
    input: { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 30 }
    mutations:
    - { find: 'turning_points.push(k - 1);', replace: 'turning_points.push(k);' }
    violates: [turning-points-are-farthest]
  - id: check-lies
    prompt: Euler's step again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { start: [0.2, 0, 0, 0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 30 }
    mutations:
    - { find: 'h / 6.0 * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i])', replace: 'h * k1[i]' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [steps-are-runge-kutta, energy-and-j-keep-the-law]
algorithm:
  paradigm: simulation
  properties:
    deterministic: true
  preconditions:
    - The swing is small, so the bob moves in the floor's plane under −ω₀²r and the Coriolis force −2Ωz ẑ×v; the horizontal component of Ω and the centrifugal force are neglected.
  invariants:
    - The energy ½|v|² + ½ω₀²r² and J = xy′ − yx′ + Ωz r² are kept by the equations; one RK4 step changes the energy by −h⁶/72 times the energy of the third derivative plus h⁸/576 times that of the fourth, and J likewise (algorithm.lean), which stays within 1e−8 over a measuring run.
  limitations:
    - The Earth is spun up a thousand to ten thousand times so the turning shows in seconds.
    - The turning points are found from 240 samples a second; their times are refined by a parabola through three samples.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: swing-in-range, statement: 'start is [x, y, x′, y′] with x and y at most 1 and x′ and y′ at most 10 in size, omega0 is 0.1 to 10, omega_z -10 to 10, h 0.0001 to 0.1 and steps an integer 1 to 400.' }
  oracle: foucault-exact-steps
  properties:
  - states-follow-the-clock
  - steps-are-runge-kutta
  - energy-and-j-keep-the-law
  - energy-and-j-recompute
  - turning-points-are-farthest
  trace:
    path: states
    adapter: pendulum-states
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for the step in exact fractions: its four stages add up to the Taylor polynomial of degree 4; it changes the energy by exactly −h⁶/72 times the energy of the third derivative plus h⁸/576 times that of the fourth, and J by the same two terms of J; for every accepted request no step adds energy; if each state misses one exact step from the state before it by at most a given amount, the last state misses the exact run by at most their sum, measured by the root of the energy; a wider swing turns alike, the southern hemisphere mirrors the northern, and with no turning about the vertical a swing keeps to its line. Not proved: that algorithm.rhai, which rounds, computes these steps (the oracle judges each one), how much rounding can do to a step (a test counts it), how near the steps are to the motion in continuous time, and the turning points.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.FoucaultPendulum
      title: The Foucault pendulum, the reference cases stated to Lean
      statement: 'Ends {start} {omega0} ({omega_z}) {h} {steps} {end} {tolerance}'
      proof: 'ends_sound (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'h / 6.0 * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i])', replace: 'h * k1[i]' }
    editViolates: steps-are-runge-kutta
    editLabel: the weighted sum of the four derivatives
    stepWord: State
    lieViolates: [steps-are-runge-kutta]
bounds:
  model: RK4 steps of 1/240 s, four derivative evaluations each
  best: Θ(T/h)
  average: Θ(T/h)
  worst: Θ(T/h)
  space: Θ(trail) for the drawn track, O(1) for the state
experiments:
  - id: pole
    title: At the pole
    params: { lat: 90 }
    observe: The plane turns at the Earth's own rate, once a sidereal day on the real Earth.
  - id: equator
    title: On the equator
    params: { lat: 0 }
    observe: The plane does not turn at all; the vertical component of the Earth's rotation is zero.
  - id: southern
    title: In the southern hemisphere
    params: { lat: -33.9 }
    observe: The plane turns the other way, anticlockwise seen from above.
  - id: small-swing
    title: A small swing in Paris
    params: { amp: 0.05 }
    observe: At 0.05 rope lengths the plane turns at Ω sin φ to within a hundredth of a per cent, and so it does at 0.3, because the equations of the small swing are linear; a real wide swing turns a little less, by a factor of about 1 − (3/8)a², which is 0.966 at 0.3.
  - id: fast-earth
    title: An Earth spun ten thousand times
    params: { boost: '10000', amp: 0.3 }
    observe: The plane turns at 0.549 rad/s, the half-swing of these equations is 1.174 s instead of π/ω₀ = 1.2 s, and the energy is still kept within 1e−9.
claims:
  - id: half-swing
    statement: >-
      In Paris the turning points come every π/√(ω₀² + Ωz²) of the rotating-frame equations, 1.197632 s, within 1e−7 s,
      each turning point's time refined by a parabola through three samples.
    readout: half-swing, measured between turning points (s)
    expect: { against: 'half-swing π/√(ω₀² + Ωz²) of the rotating-frame equations (s)', tolerance: 0.0000001 }
    setup:
      params: { runs: 1 }
  - id: half-swing-shortened
    statement: >-
      That is shorter by more than 2e−3 s than π/ω₀, which the same equations give without the Coriolis force. This is
      a property of the equations and not of a real pendulum: the centrifugal force they leave out changes the
      half-swing by a like amount, and at a pole it brings it back to exactly π/ω₀.
    readout: half-swing, measured between turning points (s)
    expect: { against: half-swing π/ω₀ of the same equations without the Coriolis force (s), below: -0.002 }
    setup:
      params: { runs: 1 }
  - id: pole-half-swing
    statement: >-
      At the pole, with Ωz the full Ω, it is π/√(ω₀² + Ω²) within 1e−7 s.
    readout: half-swing, measured between turning points (s)
    expect: { against: 'half-swing π/√(ω₀² + Ωz²) of the rotating-frame equations (s)', tolerance: 0.0000001 }
    setup:
      params: { lat: 90, amp: 0.05, runs: 1 }
  - id: energy-kept
    statement: >-
      (numerics) The Coriolis force does no work: RK4 keeps ½|v|² + ½ω₀²r² within 1e−8 of its start over the run.
    readout: energy ½|v|² + ½ω₀²r², largest relative change, numerics
    expect: { below: 0.00000001 }
    setup:
      params: { runs: 1 }
  - id: angular-momentum-kept
    statement: >-
      (numerics) The equations are the same after any turn about the vertical, so J = xy′ − yx′ + Ωz r² stays within
      1e−9 of ω₀a² of its start.
    readout: J = xy′ − yx′ + Ωz r², largest change over ω₀a², numerics
    expect: { below: 0.000000001 }
    setup:
      params: { runs: 1 }
  - id: precession-rate
    statement: >-
      Swinging at 0.05 rope lengths in Paris, its plane turns at Ω sin φ within 0.5 %, fitted over twenty
      swings; the equations are linear, so what the width of a real swing takes off the turning, 0.1 % at this width,
      is not in them.
    readout: precession, measured
    expect: { against: 'precession, theory Ω·sin φ', tolerance: 0.8 }
    setup:
      params: { amp: 0.05, runs: 1 }
  - id: pole-rate
    statement: >-
      At the pole the plane turns at the full Ω, again within 0.5 %.
    readout: precession, measured
    expect: { against: 'precession, theory Ω·sin φ', tolerance: 1.1 }
    setup:
      params: { amp: 0.05, lat: 90, runs: 1 }
---

A pendulum in the Panthéon, with the Earth spun up a few thousand times: the plane of its swing turns and its track draws a rosette on the floor. Drag to orbit.

In 1851 Léon Foucault hung a 67 m pendulum in the Panthéon in Paris and showed that its plane of swing turns slowly, clockwise, because the floor rotates with the Earth beneath it. In the Earth's frame the turning is the Coriolis force, which gives the acceleration −2Ω × v.

This is the small-angle pendulum in the rotating frame, integrated with RK4. The plane precesses at Ω·sin(latitude): a full turn takes one sidereal day at a pole, about 32 hours in Paris, and never happens on the equator. The rotation is sped up so it is visible; the readout fits the precession rate from the swing's turning points and compares it with Ω·sin(latitude).

Released from rest relative to the floor, the bob stands still for a moment at every turning point, so its track is a rosette with sharp cusps. It does not pass through the middle: it misses it by Ωz/√(ω₀² + Ωz²) of the amplitude, 6 % in Paris with the Earth 3,000 times faster. Move to the southern hemisphere and it turns the other way.

The equations keep two quantities, and the plate reads both. One is the energy ½|v|² + ½ω₀²r², kept because the Coriolis force is at right angles to the velocity. The other is J = xy′ − yx′ + Ωz r², the bob's angular momentum in a frame that does not turn, kept because the equations are the same after any turn about the vertical. Written for x + iy, the equations have two circular solutions turning at −Ωz ± √(ω₀² + Ωz²). Their sum, for a bob released from rest, is a narrow ellipse whose axes turn at −Ωz, with its turning points π/√(ω₀² + Ωz²) apart. The plate times that spacing between turning points, each refined by a parabola through three samples. It is slightly shorter than the π/ω₀ of the same equations without the Coriolis force, and that difference belongs to the equations, not to a real pendulum: the centrifugal force, left out here, changes the half-swing by a like amount, and at a pole it brings it back to exactly π/ω₀. The plate takes no reader's data: its inputs are a latitude and a swing.

The package runs the same steps on a start of your own and lists every state. Each state is held to one exact Runge–Kutta step from the state before it, computed in whole numbers, and may miss it by no more than 19 roundings can cause. That certifies the steps that were computed. It does not say how near they are to the motion in continuous time, and a change of the last few digits, smaller than those roundings, would pass, even one that leans the same way at every step. In the 40 steps of the reference request such changes can add up to at most 2.1e−14 rope lengths, and in 400 steps at the limits of the request to less than 1e−9. In exact arithmetic the energy of an accepted request never grows from one step to the next, and errors of single steps add up without being magnified; both are proved in algorithm.lean.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `h` | number | 0.1 | 0.0001 to 0.1 |
| `omega0` | number | 2.6 | 0.1 to 10 |
| `omega_z` | number | 0.165 | -10 to 10 |
| `start` | json | [0.2, 0.0, 0.0, 0.0] | at most 4 items |
| `steps` | integer | 40 | 1 to 400 |

## Result of the reference request

| Field | Value |
|---|---|
| `derivatives` | 160 |
| `states` | [{ 8 fields }, { 8 fields }, { 8 fields }, { 8 fields }, … 41 items] |
| `turning_points` | [12, 24, 36] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `derivatives`
- a table of `states` (["energy", "j", "k", "t", … 8 items])
- a chart of `turning_points`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.foucault-pendulum) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/foucault-pendulum) |
| CLI | `echo '{"h":0.1,"omega0":2.6,"omega_z":0.165,"start":[0.2,0.0,0.0,0.0],"steps":40}' \| just capabilities invoke algoglyph.foucault-pendulum -` |
| Rhai | `foucault_pendulum(#{ … })` or `invoke("algoglyph.foucault-pendulum", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.foucault-pendulum/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_foucault-pendulum` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
