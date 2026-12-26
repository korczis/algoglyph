---
id: poisson-grid
title: Electrostatics on a Grid
taxonomy: physics/electrostatics
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: feynman-lectures
    ref: 'Vol. II, ch. 6 and 7 (the electric field in various circumstances), ch. 10 and 11 (dielectrics), ch. 12 (electrostatic analogues)'
    purpose: further-reading
  - id: hestenes-stiefel-1952
    purpose: implementation
tags:
  - Poisson equation
  - conjugate gradients
  - capacitance
  - Faraday cage
  - dielectrics
  - Gauss's law
complexity: O(n) conjugate-gradient iterations of O(n²) work each on an n × n grid
interaction: Choose what sits in the grounded box and how fine the grid is; watch the solve converge, replayed iteration by iteration. Attach your own electrodes (rectangles at a potential).
motivation: Most electrostatics problems have no closed form; a grid and a linear solver answer them all, and checking the grid against the few that do have one shows how far to trust it.
relations:
  - type: compares_with
    target: charges-and-field-lines
    reason: The same equation solved the other way; there the field is summed charge by charge in open space, here the potential is solved on a grid with conductors as boundaries.
  - type: compares_with
    target: gaussian-elimination
    reason: Both solve a linear system; elimination costs O(N³) for N unknowns, while conjugate gradients on this sparse grid converge in a few hundred sweeps.
  - type: analogue_of
    target: brownian-walkers
    reason: 'The walkers'' density at steady state obeys the same Laplace equation: concentration for the potential, the diffusion constant for ε, an absorbing wall for a grounded conductor, a source of walkers for a charge.'
  - type: related_to
    target: stable-fluids
    reason: Its pressure projection is a Poisson solve on a grid, the same operator with the velocity's divergence for the charge.
pedagogy:
  difficulty: intermediate
  objectives:
    - Solve Poisson's equation on a grid and check it against an independent series solution, at the expected second order.
    - Measure a conductor's charge as the flux out of it, and a capacitance as charge over potential.
    - See that no field enters a closed conductor, whatever charges sit outside.
    - Watch a dielectric weaken the field inside it by 2/(1 + ε/ε₀).
  misconceptions:
    - A conductor's shielding does not need it to be grounded; held at any potential, its inside is at that potential throughout.
    - The grid's error is not uniform; it is largest near sources and curved surfaces drawn as staircases.
    - The iterations do not converge from the boundary inwards in order; conjugate gradients corrects every scale at once, the fine ones first.
  questions:
    - Why does refining the grid four times reduce the error at a point far from the charge sixteen times, but the coaxial capacitance only a little?
    - Where on the ring does the induced charge collect, and why?
    - How does the field inside the cylinder change as ε grows without bound?
  exercises:
  - id: half-step
    prompt: Move the potential only half way along each search direction while the residual recurrence still assumes the full step, then run it and read which property the independent oracle names. The solve still reports convergence.
    input: { cells: 8, charges: [{ i: 3, j: 4, q: 1.5 }], electrodes: [{ i0: 6, j0: 2, i1: 6, j1: 6, v: 0.25 }], tol: 0.0000000001, max_iterations: 500 }
    mutations:
    - { find: 'phi[k] += alpha * d[k];', replace: 'phi[k] += 0.5 * alpha * d[k];' }
    violates: [residual-recomputes]
  - id: check-lies
    prompt: The same half step with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { cells: 8, charges: [{ i: 3, j: 4, q: 1.5 }], electrodes: [{ i0: 6, j0: 2, i1: 6, j1: 6, v: 0.25 }], tol: 0.0000000001, max_iterations: 500 }
    mutations:
    - { find: 'phi[k] += alpha * d[k];', replace: 'phi[k] += 0.5 * alpha * d[k];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [residual-recomputes, potential-matches-gauss-seidel]
algorithm:
  paradigm: iterative-refinement
  properties:
    deterministic: true
  preconditions:
    - Every conductor and the box's edge are held at a given potential; a floating conductor of fixed charge is not modelled.
  invariants:
    - On the grid, the charge on a conductor equals the flux out of it exactly (Gauss's law for the five-point operator).
  limitations:
    - Curved conductors are drawn as staircases of nodes, so their capacitance converges only at first order.
    - Two dimensions only; every charge is a line charge and every conductor an infinitely long prism.
    - The solve stops at a relative residual of 1e−10, or after 16 n iterations.
experiments:
  - id: coarse
    title: A coarse grid
    params: { cells: 32 }
    observe: The potential is already within a few parts in ten thousand of the series away from the charge.
  - id: coax
    title: A coaxial cable
    params: { mode: coax }
    observe: The potential falls as the logarithm of the radius between the conductors; the outer one carries the opposite charge.
  - id: cage
    title: The cage
    params: { mode: cage }
    observe: Outside the ring the charge's field is bent onto it; inside, nothing.
  - id: strong-dielectric
    title: A strong dielectric
    params: { mode: cylinder, eps2: 20 }
    observe: The field inside is a tenth of the applied one; the lines crowd around the cylinder instead.
claims:
  - id: grid-is-series
    statement: >-
      A line charge at the centre of the grounded box, on 128 cells, gives the potential at (0.5, 0.75) of the
      box's sine series within 4e−5; the gap is second order in h (four times smaller each halving).
    readout: φ at (0.5, 0.75), grid
    expect: { against: 'φ at (0.5, 0.75), the grounded box’s sine series', tolerance: 0.00004 }
  - id: grid-is-series-off-axis
    statement: >-
      Off the axes, at (0.25, 0.625), the grid matches the series within 4e−5 as well.
    readout: φ at (0.25, 0.625), grid
    expect: { against: 'φ at (0.25, 0.625), the sine series', tolerance: 0.00004 }
  - id: energy-two-ways
    statement: >-
      (numerics) The energy summed over the grid's faces, ½Σε|∇φ|², equals ½Σρφ over the charge within 1e−8:
      the discrete Green's identity, once the solve has converged.
    readout: energy ½Σε|∇φ|² over the grid’s faces
    expect: { against: 'energy ½(Σρφh² + ΣQV) over the sources', tolerance: 0.00000001 }
  - id: coax-capacitance
    statement: >-
      The coaxial pair's capacitance, the inner conductor's charge measured by Gauss on the grid over its
      potential, is 2πε/ln(b/a) = 3.904 within 3 %; staircase circles make it converge slowly.
    readout: capacitance per length C = Q/V, measured (ε₀ = 1)
    expect: { against: 'capacitance 2πε/ln(b/a), the round coaxial pair', tolerance: 0.12 }
    setup:
      params: { mode: coax }
  - id: coax-charges-cancel
    statement: >-
      Every line of force from the inner conductor ends on the outer one: their charges cancel within 1e−8.
    readout: total charge on the two conductors
    expect: { range: [-0.00000001, 0.00000001] }
    setup:
      params: { mode: coax }
  - id: cage-shields
    statement: >-
      Inside a conducting ring held at 0.5 with a charge outside, the largest field is below 1e−8 of the largest
      field outside: a closed conductor shields its inside completely.
    readout: largest |E| inside over outside
    expect: { below: 0.00000001 }
    setup:
      params: { mode: cage }
  - id: cage-potential
    statement: >-
      The whole inside sits at the ring's potential, 0.5, within 1e−8.
    readout: φ at the centre (the ring is held at 0.5)
    expect: { value: 0.5, tolerance: 0.00000001 }
    setup:
      params: { mode: cage }
  - id: dielectric-cylinder
    statement: >-
      A cylinder of permittivity 4ε₀ in a uniform field E₀ carries inside it the uniform field 2E₀/(1 + ε/ε₀) =
      0.4 within 0.01, the staircased surface's error at 128 cells.
    readout: E inside the cylinder (mean over its inner half), measured
    expect: { against: 'E inside 2E₀/(1 + ε/ε₀), the closed form', tolerance: 0.01 }
    setup:
      params: { mode: cylinder }
data:
  - id: electrodes
    title: Your electrodes
    kind: table
    accepts: [csv, json]
    columns:
      - { key: x0, unit: box width, min: 0, max: 1 }
      - { key: y0, unit: box width, min: 0, max: 1 }
      - { key: x1, unit: box width, min: 0, max: 1 }
      - { key: y1, unit: box width, min: 0, max: 1 }
      - { key: v, unit: potential, min: -100, max: 100 }
    rows: { min: 1, max: 12 }
    bytes: 8192
    replaces: mode
    ignores: [eps2]
    url_bytes: 1800
    note: Each row is a rectangular electrode from (x0, y0) to (x1, y1) in the unit box, held at v; the box's edge is grounded, later rows override earlier ones where they overlap, and each electrode's charge is measured by Gauss's law on the grid.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: grid-and-solver-in-range, statement: 'cells is an integer from 2 to 32, tol a number from 1e-10 to 0.01 and max_iterations an integer from 1 to 5000, the package''s declared bounds.' }
  - { id: charges-inside-the-box, statement: 'At most 16 charges, each at an interior node (i and j from 1 to cells − 1) with q within ±1e6.' }
  - { id: electrodes-in-range, statement: 'At most 8 electrodes, each with integer corners i0, j0, i1, j1 and a potential v within ±1e6.' }
  oracle: poisson-gauss-seidel
  properties:
  - held-nodes-held
  - residual-recomputes
  - potential-matches-gauss-seidel
  - solve-counts-follow
  trace:
    path: residuals
    adapter: cg-residuals
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, over exact rationals, the maximum principle for the five-point equations, that they have one solution at most, that a potential missing each of them by at most r is within r·c²/8 of it, and that any solution lies within the stated tolerance of every reference value. Nothing proves that a solution exists, that conjugate gradients converge, or that algorithm.rhai computes its residual rightly; the Rhai is conformance-tested against a Gauss–Seidel solve written apart from it within the bound the operator's least eigenvalue gives, and every MCP answer is certified by its residual recomputed from the potential.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.PoissonGrid
      title: Poisson's equation on a grid, the reference cases stated to Lean
      statement: 'Answers {cells} {charges[i,j,q]} {electrodes[i0,j0,i1,j1,v]} {phi_at[i,j,value]} {tolerance}'
      proof: 'accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'phi[k] += alpha * d[k];', replace: 'phi[k] += 0.5 * alpha * d[k];' }
    editViolates: residual-recomputes
    editLabel: the recomputed residual
    stepWord: Iteration
    lieViolates: [residual-recomputes, potential-matches-gauss-seidel]
---

Poisson's equation solved on a grid inside a grounded box: a line charge, a coaxial cable, a charge outside a conducting ring, and a dielectric cylinder in a uniform field.

**The grid.** The unit square is sampled at n × n nodes. At each free node the five-point operator Σ ε_f(φ − φ_neighbour)/h², summed over its four faces, must equal the charge density there; ε on a face is the harmonic mean of its two nodes, which keeps the normal component of D continuous across a boundary between materials. Conductors are nodes held at their potential, and the box's edge is held at zero. The free nodes then form one symmetric positive-definite linear system, solved by conjugate gradients with a diagonal preconditioner until the residual is 10⁻¹⁰ of the right-hand side. The solve runs a few dozen iterations a frame, and the picture replays it: the coloured bands are equipotentials, sharpening as the residual falls.

**What is measured.** The charge on a conductor is the flux out of it, the operator applied at its own nodes: Gauss's law, exact on the grid. A capacitance is that charge over the potential. The energy is summed two ways, over the field on every face and over the sources, and the two agree once the solve has converged. The field is the potential's central difference.

**Against the few closed forms.** A line charge in a grounded square has an exact potential as a sine series in one direction with hyperbolic functions in the other; the grid matches it at second order in the spacing away from the charge. A coaxial pair has capacitance 2πε/ln(b/a), approached slowly because round conductors become staircases of nodes. A ring held at a potential leaves its inside at that potential, with no field at all, whatever stands outside: the cage. A dielectric cylinder in a uniform field has a uniform field inside, 2/(1 + ε/ε₀) of the applied one. The same field summed charge by charge in open space is #/p/charges-and-field-lines; the same operator is the pressure solve of #/p/stable-fluids.

**Your electrodes.** A table of rectangles, each with a potential, is placed in the box and solved; the charge on each is measured by Gauss's law and the energy two ways. The table stays in the browser.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `cells` | integer | 8 | 2 to 32 |
| `charges` | json | [{"i":3,"j":4,"q":1.5}] | at most 16 items |
| `electrodes` | json | [{ 5 fields }] | at most 8 items |
| `max_iterations` | integer | 500 | 1 to 5000 |
| `tol` | number | 1e-10 | 1e-10 to 0.01 |

## Result of the reference request

| Field | Value |
|---|---|
| `converged` | true |
| `free` | 44 |
| `iterations` | 22 |
| `nodes` | 9 |
| `phi` | [[0.0, 0.0, 0.0, 0.0, … 9 items], [0.0, 0.03806242612570549, 0.07319085758682436, 0.09832843722044048, … 9 items], [0.0, 0.07905884690707587, 0.15637256700567184, 0.21571420681090192, … 9 items], [0.0, 0.1218003944825145, 0.2575263567296209, 0.393067757287737, … 9 items], … 9 items] |
| `residual` | 4.05749601522135e-11 |
| `residuals` | [1.0, 0.5562381022963826, 0.4521670018314196, 0.35844211164731415, … 23 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `converged`, `free`, `iterations`, `nodes`, `residual`
- a grid of `phi`
- a chart of `residuals`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.poisson-grid) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/poisson-grid) |
| CLI | `echo '{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"i1":6,"j0":2,"j1":6,"v":0.25}],"max_iterations":500,"tol":1e-10}' \| just capabilities invoke algoglyph.poisson-grid -` |
| Rhai | `poisson_grid(#{ … })` or `invoke("algoglyph.poisson-grid", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.poisson-grid/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_poisson-grid` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
