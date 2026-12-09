---
id: magnetism-of-matter
title: Paramagnets and the Molecular Field
taxonomy: physics/magnetism
status: live
engine: custom
schema: algoglyph.entry/v2
aliases:
  - Brillouin function
  - Langevin function
  - Curie's law
  - Curie–Weiss law
  - Weiss mean field
  - paramagnetism
sources:
  - id: feynman-lectures
    ref: 'Vol. II, ch. 34–36 (the magnetism of matter, paramagnetism, ferromagnetism and the molecular field)'
    purpose: further-reading
  - id: ashcroft-mermin-1976
    ref: 'Ch. 31 (the Brillouin function and Curie''s law) and ch. 33 (mean-field theory and the Curie–Weiss law)'
    purpose: proof
tags:
  - magnetism
  - paramagnetism
  - Boltzmann factor
  - mean field
  - Gauss–Legendre quadrature
  - bisection
complexity: O(2J + 1) exponentials a quantum response, at most 200 a classical one; the Curie temperature and each self-consistent magnetisation by about 60 to 200 bisection steps
interaction: The menus pick quantum or classical moments and their angular momentum; the sliders set the g factor, the field, the temperature and the molecular field.
motivation: Why does a salt of iron or gadolinium pull towards a magnet, more strongly the colder it is, and why does it stop getting stronger? Boltzmann's factor over a moment's orientations answers both, and one self-consistent field more turns it into a ferromagnet with a Curie temperature.
relations:
  - type: related_to
    target: ising-model
    reason: Weiss's molecular field is the mean-field picture of the Ising model, every spin feeling the average of its neighbours; there the spins are sampled one by one and the transition is the true one, here it is the self-consistent average and its closed-form Curie temperature.
  - type: uses
    target: binary-search
    reason: The self-consistent magnetisation and the Curie temperature are both found by bisection, a binary search over the real line for where a monotone test changes.
pedagogy:
  difficulty: intermediate
  objectives:
  - Weight each orientation of a moment by Boltzmann's factor and see the mean moment rise with B/T, linearly at first and then towards saturation.
  - Read Curie's law, χ = C/T, from the slope at the origin, and see the quantum C = g²J(J + 1)μ_B²/3k exceed the classical (gJ)²μ_B²/3k.
  - Add a molecular field proportional to the magnetisation, solve for it self-consistently, and find the Curie temperature T_c = λC below which a moment appears with no field at all.
  misconceptions:
  - A quantum moment is not a small classical one; its states are discrete and its Curie constant carries J(J + 1), not J², so the two agree only as J grows.
  - The molecular field is not a magnetic field of the neighbours' dipoles, which is far too weak; it stands for the exchange interaction, a quantum effect of the electrons' spins.
algorithm:
  paradigm: numerical-integration
bounds:
  model: sums over the states, Gauss–Legendre panels over the directions, bisection
  worst: 'a classical response is at most 20 panels of 10 nodes; a bisection is at most 200 steps; the drawn curves take 7 × 161 responses and 60 self-consistent solutions per change of the controls'
experiments:
  - id: spin-half
    title: A spin of one half
    params: { j: '0.5' }
    observe: Two states only, and the curve is tanh x; it bends over soonest of all, and its Curie constant is the smallest.
  - id: classical
    title: Classical moments
    params: { model: classical }
    observe: A moment free to point anywhere follows Langevin's coth x − 1/x, saturating slowly, as 1 − 1/x, where every quantum curve closes in exponentially.
  - id: cold-and-strong
    title: Cold and in a strong field
    params: { field: 7, temperature: 1.5 }
    observe: At 1.5 K and 7 T a moment of J = 7/2 falls short of saturation by about 5e−4; the curve has flattened onto its ceiling.
  - id: ferromagnet
    title: A molecular field
    params: { lambda: 5, temperature: 40 }
    observe: With a molecular field of 5 T per Bohr magneton the Curie temperature is about 70 K, and at 40 K the moments line up to more than four fifths of saturation of their own accord.
  - id: curie-weiss
    title: Above the Curie temperature
    params: { lambda: 5, temperature: 150 }
    observe: Above T_c the magnet is a paramagnet again, but its susceptibility is C/(T − T_c), stronger than Curie's C/T and diverging as T falls towards T_c.
claims:
  - id: brillouin-sums-are-the-closed-form
    statement: >-
      Summing Boltzmann's factor over the eight states of J = 7/2 at 2 T and 4 K gives the mean
      moment Brillouin's closed form B_J(x) gives at x = gμ_B J B/kT, within 1e−13.
    readout: free moments against the closed form, relative
    expect: { below: 1.0e-13 }
  - id: brillouin-spin-half
    statement: >-
      For a spin of one half at 5 T and 10 K the two-state sum is tanh x, Brillouin's function
      for J = 1/2; they agree within 1e−13.
    readout: free moments against the closed form, relative
    expect: { below: 1.0e-13 }
    setup:
      params: { j: '0.5', field: 5, temperature: 10 }
  - id: langevin-integral-is-the-closed-form
    statement: >-
      Integrating Boltzmann's factor over every direction of a classical moment, by Gauss–Legendre
      panels over the sphere, gives Langevin's coth x − 1/x within 1e−13.
    readout: free moments against the closed form, relative
    expect: { below: 1.0e-13 }
    setup:
      params: { model: classical }
  - id: curie-law
    statement: >-
      The susceptibility at zero field, from the sums by central differences at x = 1e−4, times the
      temperature is Curie's constant g²J(J + 1)μ_B/3k in Bohr magnetons per tesla; the differences'
      error is at most x²/3, so they agree within 1e−8.
    readout: χT against the Curie constant, relative
    expect: { below: 1.0e-8 }
  - id: curie-law-classical
    statement: >-
      For classical moments at 300 K the susceptibility times the temperature is the classical
      Curie constant (gJ)²μ_B/3k within 1e−8.
    readout: χT against the Curie constant, relative
    expect: { below: 1.0e-8 }
    setup:
      params: { model: classical, temperature: 300 }
  - id: saturation
    statement: >-
      At 30 T and 2 K, x/J ≈ 20, and the moment falls short of saturation by e^(−x/J)/J, the share
      of the state just below the top; the next term is e^(−x/J) ≈ 1.8e−9 of it, and the directly
      summed shortfall matches the leading term within 3e−9.
    readout: unsaturated against its leading term, relative
    expect: { below: 3.0e-9 }
    setup:
      params: { field: 30, temperature: 2 }
  - id: saturation-classical
    statement: >-
      A classical moment at 30 T and 2 K falls short of saturation by 1/x, slowly, with a
      correction of order x·e^(−2x) that is far below rounding; the integral's shortfall times x is
      1 within 1e−12.
    readout: unsaturated against its leading term, relative
    expect: { below: 1.0e-12 }
    setup:
      params: { model: classical, field: 30, temperature: 2 }
  - id: weiss-curie-temperature
    statement: >-
      With a molecular field of 5 T per Bohr magneton, the highest temperature at which zero
      magnetisation is unstable, found by bisection on the sums, is the closed form
      T_c = g²J(J + 1)μ_Bλ/3k ≈ 70.5 K within 1e−8.
    readout: Curie temperature against its closed form, relative
    expect: { below: 1.0e-8 }
    setup:
      params: { lambda: 5 }
  - id: weiss-curie-temperature-classical
    statement: >-
      For classical moments in the same molecular field the measured Curie temperature is
      (gJ)²μ_Bλ/3k ≈ 54.9 K within 1e−8, lower by J/(J + 1) than the quantum one.
    readout: Curie temperature against its closed form, relative
    expect: { below: 1.0e-8 }
    setup:
      params: { model: classical, lambda: 5 }
  - id: curie-weiss
    statement: >-
      At 150 K, above that Curie temperature, the self-consistent susceptibility times T − T_c is
      Curie's constant: the Curie–Weiss law, within 1e−8.
    readout: χ(T − T_c) against the Curie constant, relative
    expect: { below: 1.0e-8 }
    setup:
      params: { lambda: 5, temperature: 150 }
---

A paramagnet: moments that a field would line up and temperature keeps jostling, and what one self-consistent field more makes of them.

A moment of angular momentum J has 2J + 1 states, m_J = −J … J, each with energy −gμ_B m_J B in a field B, and Boltzmann's factor weights them. The mean moment over its largest is Brillouin's function B_J(x) of x = gμ_B J B/kT: linear in B/T at first, which is Curie's law, χ = C/T with C = g²J(J + 1)μ_B²/3k, and saturating as the top state takes over. A classical moment, free to point in any direction, follows Langevin's coth x − 1/x instead, the limit of large J. The plate sums the states, or integrates over the sphere by Gauss–Legendre panels, and never evaluates either closed form: they are the check, with Curie's constant from the slope at the origin and the approach to saturation from the share of the states below the top.

Weiss's molecular field adds to B a field λM proportional to the magnetisation itself, standing for the exchange forces between neighbouring spins. The magnetisation must then be the response to a field that contains it, and the plate solves for it by bisection. Below a Curie temperature T_c = λC a magnetisation appears with no field at all; the plate measures T_c as the highest temperature at which zero magnetisation is unstable, and above it the susceptibility follows the Curie–Weiss law C/(T − T_c).

**A still.** In thermal equilibrium nothing moves: the mean moments are computed once when a control changes and drawn as they stand, every Brillouin curve with the chosen one bold on the left, and the spontaneous magnetisation against temperature, or Curie's straight 1/χ, on the right. The ends are set by meaning, not by the cost, which stays under a millisecond: the field reaches 30 T, about what steady laboratory magnets give; the temperature runs from 0.5 K to 400 K; J reaches 7/2, gadolinium's half-filled shell, the largest moment of spin alone; g spans the Landé factors of the iron-group and rare-earth ions; and a molecular field of 20 T per Bohr magneton puts T_c above room temperature.

**Data.** The plate takes no data of a reader's: a measured magnetisation curve would be a table of field and moment, and reading one waits on the per-engine upload slices.
