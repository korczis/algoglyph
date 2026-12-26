/-!
# Kepler's equation, in Lean 4

What the answer of `algorithm.rhai` means, over exact rationals, in Lean 4 core (no Mathlib): the
equation `E - e sin E = M`, its residual, and how near a small residual puts an answer to the root.
Core Lean has no sine, so the theorems hold for every function `s` that changes by no more than
its argument does (`Lipschitz`), which the sine is known to satisfy.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `distance_le_residuals`: two anomalies are no farther apart than their residuals over `1 - e`.
- `root_unique`: for an eccentricity from 0 to below 1 the equation has one root at most.
- `root_near`: an answer whose residual is at most `(1 - e) b` lies within `b` of the root.
- The reference cases (`cases.lean`): for every such function within 1e-15 of the sine's Taylor
  polynomial of degree 47 at the stated anomaly, the root lies within the stated tolerance of it.

Not proved:
- That the sine is such a function, or that its Taylor polynomial is that near: both are known
  analysis, and need real numbers this file does not have.
- That a root exists over the rationals. The theorems speak of any root there is.
- Newton's method: neither that it converges, nor how many steps it takes. The oracle replays them.
- The true anomaly, the radius, and anything about `algorithm.rhai` itself, which computes in 64-bit
  floating point.
-/

namespace Algoglyph.KeplerOrbits

def absolute (x : Rat) : Rat := if x < 0 then -x else x

theorem absolute_le {x b : Rat} : absolute x ≤ b ↔ -b ≤ x ∧ x ≤ b := by
  unfold absolute; split <;> constructor <;> intro h <;> grind

/-- What of the sine the uniqueness rests on: it changes by no more than its argument does. -/
def Lipschitz (s : Rat → Rat) : Prop := ∀ x y, absolute (s x - s y) ≤ absolute (x - y)

/-- How far `E` misses Kepler's equation `E - e sin E = M`. -/
def residual (s : Rat → Rat) (e m x : Rat) : Rat := x - e * s x - m

/-- Two eccentric anomalies are no farther apart than their residuals, over `1 - e`. -/
theorem distance_le_residuals {s : Rat → Rat} (hs : Lipschitz s) {e m x y : Rat} (h0 : 0 ≤ e) :
    (1 - e) * absolute (x - y) ≤ absolute (residual s e m x - residual s e m y) := by
  have h := hs x y
  have k : e * absolute (s x - s y) ≤ e * absolute (x - y) := Rat.mul_le_mul_of_nonneg_left h h0
  have a : e * (s x - s y) ≤ e * absolute (s x - s y) :=
    Rat.mul_le_mul_of_nonneg_left (absolute_le.1 Rat.le_refl).2 h0
  have b : e * -(s x - s y) ≤ e * absolute (s x - s y) :=
    Rat.mul_le_mul_of_nonneg_left (by have := (absolute_le.1 (Rat.le_refl (a := absolute (s x - s y)))).1; grind) h0
  generalize absolute (s x - s y) = q at *
  unfold residual absolute at *
  split at k <;> split <;> grind

/-- Kepler's equation has one root at most, below the eccentricity 1. -/
theorem root_unique {s : Rat → Rat} (hs : Lipschitz s) {e m x y : Rat} (h0 : 0 ≤ e) (h1 : e < 1)
    (hx : residual s e m x = 0) (hy : residual s e m y = 0) : x = y := by
  have h := distance_le_residuals hs (m := m) (x := x) (y := y) h0
  rw [hx, hy] at h
  have z : absolute (x - y) ≤ 0 := by
    refine Rat.not_lt.1 fun p => ?_
    have := Rat.mul_pos (show 0 < 1 - e by grind) p
    unfold absolute at h this
    grind
  have := absolute_le.1 z
  grind

/-- An answer whose residual is small is near the root: within the residual over `1 - e`. -/
theorem root_near {s : Rat → Rat} (hs : Lipschitz s) {e m x root b : Rat} (h0 : 0 ≤ e) (h1 : e < 1)
    (hr : residual s e m root = 0) (hx : absolute (residual s e m x) ≤ (1 - e) * b) :
    absolute (x - root) ≤ b := by
  have h := distance_le_residuals hs (m := m) (x := x) (y := root) h0
  rw [hr, show residual s e m x - 0 = residual s e m x by grind] at h
  refine Rat.not_lt.1 fun p => ?_
  have := Rat.mul_lt_mul_of_pos_left p (show 0 < 1 - e by grind)
  grind

/-! ## The reference cases -/

/-- The Taylor polynomial of the sine at 0, of degree `2 n - 1`, term by term. -/
def taylor (n : Nat) (x : Rat) : Rat :=
  ((List.range n).foldl (fun (acc : Rat × Rat) k =>
    (acc.1 + acc.2, -acc.2 * x * x / (((2 * k + 2) * (2 * k + 3) : Nat) : Rat))) (0, x)).1

/-- What an answer states: for every function that is 1-Lipschitz and near the Taylor polynomial at
the stated anomaly, as the sine is, a root of Kepler's equation lies within the tolerance of it. -/
def Answers (e m anomaly tolerance : Rat) : Prop :=
  ∀ s, Lipschitz s → absolute (s anomaly - taylor 24 anomaly) ≤ 1 / 10 ^ 15 →
    ∀ root, residual s e m root = 0 → absolute (anomaly - root) ≤ tolerance

theorem answers_of_residual {e m anomaly tolerance : Rat}
    (h : 0 ≤ e ∧ e < 1 ∧ absolute (anomaly - e * taylor 24 anomaly - m) + e * (1 / 10 ^ 15) ≤
      (1 - e) * tolerance) : Answers e m anomaly tolerance := by
  intro s hs near root hr
  refine root_near hs h.1 h.2.1 hr ?_
  have n := absolute_le.1 near
  have a : e * (s anomaly - taylor 24 anomaly) ≤ e * (1 / 10 ^ 15) :=
    Rat.mul_le_mul_of_nonneg_left n.2 h.1
  have b : e * -(1 / 10 ^ 15) ≤ e * (s anomaly - taylor 24 anomaly) :=
    Rat.mul_le_mul_of_nonneg_left n.1 h.1
  have c := h.2.2
  have d := absolute_le.1 (Rat.le_refl (a := absolute (anomaly - e * taylor 24 anomaly - m)))
  rw [absolute_le]
  unfold residual
  constructor <;> grind

end Algoglyph.KeplerOrbits
