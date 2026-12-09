---
id: atmospheric-electricity
title: The Fair-Weather Field and the Global Circuit
taxonomy: physics/electrostatics
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - global electric circuit
  - fair-weather field
  - ionospheric potential
  - leaky spherical capacitor
sources:
  - id: feynman-lectures
    ref: 'Vol. II, ch. 9 (electricity in the atmosphere: the potential gradient, the currents in the air, thunderstorms as the generator)'
    purpose: further-reading
  - id: rycroft-israelsson-price-2000
    ref: 'The global circuit as a leaky capacitor: the ionospheric potential, the column resistance, the fair-weather current and the conductivity profile'
    purpose: data
  - id: abramowitz-stegun
    ref: '§5.1 (the exponential integral E₁ and its asymptotic expansion)'
    purpose: algorithm-reference
tags:
  - atmospheric electricity
  - conductivity
  - spherical capacitor
  - tridiagonal solve
complexity: O(shells), one Thomas solve; 32 shells per scale height, at least 16 either side of the probe, up to about 2,900 at the shortest scale height and the highest ionosphere
interaction: The menu picks a uniform or an exponential conductivity; the sliders set the conductivity at the ground, its scale height, the ionosphere's altitude and potential, and a probe altitude.
motivation: On a clear day the air above a flat field carries about a hundred volts per metre downward, everywhere on Earth at once; the field is the leak of a capacitor, the ionosphere above the ground, that the world's thunderstorms keep charged.
relations:
  - type: compares_with
    target: lcr-network
    reason: The global circuit is a capacitor in parallel with its own leak, charged by the thunderstorms; its R·C is the decay time of the network's RC branch, and with uniform air it is ε₀/σ whatever the geometry.
  - type: uses
    target: gaussian-elimination
    reason: Current conservation across the shells is a tridiagonal system, solved by the Thomas algorithm, Gaussian elimination without pivoting on a band three wide, in time linear in the shells.
pedagogy:
  difficulty: intermediate
  objectives:
  - Treat the ionosphere and the ground as a spherical capacitor whose dielectric leaks, and find its capacitance 4πε₀·a(a + H)/H.
  - See that the conductivity rising with altitude puts almost all of the resistance, and of the potential drop, in the lowest few kilometres.
  - Read the fair-weather current density J = σE and the field at the ground from the column's resistance, and the relaxation time ε₀/σ from the air alone.
  misconceptions:
  - The fair-weather field does not discharge the Earth for good within minutes; it would, but the thunderstorms recharge the capacitor as fast as fair weather drains it, so the current is steady.
algorithm:
  paradigm: iterative-refinement
bounds:
  model: one tridiagonal solve
  worst: 'O(shells); about 2,900 shells at a 1 km scale height under a 90 km ionosphere'
experiments:
  - id: uniform-air
    title: Air of uniform conductivity
    params: { profile: uniform }
    observe: The potential falls almost linearly through the whole 55 km, the field at the ground is only a few volts per metre, and R·C is exactly ε₀/σ, about seven minutes.
  - id: clean-air
    title: Clean air at the ground
    params: { s0: -14.3 }
    observe: Four times less conductive air at the ground, as over the oceans or after rain has washed out the ions, and the field stays the same while the current falls fourfold.
  - id: low-ions
    title: A short scale height
    params: { h: 1 }
    observe: The conductivity climbs tenfold every 2.3 km, the potential is nearly all dropped in the lowest kilometres, and the field at the ground rises to about 270 V/m.
  - id: strong-storms
    title: A stronger generator
    params: { v: 400 }
    observe: More thunderstorms raise the ionosphere's potential; field, current and probe potential all scale with it, the shape of the profiles not at all.
  - id: probe-near-ground
    title: A probe near the ground
    params: { probe: 0.5 }
    observe: Half a kilometre up the probe already stands at about 15 % of the ionosphere's potential, some forty kilovolts above the ground.
claims:
  - id: ground-field-is-the-exponential-integral
    statement: >-
      With the conductivity rising as σ₀·e^(z/h) over a spherical Earth, the column's resistance is
      an exponential integral, which no grid computes; the field at the ground from the solved
      current agrees with V/(4πa²σ₀R) from it within 5e−5, relative, at 32 shells per scale height.
    readout: ground field against the closed form, relative
    expect: { below: 5.0e-5 }
  - id: ground-field-at-the-heaviest-corner
    statement: >-
      At the heaviest corner, a 1 km scale height under a 90 km ionosphere, the conductivity rises
      by e^90 across about 2,900 shells; the ground field still agrees with the closed form within
      5e−5, relative.
    readout: ground field against the closed form, relative
    expect: { below: 5.0e-5 }
    setup:
      params: { h: 1, top: 90 }
  - id: probe-potential-is-the-closed-form
    statement: >-
      The solved potential at the probe, 7.3 km up, is V times the share of the column's resistance
      below it, a ratio of two exponential integrals; they agree within 7e−8, relative.
    readout: probe potential against the closed form, relative
    expect: { below: 7.0e-8 }
  - id: probe-potential-near-the-ground
    statement: >-
      Half a kilometre up, where the potential climbs fastest, the solved potential agrees with the
      closed form within 4e−5, relative.
    readout: probe potential against the closed form, relative
    expect: { below: 4.0e-5 }
    setup:
      params: { probe: 0.5 }
  - id: uniform-air-relaxes-in-eps0-over-sigma
    statement: >-
      With air of uniform conductivity the solved resistance times the spherical capacitor's
      4πε₀·a(a + H)/H is ε₀/σ₀, whatever the radii, as for any leaky capacitor filled with one
      medium; they agree within 3.5e−10, relative.
    readout: R·C against ε₀/σ₀, relative
    expect: { below: 3.5e-10 }
    setup:
      params: { profile: uniform }
  - id: global-current
    statement: >-
      At the default, 270 kV across air of 2e−14 S/m at the ground rising with a 3.1 km scale
      height, the current over the Earth's area is V over the exponential-integral resistance,
      887.26 A; the solved current agrees within 0.06 A.
    readout: global current, over the Earth's area
    expect: { value: 887.26, tolerance: 0.06 }
---

The fair-weather field: on a clear day the air carries a downward field of about a hundred volts per metre, and the plate finds it as the leak of the capacitor that the ionosphere and the ground make.

About sixty kilometres up, the air is conductive enough to count as a conductor: the ionosphere. The world's thunderstorms, a couple of thousand of them at any moment, carry negative charge down and keep it some 250 kV positive with respect to the ground. Everywhere else, in fair weather, the air leaks a small current back, a few picoamperes per square metre, carried by the ions that cosmic rays and natural radioactivity make. The conductivity grows with altitude as the ions live longer in thinner air, so almost all of the resistance of the column, and of its potential drop, is in the lowest few kilometres, and the field near the ground is what the current needs to cross it.

The plate solves the steady current between the two spheres: current conservation, d/dr(r²σ dφ/dr) = 0, on a grid of shells, one tridiagonal system. Two closed forms check it without the grid. For a conductivity σ₀·e^(z/h) the resistance over the spherical Earth is an exponential integral; its asymptotic series converges to the last digit for scale heights a thousand times smaller than the Earth's radius. And for air of one conductivity the circuit is a leaky spherical capacitor, whose resistance and capacitance multiply to ε₀/σ, the relaxation time of the air itself.

**A still.** A steady current: in fair weather the field and the leak do not change, so the column is solved once when the controls change and drawn as it stands, conductivity, potential and field against altitude, the probe across all three. The Earth's radius is its mean, 6,371 km; the thunderstorms appear only as the ionosphere's potential.

**Data.** The plate takes no data of a reader's: a measured conductivity profile from a balloon sounding would be a table to replace the exponential, and reading one waits on the per-engine upload slices.
