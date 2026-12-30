---
schema: algoglyph.i18n/v1
id: kepler-orbits
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

The plate integrates orbits step by step; Kepler's equation says where a body on an ellipse is at a
given time without integrating at all. It is how ephemerides, satellite passes and the timing of a
comet's return are computed, and it is the closed form the integrator's orbits are checked against.
The equation has no solution in elementary functions, so it is solved numerically, and Newton's
method does it in a handful of steps from a good start.

## steps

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

## complexity-interpretation

Newton's method converges quadratically near the root: each step roughly doubles the correct digits,
so three to five steps reach 1e-12 for most orbits. Near e = 1 and M = 0 the derivative 1 − e·cos E
is small at the start and the first steps are slow, which is why the start moves to π for eccentric
orbits; `iterations` counts the steps and `steps` shows every iterate.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/kepler-orbits) and run the
reference request below. Read how |f| shrinks from step to step: the exponent roughly doubles. Then
set the eccentricity to 0.967, Halley's comet, with a mean anomaly of 0.1, and count the extra steps;
finally set it to 0 and see the answer arrive before any step, because E = M on a circle.

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":0.000000000001}
```

## teaching

Ask learners to sketch f(E) for e = 0.5 before they run: it is increasing, so there is exactly one
root. The broken exercise drops the derivative from the update, turning Newton's method into the
fixed-point iteration E = M + e·sin E: the answer still satisfies Kepler's equation, so only the
replay of every step as a Newton step exposes it. Say aloud that the Lean
file proves the root unique and a small residual near it, not that Newton's method gets there; the
sine and cosine are computed from their series so that every machine gets the same bits.

## accessibility

The IDE shows the trace as a table, one row per iterate with its eccentric anomaly and f(E), so the
convergence reads as numbers, never only as a picture. The result's `eccentric_anomaly`,
`true_anomaly`, `radius` and `iterations` are single values a screen reader announces. The Step
slider moves through the iterates with the arrow keys.

## objective.kepler-third-law

Measure a period and a semimajor axis from an integrated orbit and check that T² grows as a³.

## objective.equal-areas

See equal areas swept in equal times, and tie it to the angular momentum a central force keeps.

## objective.bertrand

Find by experiment that only the inverse square and the linear spring give closed orbits for every launch.

## objective.real-or-numerical-advance

Separate a real perihelion advance from the one an integrator makes up, by running both.

## objective.rutherford

Read Rutherford's sin⁻⁴(θ/2) law off the counts of a simulated beam.

## misconception.period-and-eccentricity

The period does not depend on the eccentricity; two orbits of the same semimajor axis take the same time however stretched one is.

## misconception.symplectic-conserves

A symplectic integrator does not conserve energy exactly; its error stays bounded instead of growing, while the step-by-step error of an ordinary method accumulates.

## misconception.turning-means-third-body

A slowly turning ellipse is not a sign of a third body; any small departure from the inverse square does it.

## misconception.backscatter-head-on

Back-scattering is not a head-on collision only; a fraction (κ/v₀² b_max)² of a uniform beam is turned by more than 90°.
