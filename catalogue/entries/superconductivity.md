---
id: superconductivity
title: London Penetration into a Superconducting Slab
taxonomy: physics/magnetism
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - London equation
  - London penetration depth
  - Meissner effect
  - two-fluid model
sources:
  - id: feynman-lectures
    ref: 'Vol. III, ch. 21 (the Schrödinger equation in a classical context: superconductivity, the London equation, flux quantisation)'
    purpose: further-reading
  - id: london-london-1935
    ref: 'The second London equation, curl J = −(n_s e²/m) B, and the penetration depth it implies'
    purpose: algorithm-reference
  - id: tinkham-1996
    ref: 'Ch. 1 (the London equations and the slab in a parallel field) and the two-fluid temperature dependence of λ'
    purpose: further-reading
tags:
  - superconductivity
  - Meissner effect
  - boundary-value problem
  - tridiagonal solve
complexity: O(nodes), one Thomas solve; sixteen nodes per London depth, at least 33, up to about 3,400 at the thickest slab and the shortest depth
interaction: The sliders set the superelectron density, the temperature as a share of T_c, the slab's thickness and the applied field at each face.
motivation: A superconductor pushes a magnetic field out, but not all the way; the field gets in over a depth of a few tens of nanometres that follows from the density of superelectrons alone, and the plate solves for it across a slab.
relations:
  - type: compares_with
    target: quantum-tunnelling
    reason: The same equation, f'' = f/λ², gives the field's fall into the slab here and the wavefunction's fall into the barrier there; both decay exponentially and turn to a cosh or sinh when the region is thin.
  - type: uses
    target: gaussian-elimination
    reason: The discretised London equation is a tridiagonal system, solved by the Thomas algorithm, Gaussian elimination without pivoting on a band three wide, in time linear in the nodes.
pedagogy:
  difficulty: intermediate
  objectives:
  - Take the curl of London's current equation and Ampère's law together to get B'' = B/λ², with λ = √(m/(μ₀ n_s e²)).
  - See the field fall as e^(−x/λ) from each face of a thick slab, and turn into a cosh or a sinh profile when the slab is thinner than a few depths.
  - Read the flux a slab lets in, λ(B₁ + B₂)·tanh(d/2λ), and see that it is λ per face for a thick slab.
  misconceptions:
  - A superconductor is not a perfect conductor that merely keeps the field it had; it expels a field it is cooled in, and the London equation, not Ohm's law with zero resistance, is what says so.
algorithm:
  paradigm: iterative-refinement
bounds:
  model: one tridiagonal solve
  worst: 'O(nodes); about 3,400 nodes at the thickest slab with the densest superelectrons at zero temperature'
experiments:
  - id: thin-slab
    title: A slab thinner than the depth
    params: { d: 20, bl: 40, br: 40 }
    observe: With equal fields on both faces the profile is a cosh; the slab is two thirds of a depth thick and the field at the middle is still 94 % of the applied one.
  - id: thick-slab
    title: A thick slab
    params: { d: 2000 }
    observe: The field falls as e^(−x/λ) from each face and the middle, thirty-five depths from either, is field-free; each face lets in λ times its field.
  - id: one-face
    title: A field on one face only
    params: { br: 0 }
    observe: The profile is a sinh falling to zero at the right face, and the supercurrent flows one way across the whole slab, carrying the difference of the faces' fields.
  - id: near-critical
    title: Close to the transition
    params: { t: 0.95 }
    observe: The superelectron density falls as 1 − t⁴, the depth more than doubles from the default's and the field reaches deeper into the slab.
  - id: dense
    title: Dense superelectrons
    params: { ns: 29.5 }
    observe: Eight times the superelectrons shorten the depth by √8, to about 10 nm, and the field is held to the faces.
claims:
  - id: field-is-the-sinh-profile
    statement: >-
      The solved field across the slab, with 40 mT on the left face and 15 mT on the right, agrees
      with the closed form [B₁ sinh((d/2 − x)/λ) + B₂ sinh((x + d/2)/λ)]/sinh(d/λ), which no grid
      computes, everywhere within 7e−5 of the larger applied field at sixteen nodes per depth.
    readout: field, solved against the closed form, largest share
    expect: { below: 7.0e-5 }
  - id: field-is-the-sinh-profile-at-the-heaviest-corner
    statement: >-
      At the heaviest corner, a 2,000 nm slab with 10^29.5 superelectrons per m³ at zero
      temperature, the grid has about 3,400 nodes and the field still agrees with the closed form
      within 7e−5 of the larger applied field.
    readout: field, solved against the closed form, largest share
    expect: { below: 7.0e-5 }
    setup:
      params: { ns: 29.5, t: 0, d: 2000 }
  - id: thin-slab-is-the-cosh-profile
    statement: >-
      A slab 20 nm thick with 40 mT on both faces holds the cosh profile B₀ cosh(x/λ)/cosh(d/2λ);
      the solved field is within 3e−6 of it.
    readout: field, solved against the closed form, largest share
    expect: { below: 3.0e-6 }
    setup:
      params: { d: 20, bl: 40, br: 40 }
  - id: thin-slab-middle-field
    statement: >-
      In the same thin slab the field at the middle is B₀/cosh(d/2λ), and the solved middle node
      agrees within 3e−6, relative.
    readout: field at the middle against (B₁ + B₂)/2cosh(d/2λ), relative
    expect: { below: 3.0e-6 }
    setup:
      params: { d: 20, bl: 40, br: 40 }
  - id: middle-field
    statement: >-
      At the default slab, about twelve depths thick, the field at the middle has fallen to
      (B₁ + B₂)/2cosh(d/2λ), a few thousandths of the applied fields; the solved middle node agrees
      within 1.1e−3, relative, its error the grid's small error in the decay rate times six depths.
    readout: field at the middle against (B₁ + B₂)/2cosh(d/2λ), relative
    expect: { below: 1.1e-3 }
  - id: flux-let-in
    statement: >-
      The flux the slab lets in per metre of its width, the trapezoid rule over the solved field,
      agrees with the closed form λ(B₁ + B₂)·tanh(d/2λ) within 6e−4, relative.
    readout: flux let in against λ(B₁ + B₂)·tanh(d/2λ), relative
    expect: { below: 6.0e-4 }
  - id: decay-length-is-london-depth
    statement: >-
      In a 2,000 nm slab the field at the left face falls by e^(−h/λ) per node, so the decay length
      read from the first step, h/ln(B₀/B₁), is London's depth from the controls,
      √(m/(μ₀ n_s e²))/√(1 − t⁴), within 2e−4, relative.
    readout: decay length at the left face against λ, relative
    expect: { below: 2.0e-4 }
    setup:
      params: { d: 2000 }
---

A slab of superconductor in a magnetic field parallel to its faces: the field gets in only over London's penetration depth, and the plate solves for it across the slab.

In 1935 the London brothers replaced Ohm's law for the superconducting electrons with an equation for their current: its curl is −(n_s e²/m) times the field. Combined with Ampère's law it gives B'' = B/λ² inside, with λ = √(m/(μ₀ n_s e²)), a few tens of nanometres for the densities of the elemental superconductors. A field applied at a face therefore decays as e^(−x/λ) into the bulk, carried by a supercurrent that flows in the same thin skin and cancels it deeper in: the Meissner effect. The temperature enters through the density of superelectrons, which in the two-fluid picture falls as 1 − (T/T_c)⁴, so the depth grows without bound at the transition.

The plate holds a different field at each face and solves the London equation on a grid, one tridiagonal system. The closed form is a sum of two sinh profiles, and the cosh one when the faces agree; from it follow the field at the middle, (B₁ + B₂)/2cosh(d/2λ), and the flux let in, λ(B₁ + B₂)·tanh(d/2λ). The grid's solution is read against each, and against London's depth itself through the decay at the face. Each converges at second order as the grid is refined.

**A still.** A steady field in a steady supercurrent: the London equation has no time in it, so the slab is solved once when the controls change and drawn as it stands, the field above and the supercurrent density below. Flux quantisation in a ring, Φ = nh/2e, needs the phase of the condensate and is not modelled here.

**Data.** The plate takes no data of a reader's: a measured penetration profile, from muon spin rotation say, would be a table to set against the solved one, and reading one waits on the per-engine upload slices.
