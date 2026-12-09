---
id: lattice-boltzmann
title: Lattice Boltzmann
taxonomy: physics/fluids
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - lattice BGK
  - D2Q9
  - LBM
  - Kármán vortex street
  - Poiseuille flow
  - Taylor–Green vortex
sources:
  - id: feynman-lectures
    ref: 'Vol. II, ch. 41 (the flow of wet water: viscosity, the Reynolds number, the flow past a circular cylinder and its vortex street)'
    purpose: further-reading
  - id: qian-dhumieres-lallemand-1992
    purpose: implementation
  - id: guo-zheng-shi-2002
    ref: 'The body force, entered at second order in space and time'
    purpose: implementation
  - id: ginzburg-dhumieres-2003
    ref: 'Bounce-back walls and their slip in Poiseuille flow, the combination Λ = (τ − ½)² that sets it'
    purpose: proof
  - id: kruger-2017-lbm
    ref: 'Chapters 3–5 (D2Q9, BGK, the Chapman–Enskog viscosity) and 6–7 (forces, bounce-back)'
    purpose: implementation
  - id: taylor-green-1937
    purpose: proof
  - id: williamson-1988
    purpose: data
  - id: roshko-1954
    purpose: data
  - id: fey-koenig-eckelmann-1998
    purpose: data
tags:
  - fluids
  - lattice Boltzmann
  - BGK collision
  - viscosity
  - Reynolds number
  - Strouhal number
  - vortex shedding
  - Poiseuille flow
  - Taylor–Green vortex
  - order of convergence
complexity: O(cells) per step, nine populations a cell; a wake run is 100 D/U steps on 160 D² cells
interaction: Choose the flow. Past an obstacle, pick its shape, size and place in the channel; in the driven channel its width; in the box its size and the vortices' speed. The relaxation time sets the viscosity everywhere, the speed the Reynolds and Mach numbers. The colouring and the pace only change the drawing.
motivation: Nine numbers per cell, each relaxed towards a local equilibrium and moved one cell along its velocity, are enough to make a viscous fluid; its viscosity is (τ − ½)/3 and nothing else, so the parabola of a driven channel, the decay of a vortex and the shedding behind a cylinder can each be held to a closed form from the controls.
relations:
  - type: compares_with
    target: stable-fluids
    reason: Both make an incompressible flow on a grid. That plate solves the Navier–Stokes equations for the velocity, advecting it backwards and projecting out its divergence; this one evolves the populations of a kinetic model, whose moments obey the same equations at low Mach number without a pressure solve.
  - type: related_to
    target: life-like-automata
    reason: The lattice Boltzmann method grew out of lattice-gas cellular automata, where each cell holds a few bits that move and collide by a local rule; here the bits are replaced by their averages, nine real populations, and the rule by a relaxation.
pedagogy:
  difficulty: advanced
  objectives:
    - See a viscous fluid emerge from populations that only relax and stream, and read its viscosity as (τ − ½)/3.
    - Drive a channel with a body force and measure the parabola's peak against F H²/(8ρν), and the error halve twice as fast as the width.
    - Measure a Taylor–Green vortex's energy falling at the rate of the linearised lattice, and see how far the continuum's 2ν|k|² is from it.
    - Shed a vortex street behind a cylinder and find its Strouhal number inside the band of the published measurements at the Reynolds number the controls give.
  misconceptions:
    - The viscosity is not τ/3; the streaming itself adds a numerical viscosity of −1/6, which is why τ must stay above ½.
    - Bounce-back does not put the wall exactly half-way between two cells; it slips by (48ν² − 1)/H² of the centreline speed, a second-order error that vanishes only at ν² = 1/48.
    - The lattice is not incompressible; its density changes by about Ma², so the speeds are kept well below the lattice's sound speed 1/√3.
    - A Strouhal number is not a single fixed number for a cylinder; it rises with the Reynolds number, and walls near the cylinder raise it further.
  questions:
    - Why does the Poiseuille error fall by four when the channel's width doubles, and at what τ does it vanish?
    - Why does the full lattice's vortex decay a little more slowly than the linearised lattice's, and how does the gap depend on the vortices' speed?
    - What does the Reynolds number become if the viscosity is read as τ/3, and what then happens to the wake?
    - How do the shedding frequency and the band move when the obstacle is moved towards a wall?
algorithm:
  paradigm: simulation
  properties:
    deterministic: true
  preconditions:
    - Lattice units, a cell and a step of length 1; nine velocities, the rest, four along the axes and four along the diagonals.
    - The equilibrium is the second-order expansion of a Maxwellian, w ρ (1 + 3c·u + 9(c·u)²/2 − 3u²/2), with weights 4/9, 1/9 and 1/36.
    - The speeds stay well below the lattice's sound speed 1/√3 (Mach number at most 0.17 here).
  invariants:
    - The collision conserves each cell's mass and momentum (the force adds its impulse); streaming moves them without loss.
    - Bounce-back walls and obstacles return every population that reaches them, so no mass leaves through them.
  limitations:
    - BGK relaxes every non-conserved moment at one rate, which limits stability as τ nears ½ (here τ ≥ 0.51).
    - Walls and obstacles are staircases of whole cells; a cylinder of D cells is only as round as its grid.
    - The inlet holds the equilibrium of the inflow and the outlet copies its neighbouring column, so sound reflects off both ends.
bounds:
  model: collide-and-stream steps, each one pass over the cells and their nine populations
  best: Θ(steps · cells)
  average: Θ(steps · cells)
  worst: Θ(steps · cells)
  space: Θ(cells) for two sets of nine populations and their destinations
experiments:
  - id: vortex-street
    title: A vortex street at Re = 100
    params: { mode: wake }
    observe: After a few dozen passages of the flow past the cylinder, vortices leave it alternately from either side at a Strouhal number of about 0.18, inside the band the published fits give with the walls' crowding.
  - id: below-shedding
    title: Below the onset of shedding
    params: { mode: wake, tau: 0.65 }
    observe: At Re = 20 the cylinder holds two still eddies behind it; the cross-flow at the probe dies away and nothing is shed.
  - id: faster-shedding
    title: Re = 150
    params: { mode: wake, tau: 0.52 }
    observe: The street is tighter and the Strouhal number climbs towards 0.2, still inside the band at the higher Reynolds number.
  - id: square
    title: A square
    params: { mode: wake, shape: square }
    observe: The square sheds from its fixed corners, at a lower Strouhal number than the cylinder; the fits are for a cylinder, so no band is given.
  - id: near-a-wall
    title: Close to a wall
    params: { mode: wake, offset: 1.5 }
    observe: With the cylinder two and a half diameters from a wall, the street runs lopsided and the shedding quickens a little, to a Strouhal number of about 0.18.
  - id: parabola
    title: The parabola forms
    params: { mode: poiseuille }
    observe: From rest the dye line bends into a parabola; its peak settles about a thousandth below F H²/(8ρν), by the walls' slip.
  - id: magic-tau
    title: The wall without slip
    params: { mode: poiseuille, tau: 0.93 }
    observe: Near τ = ½ + √3/4 ≈ 0.933 the walls' slip nearly vanishes; the peak's error falls seventy-fold, to about 1.4e−5, and still grows by four on the halved channel.
  - id: lattice-decay
    title: The lattice's own decay
    params: { mode: taylor-green, tau: 0.8 }
    observe: The vortex's energy falls at the linearised lattice's rate within a part in ten thousand, a little faster than the continuum's 2ν|k|².
  - id: fast-vortices
    title: Fast vortices
    params: { mode: taylor-green, tau: 0.8, amplitude: 0.1 }
    observe: At ten times the speed the full lattice decays about a quarter of a percent more slowly than the linearised one, its error at second order in the Mach number.
claims:
  - id: strouhal-band
    statement: >-
      Behind a cylinder of 10 cells at Re = 100 the wake sheds at a Strouhal number inside the band of the published fits
      (Roshko, Williamson, Fey et al.), from the lowest of them to the highest referred to the gap's speed U·H/(H − D):
      its position in the band lies between 0 and 1.
    readout: 'Strouhal number, measured, as a position in the band (0 its lower edge, 1 its upper)'
    expect: { range: [0, 1] }
    source: williamson-1988
  - id: poiseuille-peak
    statement: >-
      Driven by a uniform force across a channel 32 cells wide, the steady profile's peak is F H²/(8ρν) within 2e−4
      (0.2% of the speed U = 0.1), with ν = (τ − ½)/3.
    readout: 'u_max, measured: the vertex of the least-squares parabola through the profile'
    expect: { against: 'u_max = F H²/(8ρν) of the closed form', tolerance: 0.0002 }
    setup:
      params: { mode: poiseuille }
  - id: poiseuille-slip
    statement: >-
      The same peak is the lattice's own closed form, the bounce-back walls' slip of (48ν² − 1)/H² of it added, within
      1e−10.
    readout: 'u_max, measured: the vertex of the least-squares parabola through the profile'
    expect: { against: 'u_max of the lattice’s closed form: the walls’ slip, (48ν² − 1)/H² of it, added', tolerance: 0.0000000001 }
    setup:
      params: { mode: poiseuille }
  - id: poiseuille-order
    statement: >-
      Halving the channel's width multiplies the peak's relative error by four: the measured order of convergence is
      2 within 0.2.
    readout: 'order of convergence log₂(e(H/2)/e(H)), measured'
    expect: { value: 2, tolerance: 0.2 }
    setup:
      params: { mode: poiseuille }
  - id: taylor-green-lattice
    statement: >-
      At τ = 0.8 on a 32-cell box the Taylor–Green vortex's energy decays at the rate of the linearised lattice's shear
      mode within 2e−6 per step, about 1e−4 of it.
    readout: 'energy decay rate, measured: the slope of ln E over the run after its first tenth (per step)'
    expect: { against: 'energy decay rate of the linearised lattice, −2 ln|λ| of its shear mode (per step)', tolerance: 0.000002 }
    setup:
      params: { mode: taylor-green, tau: 0.8 }
  - id: taylor-green-continuum
    statement: >-
      And at the continuum's 2ν|k|² within 4e−5 per step, the lattice's own correction of about 1.8e−5 included.
    readout: 'energy decay rate, measured: the slope of ln E over the run after its first tenth (per step)'
    expect: { against: 'energy decay rate of the continuum, 2ν|k|² = 4νk₀² (per step)', tolerance: 0.00004 }
    setup:
      params: { mode: taylor-green, tau: 0.8 }
---

Nine numbers sit in every cell of a square grid: how much of the fluid there is moving at rest, along each of the four axes and along each of the four diagonals. Every step each cell relaxes its nine numbers a fraction 1/τ of the way towards the equilibrium their own sum and momentum define, and then each number moves one cell along its direction. Nothing in the rule mentions pressure or viscosity, yet the density and momentum it carries obey the Navier–Stokes equations at low speed, with a kinematic viscosity of (τ − ½)/3 in cells squared per step: τ/3 from the relaxation, less a sixth that the streaming itself contributes.

**The model.** The equilibrium is w ρ (1 + 3c·u + 9(c·u)²/2 − 3u²/2) with weights 4/9, 1/9 and 1/36, the second-order expansion of a Maxwellian whose sound speed is 1/√3; the speeds here stay below 0.1, a Mach number of 0.17. A population that meets a wall or an obstacle is sent back the way it came, which puts a no-slip wall half-way between the last fluid cell and the first solid one; a free-slip wall mirrors it instead. A body force enters the collision as Guo, Zheng and Shi's source term, so the driven channel is second-order accurate. Where every population of every cell lands is worked out once, at the start, so a step is one pass over the cells.

**The channel.** Between two bounce-back walls H cells apart a uniform force F drives the fluid from rest. In the continuum the steady profile is the parabola F y(H − y)/(2ρν), with its peak F H²/(8ρν); the plate sets F from the speed control so that this peak is U. The lattice's profile is exactly a parabola too, but its walls slip by (48ν² − 1)/H² of the peak, Λ = (τ − ½)² written in ν: a second-order error, so a channel half as wide has four times the relative error, and the plate runs both widths to measure the order. At ν² = 1/48, τ = ½ + √3/4, the slip vanishes. The dye line, straight at the start, is carried by the flow into the parabola.

**The box.** A Taylor–Green vortex pair on a periodic box is an exact solution of the Navier–Stokes equations whose velocity decays as e^(−ν|k|²t) and energy as e^(−2ν|k|²t), |k|² = 2(2π/N)². The lattice has a decay rate of its own: one Fourier mode of the nine populations is changed by a 9 × 9 complex matrix each step, and the plate finds the largest eigenvalue of its shear mode by iterating it, without touching the box. The measured slope of ln E sits on that rate within a part in ten thousand at the default speed; the continuum's rate differs from it by the lattice's correction of order |k|², and the full lattice departs from the linearised one by a part of order U₀² of the rate.

**The wake.** A uniform inflow at the left passes an obstacle in a channel 20 diameters long and 8 wide with free-slip walls. A small blob of cross-flow behind the obstacle at the start breaks the symmetry, and above Re ≈ 47 the wake sheds vortices alternately from either side. The probe two diameters behind the obstacle records the cross-flow, and its zeros after the first 40% of the run give the shedding frequency f and the Strouhal number f·D/U. Roshko's, Williamson's and Fey, König and Eckelmann's fits to their measurements give the Strouhal number of a cylinder in an unbounded stream; the walls a few diameters away crowd the flow past the cylinder, at most to the gap's speed U·H/(H − D), and the band runs from the lowest fit to the highest referred to that speed. The Reynolds number is U·D/ν from the controls, so the band never depends on the run. Below Re ≈ 47 the wake holds two still eddies and sheds nothing; past about 180 a real cylinder's wake turns three-dimensional, which a plane lattice cannot follow, and no fit is given.

The plate takes no reader's data: its inputs are a grid, an obstacle and three numbers. A mask of obstacles drawn by a reader would be the natural input later, once the site reads a bitmap (ADR 0010 lists the kinds of data it reads now).
