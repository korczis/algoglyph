---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kepler-orbits (i18n/*.md, algorithm.rhai, contract.json), algorithms/kepler-orbits/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kepler-orbits
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Kepler's equation by Newton's method

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/kepler-orbits?file=algorithms%2Fkepler-orbits%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Where a body on an ellipse is at a given time: solve Kepler's equation M = E − e·sin E for the eccentric anomaly E by Newton's method, then read the true anomaly ν (the angle from perihelion seen from the focus) and the distance r = 1 − e·cos E in units of the semimajor axis.

## Motivation

The plate integrates orbits step by step; Kepler's equation says where a body on an ellipse is at a
given time without integrating at all. It is how ephemerides, satellite passes and the timing of a
comet's return are computed, and it is the closed form the integrator's orbits are checked against.
The equation has no solution in elementary functions, so it is solved numerically, and Newton's
method does it in a handful of steps from a good start.

## How it works

Newton starts at E₀ = M when e < 0.8 and at E₀ = π otherwise, steps E ← E − f(E)/f′(E) with f(E) = E − e·sin E − M and f′(E) = 1 − e·cos E, and stops once |f(E)| ≤ `tol` (at most 50 steps). `steps` holds every iterate with its f; `iterations` counts the Newton steps taken. ν = 2·atan2(√(1 + e)·sin(E/2), √(1 − e)·cos(E/2)), taken in [0, 2π). The sine, cosine and arctangent are computed here from their series after an exact range reduction, with only the four arithmetic operations and the square root, so every machine gets the same bits.

### Step by step

1. Start at `E = M` when `e < 0.8`, else at `E = π`.
2. Compute `f(E)`, how far `E` is from solving the equation, and stop when its size is at most `tol`.
3. Otherwise take Newton's step and go back to 2.
4. From the final `E`, read the true anomaly `ν`.
5. Read the distance `r`, in units of the semimajor axis.

```math
f(E) = E - e \sin E - M, \qquad E \leftarrow E - \frac{f(E)}{1 - e \cos E}
```

The function f is nothing where E solves the equation for the eccentricity e and the mean anomaly M.
Newton's step takes f over its slope off E.

```math
x = \sqrt{1 - e}\,\cos \frac{E}{2}, \qquad y = \sqrt{1 + e}\,\sin \frac{E}{2}, \qquad \nu = 2 \operatorname{atan2}(y, x), \qquad r = 1 - e \cos E
```

The true anomaly ν is twice the angle of the point x, y, and r is the distance from the focus.

## Assumptions

- eccentricity is a number from 0 to 0.99, mean_anomaly from 0 to 2π and tol from 1e-12 to 0.001, the package's declared bounds.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `eccentricity` | number | `0.5` | from 0, to 0.99 | the orbit's eccentricity e, from 0 (a circle) to 0.99 |
| `mean_anomaly` | number | `1.25` | from 0, to 6.283185307179586 | the mean anomaly M in radians, 2π·(time since perihelion)/period |
| `tol` | number | `1e-12` | from 1e-12, to 0.001 | the largest \|E − e·sin E − M\| accepted |

## Output

| Field | Type |
|---|---|
| `eccentric_anomaly` | number |
| `iterations` | integer |
| `radius` | number |
| `residual` | number |
| `steps` | list of records (e_anomaly, f, k) |
| `true_anomaly` | number |

## Complexity

**O(steps) per orbit, ten perihelia at 2000 steps per time 2π; scattering O(particles × ~850 RK4 steps)**

Newton's method converges quadratically near the root: each step roughly doubles the correct digits,
so three to five steps reach 1e-12 for most orbits. Near e = 1 and M = 0 the derivative 1 − e·cos E
is small at the start and the first steps are slow, which is why the start moves to π for eccentric
orbits; `iterations` counts the steps and `steps` shows every iterate.

## Learning objectives

- Measure a period and a semimajor axis from an integrated orbit and check that T² grows as a³.
- See equal areas swept in equal times, and tie it to the angular momentum a central force keeps.
- Find by experiment that only the inverse square and the linear spring give closed orbits for every launch.
- Separate a real perihelion advance from the one an integrator makes up, by running both.
- Read Rutherford's sin⁻⁴(θ/2) law off the counts of a simulated beam.

## Common misconceptions

- The period does not depend on the eccentricity; two orbits of the same semimajor axis take the same time however stretched one is.
- A symplectic integrator does not conserve energy exactly; its error stays bounded instead of growing, while the step-by-step error of an ordinary method accumulates.
- A slowly turning ellipse is not a sign of a third body; any small departure from the inverse square does it.
- Back-scattering is not a head-on collision only; a fraction (κ/v₀² b_max)² of a uniform beam is turned by more than 90°.

## Exercises

- **fixed-point** · Drop the derivative from the update, so each step is the fixed-point iteration E = M + e·sin E, then run it and read which property the independent oracle names. The answer still satisfies Kepler's equation.
- **check-lies** · The same fixed-point update with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/kepler-orbits) and run the
reference request below. Read how |f| shrinks from step to step: the exponent roughly doubles. Then
set the eccentricity to 0.967, Halley's comet, with a mean anomaly of 0.1, and count the extra steps;
finally set it to 0 and see the answer arrive before any step, because E = M on a circle.

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":0.000000000001}
```

## What the independent oracle checks

- `kepler-equation-holds`: |E − e·sin E − M| is within tol, with the host's sine
- `matches-bisection`: E is within (tol + slack) / (1 − e) of the root bisection finds, the bound f′ ≥ 1 − e gives
- `true-anomaly-matches`: ν lies in [0, 2π) and tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2), checked without a division
- `radius-is-one-minus-e-cos-e`: the radius is 1 − e·cos E, in units of the semimajor axis
- `steps-are-newton`: the iterates start at M (e < 0.8) or π, each is a Newton step E − f/f′ from the last, each f recomputes, and the last is the answer

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, over exact rationals and for every function that changes by no more than its argument does, as the sine is known to, that Kepler's equation has one root at most below the eccentricity 1, that an answer lies within its residual over 1 − e of the root, and that each reference anomaly is within its tolerance of the root. Nothing proves that the sine is such a function, that Newton's method converges, or that algorithm.rhai computes the residual rightly; the Rhai is conformance-tested against bisection with the host's sine, and every MCP answer is certified by |E − e·sin E − M| ≤ tol.

## Teaching notes

Ask learners to sketch f(E) for e = 0.5 before they run: it is increasing, so there is exactly one
root. The broken exercise drops the derivative from the update, turning Newton's method into the
fixed-point iteration E = M + e·sin E: the answer still satisfies Kepler's equation, so only the
replay of every step as a Newton step exposes it. Say aloud that the Lean
file proves the root unique and a small residual near it, not that Newton's method gets there; the
sine and cosine are computed from their series so that every machine gets the same bits.

## Accessibility

The IDE shows the trace as a table, one row per iterate with its eccentric anomaly and f(E), so the
convergence reads as numbers, never only as a picture. The result's `eccentric_anomaly`,
`true_anomaly`, `radius` and `iterations` are single values a screen reader announces. The Step
slider moves through the iterates with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":1e-12}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kepler-orbits) · [its plate](https://korczis.github.io/algoglyph/#/p/kepler-orbits) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/kepler-orbits?file=algorithms%2Fkepler-orbits%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"eccentricity":0.5,"mean_anomaly":1.25,"tol":1e-12}' \| just capabilities invoke algoglyph.kepler-orbits -` |
| HTTP | `POST /capabilities/algoglyph.kepler-orbits/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kepler-orbits` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:7b6182b17f38e8c5b25b4fe316075329fc0e6eca8a10fe9575dc0cc445c4c267` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/kepler-orbits/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a03bb23f734a0e5e26999e9d9520314b47a12b6de8a2cae4a7623b47686e5a1c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
