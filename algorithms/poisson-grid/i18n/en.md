---
schema: algoglyph.i18n/v1
id: poisson-grid
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Most electrostatics problems, a cable with an odd cross-section, a sensor near a grounded case, an
electrode array, have no closed form. A grid turns Poisson's equation into one linear equation per
node, and conjugate gradients solves that sparse, symmetric system in a few dozen sweeps instead of
the cubic cost of elimination. The same solve is the pressure step of fluid simulation and the
steady state of diffusion, so it is worth knowing when to trust its residual.

## steps

1. Sample the unit box at `(cells + 1)²` nodes; hold the edge at 0 and every electrode node at its potential.
2. Put each charge `q` at its node as a density.
3. Start from zero on the free nodes; the starting residual `b` is the charge plus the pull of the held neighbours.
4. Run conjugate gradients with a Jacobi preconditioner: a search direction, the step `α` along it, the new residual, the next direction.
5. Stop when the relative residual is at most `tol`, or after `max_iterations`.

```math
\rho = \frac{q}{h^2}, \qquad \frac{\lVert \rho - A \varphi \rVert}{\lVert b \rVert} \le \mathrm{tol}
```

A charge q at a node counts as the density ρ over a square of the side h. The run stops when what the
operator A leaves of ρ at the potential φ is small beside the starting residual b.

## complexity-interpretation

Each iteration applies the five-point operator once to every free node, O(n²) work on an n × n grid.
Conjugate gradients needs about O(n) iterations for this operator, so the solve is O(n³), far below
the O(n⁶) of eliminating the n² unknowns. `iterations` counts them and `residuals` shows the
convergence; the residual is not monotone, because the preconditioned method minimises another norm.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/poisson-grid) and run the
reference request below: a charge beside a held plate on an 8-cell grid. Watch the residual fall
over the iterations. Then raise `cells` to 32 and see the iteration count grow roughly in proportion,
and loosen `tol` to 1e-4 to see how many iterations the last digits cost.

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"j0":2,"i1":6,"j1":6,"v":0.25}],"tol":0.0000000001,"max_iterations":500}
```

## teaching

Ask learners where the potential is largest before they run, and why the plate's nodes do not move.
The broken exercise moves the potential only half way along each search direction while the residual
recurrence assumes the full step: the solve still reports convergence, so only the residual
recomputed from the potential itself, and the independent Gauss–Seidel solution, expose it. Say
aloud that the Lean file proves what a small residual is worth, not that the solve reaches one; the
certificate is the recomputed residual, and the
operator's least eigenvalue turns it into a bound on the error.

## accessibility

The IDE shows the trace as a table, one row per iteration with its relative residual, so the
convergence reads as numbers, never only as a curve. The result's `phi` is a grid of plain numbers,
row by row, and `iterations`, `residual` and `converged` are single values a screen reader announces.
The Step slider moves through the iterations with the arrow keys.

## objective.series-check

Solve Poisson's equation on a grid and check it against an independent series solution, at the expected second order.

## objective.flux-and-capacitance

Measure a conductor's charge as the flux out of it, and a capacitance as charge over potential.

## objective.cage

See that no field enters a closed conductor, whatever charges sit outside.

## objective.dielectric

Watch a dielectric weaken the field inside it by 2/(1 + ε/ε₀).

## misconception.shielding-needs-ground

A conductor's shielding does not need it to be grounded; held at any potential, its inside is at that potential throughout.

## misconception.uniform-error

The grid's error is not uniform; it is largest near sources and curved surfaces drawn as staircases.

## misconception.boundary-inwards

The iterations do not converge from the boundary inwards in order; conjugate gradients corrects every scale at once, the fine ones first.
