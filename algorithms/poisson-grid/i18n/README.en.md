---
# Derived by `node scripts/i18n.mjs --write` from algorithms/poisson-grid (i18n/*.md, algorithm.rhai, contract.json), algorithms/poisson-grid/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: poisson-grid
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Poisson's equation on a grid by conjugate gradients

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/poisson-grid?file=algorithms%2Fpoisson-grid%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The potential in a grounded square box with line charges and electrodes, as on the plate: −∇²φ = ρ sampled at (cells + 1)² nodes with spacing h = 1/cells, the box's edge held at 0, each electrode a rectangle of interior nodes held at its potential (a later electrode wins where two overlap), and the free nodes solved by conjugate gradients with a Jacobi preconditioner until the relative residual ‖ρ − Aφ‖ / ‖b‖ is at most `tol`.

## Motivation

Most electrostatics problems, a cable with an odd cross-section, a sensor near a grounded case, an
electrode array, have no closed form. A grid turns Poisson's equation into one linear equation per
node, and conjugate gradients solves that sparse, symmetric system in a few dozen sweeps instead of
the cubic cost of elimination. The same solve is the pressure step of fluid simulation and the
steady state of diffusion, so it is worth knowing when to trust its residual.

## How it works

A charge q at node (i, j) is a density q / h² there. (Aφ) at a node is the five-point difference (4φ − the four neighbours) / h². `residuals` is the relative residual before the first iteration and after each one, as the recurrence carries it; `iterations` counts them and `converged` says whether the last one is within `tol`. `phi[j][i]` is the potential at node (i, j). Only the four arithmetic operations and the square root are used, each rounded correctly by IEEE 754, so the numbers are the same on every machine.

### Step by step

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

## Assumptions

- cells is an integer from 2 to 32, tol a number from 1e-10 to 0.01 and max_iterations an integer from 1 to 5000, the package's declared bounds.
- At most 16 charges, each at an interior node (i and j from 1 to cells − 1) with q within ±1e6.
- At most 8 electrodes, each with integer corners i0, j0, i1, j1 and a potential v within ±1e6.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `cells` | integer | `8` | from 2, to 32 | grid cells across the box; the grid has cells + 1 nodes a side |
| `charges` | list of records (i, j, q) | `[{"i":3, "j":4, "q":1.5}]` | at most 16 items | line charges at interior nodes: i and j from 1 to cells − 1, q within ±1e6 |
| `electrodes` | list of records (i0, i1, j0, j1, v) | `[{"i0":6, "i1":6, "j0":2, "j1":6, "v":0.25}]` | at most 8 items | rectangles of interior nodes, i0..i1 by j0..j1, held at potential v within ±1e6 |
| `max_iterations` | integer | `500` | from 1, to 5000 | the most conjugate-gradient iterations run |
| `tol` | number | `1e-10` | from 1e-10, to 0.01 | the relative residual the solve stops at |

## Output

| Field | Type |
|---|---|
| `converged` | yes or no |
| `free` | integer |
| `iterations` | integer |
| `nodes` | integer |
| `phi` | [array] |
| `residual` | number |
| `residuals` | list of numbers |

## Complexity

**O(n) conjugate-gradient iterations of O(n²) work each on an n × n grid**

Each iteration applies the five-point operator once to every free node, O(n²) work on an n × n grid.
Conjugate gradients needs about O(n) iterations for this operator, so the solve is O(n³), far below
the O(n⁶) of eliminating the n² unknowns. `iterations` counts them and `residuals` shows the
convergence; the residual is not monotone, because the preconditioned method minimises another norm.

## Learning objectives

- Solve Poisson's equation on a grid and check it against an independent series solution, at the expected second order.
- Measure a conductor's charge as the flux out of it, and a capacitance as charge over potential.
- See that no field enters a closed conductor, whatever charges sit outside.
- Watch a dielectric weaken the field inside it by 2/(1 + ε/ε₀).

## Common misconceptions

- A conductor's shielding does not need it to be grounded; held at any potential, its inside is at that potential throughout.
- The grid's error is not uniform; it is largest near sources and curved surfaces drawn as staircases.
- The iterations do not converge from the boundary inwards in order; conjugate gradients corrects every scale at once, the fine ones first.

## Exercises

- **half-step** · Move the potential only half way along each search direction while the residual recurrence still assumes the full step, then run it and read which property the independent oracle names. The solve still reports convergence.
- **check-lies** · The same half step with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/poisson-grid) and run the
reference request below: a charge beside a held plate on an 8-cell grid. Watch the residual fall
over the iterations. Then raise `cells` to 32 and see the iteration count grow roughly in proportion,
and loosen `tol` to 1e-4 to see how many iterations the last digits cost.

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"j0":2,"i1":6,"j1":6,"v":0.25}],"tol":0.0000000001,"max_iterations":500}
```

## What the independent oracle checks

- `held-nodes-held`: phi is (cells + 1) × (cells + 1), the box's edge is at 0 and every electrode node at its potential
- `residual-recomputes`: the relative residual ‖ρ − Aφ‖ / ‖b‖, recomputed from phi, is within tol (a hundredth of it and 1e-13 to spare) when converged
- `potential-matches-gauss-seidel`: phi is within (the claimed residual + Gauss–Seidel's) / λ_min of the Gauss–Seidel solution, the bound the operator's least eigenvalue gives
- `solve-counts-follow`: iterations is the number of residuals after the first, residual the last of them, and nodes and free count the grid

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, over exact rationals, the maximum principle for the five-point equations, that they have one solution at most, that a potential missing each of them by at most r is within r·c²/8 of it, and that any solution lies within the stated tolerance of every reference value. Nothing proves that a solution exists, that conjugate gradients converge, or that algorithm.rhai computes its residual rightly; the Rhai is conformance-tested against a Gauss–Seidel solve written apart from it within the bound the operator's least eigenvalue gives, and every MCP answer is certified by its residual recomputed from the potential.

## Teaching notes

Ask learners where the potential is largest before they run, and why the plate's nodes do not move.
The broken exercise moves the potential only half way along each search direction while the residual
recurrence assumes the full step: the solve still reports convergence, so only the residual
recomputed from the potential itself, and the independent Gauss–Seidel solution, expose it. Say
aloud that the Lean file proves what a small residual is worth, not that the solve reaches one; the
certificate is the recomputed residual, and the
operator's least eigenvalue turns it into a bound on the error.

## Accessibility

The IDE shows the trace as a table, one row per iteration with its relative residual, so the
convergence reads as numbers, never only as a curve. The result's `phi` is a grid of plain numbers,
row by row, and `iterations`, `residual` and `converged` are single values a screen reader announces.
The Step slider moves through the iterations with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"i1":6,"j0":2,"j1":6,"v":0.25}],"max_iterations":500,"tol":1e-10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.poisson-grid) · [its plate](https://korczis.github.io/algoglyph/#/p/poisson-grid) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/poisson-grid?file=algorithms%2Fpoisson-grid%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"i1":6,"j0":2,"j1":6,"v":0.25}],"max_iterations":500,"tol":1e-10}' \| just capabilities invoke algoglyph.poisson-grid -` |
| HTTP | `POST /capabilities/algoglyph.poisson-grid/invoke` (`just capabilities http`) |
| MCP | `algoglyph_poisson-grid` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:9e3cb05cac5812d07b0d0053256e9f7f3c9e4ce634b3f861dff5b2d411e9864c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/poisson-grid/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:fa4dd8751f42b9c95521ef39f258461462aa10254fdc187311f4fbad04e1fb5b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
