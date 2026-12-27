import Mathlib.Analysis.Calculus.IteratedDeriv.Defs
import Mathlib.Analysis.Real.Pi.Bounds
import Mathlib.MeasureTheory.Integral.IntervalIntegral.FundThmCalculus

/-!
# Trapezoids and Simpson's parabolas: what each rule gets exactly right, and by how much it errs

The engine's two composite rules, over the real numbers: the same step width, the same loop from
`1` to `n - 1` with the weights `4` and `2`, the same evaluation count, and the same refusal of an
odd number of panels. The integral is Mathlib's interval integral. `h` below is `(b - a) / n`,
`n` is at least 1, and it is even wherever Simpson's rule is meant.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `simpson_exact_cubic`: Simpson's rule returns the integral of every cubic, exactly, on every
  interval (`b < a` included) and every even `n`, after `n + 1` evaluations.
- `simpson_quartic`, `simpson_not_exact_quartic`: on a quartic it is off by exactly
  `2 c₄ (b - a) h⁴ / 15`, so on `x⁴` it is wrong for every `n` unless `a = b`: degree three is
  the limit.
- `simpson_error`: the error is at most `(b - a) M h⁴ / 180` when `|f⁗| ≤ M` on `[a, b]`; `x⁴`,
  whose fourth derivative is 24, attains it (`simpson_not_exact_quartic`).
- `simpson_estimate`: the error is `h⁴ (f‴(b) - f‴(a)) / 180`, the estimate the page uses, up to
  `(b - a) M h⁶ / 1512` when the sixth derivative is at most `M`.
- `simpson_halving`: twice the panels divide the error by sixteen, up to a term of order `h⁶`.
- `trapezoid_error`, `trapezoid_estimate`, `trapezoid_halving`: the same for the trapezoids, with
  `(b - a) M h² / 12`, `h² (f'(b) - f'(a)) / 12` and a factor of four.
- `trapezoid_cubic`: on a cubic the trapezoids' error is that `h²` term exactly.
- `simpson_page_cubic`, `trapezoid_page_cubic`: on the page's cubic over `[0, 3]` Simpson gives
  5.25 for every even `n`, and the trapezoids give `5.25 + 3h²/4`.
- `simpson_sine`, `simpson_sine_1024`: on `sin x` over `[0, π]` Simpson's error is `h⁴/90` up to
  `π h⁶ / 1512`, and on 1,024 panels it is `9.8437e-13` to within `5e-18`: every digit
  shown is right.
- `simpson_is_parabola_area`, `parabola_nodes`: the value is the area under the parabolas the
  plate draws, each through the three nodes of two neighbouring panels.
- `simpson_linear`, `simpson_adjacent`, `simpson_weights`: the rule is linear in the integrand,
  adds up over adjacent intervals cut at one width, and its weights sum to `b - a`.
- `simpson_odd`: an odd `n` is refused.

Not proved:
- Anything about `algorithm.rhai`: the package has none yet. The model follows `trapezoid` and
  `simpson` in `src/kernels/numeric/simpson-quadrature.ts`, and it is not that code.
- Rounding. The engine computes in floating point and every theorem here is about real numbers, so
  nothing covers the page's bound `5.97e-13` for the cubic, its tolerance `2.28e-13` for the sine,
  or any digit a reader sees. The engine's sine, π and nodes `a + i h` are rounded too.
- `n = 0`, where the engine divides by zero and Lean's division gives 0: the theorems ask `0 < n`.
- The rates on a function without the derivatives asked for. `simpson_error` and its kin need `f`
  smooth on the whole line, so `√x` on `[0, 1]`, which breaks both rates, is outside them, and
  that it breaks them is not proved.
- A bound `M` for the page's sharp peak and for `x sin 7x`, and the closed forms the engine compares
  them and `√x` with. The theorems hold for the first two with any `M` a reader supplies.
- The fitted slopes near -2 and -4: the halving theorems give the factors behind them, but no limit
  is stated, and none of the kind holds where the leading term vanishes (`f‴(b) = f‴(a)`). The fit,
  the chart and the drawing are the engine's.
-/

namespace Algoglyph.SimpsonQuadrature

open Set MeasureTheory intervalIntegral

/-! ## The engine's two rules -/

/-- What a rule returns, with the evaluations of `f` that the engine's meter counts. -/
@[ext] structure Run where
  value : ℝ
  evals : ℕ

/-- `const h = (b - a) / n`. -/
noncomputable def width (a b : ℝ) (n : ℕ) : ℝ := (b - a) / n

/-- `for (let i = …; i < n; i++) s += term(i)`; a term evaluates `f` once. -/
noncomputable def loop (term : ℕ → ℝ) (n i : ℕ) (st : ℝ × ℕ) : ℝ × ℕ :=
  if i < n then loop term n (i + 1) (st.1 + term i, st.2 + 1) else st
termination_by n - i

/-- Composite trapezoid rule with `n` panels. -/
noncomputable def trapezoid (f : ℝ → ℝ) (a b : ℝ) (n : ℕ) : Run :=
  let h := width a b n
  let r := loop (fun i => f (a + i * h)) n 1 ((f a + f b) / 2, 2)
  ⟨r.1 * h, r.2⟩

/-- Composite Simpson rule with `n` panels; `none` is the engine's `RangeError` on an odd `n`. -/
noncomputable def simpson (f : ℝ → ℝ) (a b : ℝ) (n : ℕ) : Option Run :=
  if n % 2 = 1 then none else
    let h := width a b n
    let r := loop (fun i => (if i % 2 = 1 then 4 else 2) * f (a + i * h)) n 1 (f a + f b, 2)
    some ⟨r.1 * h / 3, r.2⟩

/-! ## The loop, summed by panels -/

/-- The trapezoid on `[x, x + h]`. -/
noncomputable def panel (f : ℝ → ℝ) (x h : ℝ) : ℝ := h / 2 * (f x + f (x + h))

/-- Simpson's formula on the two panels `[x, x + 2h]`. -/
noncomputable def pair (f : ℝ → ℝ) (x h : ℝ) : ℝ :=
  h / 3 * (f x + 4 * f (x + h) + f (x + 2 * h))

theorem loop_eq (term : ℕ → ℝ) : ∀ (k i : ℕ) (st : ℝ × ℕ),
    loop term (i + k) i st = (st.1 + ∑ j ∈ Finset.range k, term (i + j), st.2 + k)
  | 0, i, st => by rw [loop]; simp
  | k + 1, i, st => by
    have e : i + (k + 1) = i + 1 + k := by omega
    rw [loop, ite_eq_left (by omega), e, loop_eq term k (i + 1), Finset.sum_range_succ']
    have : ∀ j, i + 1 + j = i + (j + 1) := fun j => by omega
    simp only [this, Nat.add_zero, Prod.mk.injEq]
    exact ⟨by ring, by omega⟩

theorem loop_one (term : ℕ → ℝ) {n : ℕ} (hn : 0 < n) (st : ℝ × ℕ) :
    loop term n 1 st = (st.1 + ∑ j ∈ Finset.range (n - 1), term (1 + j), st.2 + (n - 1)) := by
  have := loop_eq term (n - 1) 1 st
  rwa [Nat.add_sub_cancel' hn] at this

theorem width_mul (a b : ℝ) {n : ℕ} (hn : 0 < n) : (n : ℝ) * width a b n = b - a := by
  have : (n : ℝ) ≠ 0 := by exact_mod_cast hn.ne'
  unfold width; field_simp

theorem halves_sum (g : ℕ → ℝ) : ∀ k : ℕ,
    (g 0 + g (k + 1)) / 2 + ∑ j ∈ Finset.range k, g (1 + j) =
      ∑ j ∈ Finset.range (k + 1), (g j + g (j + 1)) / 2
  | 0 => by simp
  | k + 1 => by
    rw [Finset.sum_range_succ, Finset.sum_range_succ (n := k + 1), ← halves_sum g k,
      Nat.add_comm 1 k]
    ring

theorem weights_sum (g : ℕ → ℝ) : ∀ k : ℕ,
    g 0 + g (2 * k + 2) +
        ∑ j ∈ Finset.range (2 * k + 1), (if (1 + j) % 2 = 1 then 4 else 2) * g (1 + j) =
      ∑ j ∈ Finset.range (k + 1), (g (2 * j) + 4 * g (2 * j + 1) + g (2 * j + 2))
  | 0 => by simp; ring
  | k + 1 => by
    have e : 2 * (k + 1) + 1 = 2 * k + 1 + 1 + 1 := by omega
    have e1 : 1 + (2 * k + 1) = 2 * k + 2 := by omega
    have e2 : 1 + (2 * k + 1 + 1) = 2 * k + 3 := by omega
    have p1 : ¬ (2 * k + 2) % 2 = 1 := by omega
    have p2 : (2 * k + 3) % 2 = 1 := by omega
    rw [Finset.sum_range_succ (n := k + 1), ← weights_sum g k, e, Finset.sum_range_succ,
      Finset.sum_range_succ, e1, e2, ite_eq_right p1, ite_eq_left p2]
    have e3 : 2 * (k + 1) = 2 * k + 2 := by omega
    rw [e3]
    ring

theorem trapezoid_eq (f : ℝ → ℝ) (a b : ℝ) {n : ℕ} (hn : 0 < n) :
    trapezoid f a b n =
      ⟨∑ j ∈ Finset.range n, panel f (a + j * width a b n) (width a b n), n + 1⟩ := by
  have hw := width_mul a b hn
  unfold trapezoid
  simp only [loop_one _ hn]
  generalize width a b n = h at hw ⊢
  obtain ⟨k, rfl⟩ : ∃ k, n = k + 1 := ⟨n - 1, by omega⟩
  have key := halves_sum (fun i => f (a + i * h)) k
  have hb : a + ((k + 1 : ℕ) : ℝ) * h = b := by linarith
  have ha : a + ((0 : ℕ) : ℝ) * h = a := by simp
  simp only [hb, ha] at key
  ext
  · simp only [Nat.add_sub_cancel]
    rw [key, Finset.sum_mul]
    refine Finset.sum_congr rfl fun j _ => ?_
    have : a + ((j + 1 : ℕ) : ℝ) * h = a + j * h + h := by push_cast; ring
    rw [this]; unfold panel; ring
  · simp only; omega

theorem simpson_eq (f : ℝ → ℝ) (a b : ℝ) {m : ℕ} (hm : 0 < m) :
    simpson f a b (2 * m) = some ⟨∑ j ∈ Finset.range m,
      pair f (a + 2 * j * width a b (2 * m)) (width a b (2 * m)), 2 * m + 1⟩ := by
  have hw := width_mul a b (n := 2 * m) (by omega)
  unfold simpson
  rw [ite_eq_right (by omega)]
  simp only [loop_one _ (show 0 < 2 * m by omega)]
  generalize width a b (2 * m) = h at hw ⊢
  obtain ⟨k, rfl⟩ : ∃ k, m = k + 1 := ⟨m - 1, by omega⟩
  have key := weights_sum (fun i => f (a + i * h)) k
  have hb : a + ((2 * k + 2 : ℕ) : ℝ) * h = b := by push_cast at hw ⊢; linarith
  have ha : a + ((0 : ℕ) : ℝ) * h = a := by simp
  have hk : 2 * (k + 1) - 1 = 2 * k + 1 := by omega
  simp only [hb, ha] at key
  congr 1
  ext
  · simp only [hk]
    rw [key, Finset.sum_mul, Finset.sum_div]
    refine Finset.sum_congr rfl fun j _ => ?_
    have h0 : a + ((2 * j : ℕ) : ℝ) * h = a + 2 * j * h := by push_cast; ring
    have h1 : a + ((2 * j + 1 : ℕ) : ℝ) * h = a + 2 * j * h + h := by push_cast; ring
    have h2 : a + ((2 * j + 2 : ℕ) : ℝ) * h = a + 2 * j * h + 2 * h := by push_cast; ring
    rw [h0, h1, h2]; unfold pair; ring
  · simp only; omega

theorem simpson_odd (f : ℝ → ℝ) (a b : ℝ) {n : ℕ} (hn : Odd n) : simpson f a b n = none :=
  ite_eq_left (Nat.odd_iff.mp hn)

/-! ## From one panel to all of them

`P` is an antiderivative of `f` and `T` a correction; both telescope over the panels. -/

theorem telescope (u : ℕ → ℝ) (G : ℕ → ℝ) (δ : ℝ) (m : ℕ)
    (hu : ∀ j < m, |u j - (G (j + 1) - G j)| ≤ δ) :
    |∑ j ∈ Finset.range m, u j - (G m - G 0)| ≤ m * δ := by
  rw [← Finset.sum_range_sub, ← Finset.sum_sub_distrib]
  refine (Finset.abs_sum_le_sum_abs _ _).trans ?_
  refine (Finset.sum_le_sum fun j hj => hu j (Finset.mem_range.mp hj)).trans ?_
  simp

theorem trapezoid_composite {f P T : ℝ → ℝ} {a b δ : ℝ} {n : ℕ} (hn : 0 < n)
    (hp : ∀ j < n, ∀ x h, h = width a b n → x = a + j * h →
      |panel f x h - (P (x + h) - P x) - (T (x + h) - T x)| ≤ δ) :
    ∃ v, trapezoid f a b n = ⟨v, n + 1⟩ ∧ |v - (P b - P a) - (T b - T a)| ≤ n * δ := by
  refine ⟨_, trapezoid_eq f a b hn, ?_⟩
  have hw := width_mul a b hn
  have hb : a + (n : ℝ) * width a b n = b := by linarith
  have ha : a + ((0 : ℕ) : ℝ) * width a b n = a := by simp
  have := telescope (fun j => panel f (a + j * width a b n) (width a b n))
    (fun j => P (a + j * width a b n) + T (a + j * width a b n)) δ n fun j hj => by
      have h1 := hp j hj _ _ rfl rfl
      have e : a + ((j + 1 : ℕ) : ℝ) * width a b n
          = a + j * width a b n + width a b n := by push_cast; ring
      simp only [e]
      convert h1 using 2; ring
  simp only [hb, ha] at this
  convert this using 2; ring

theorem simpson_composite {f P T : ℝ → ℝ} {a b δ : ℝ} {m : ℕ} (hm : 0 < m)
    (hp : ∀ j < m, ∀ x h, h = width a b (2 * m) → x = a + 2 * j * h →
      |pair f x h - (P (x + 2 * h) - P x) - (T (x + 2 * h) - T x)| ≤ δ) :
    ∃ v, simpson f a b (2 * m) = some ⟨v, 2 * m + 1⟩ ∧
      |v - (P b - P a) - (T b - T a)| ≤ m * δ := by
  refine ⟨_, simpson_eq f a b hm, ?_⟩
  have hw := width_mul a b (n := 2 * m) (by omega)
  push_cast at hw
  have hb : a + 2 * (m : ℝ) * width a b (2 * m) = b := by linarith
  have ha : a + 2 * ((0 : ℕ) : ℝ) * width a b (2 * m) = a := by simp
  have := telescope (fun j => pair f (a + 2 * j * width a b (2 * m)) (width a b (2 * m)))
    (fun j => P (a + 2 * j * width a b (2 * m)) + T (a + 2 * j * width a b (2 * m))) δ m
    fun j hj => by
      have h1 := hp j hj _ _ rfl rfl
      have e : a + 2 * ((j + 1 : ℕ) : ℝ) * width a b (2 * m)
          = a + 2 * j * width a b (2 * m) + 2 * width a b (2 * m) := by push_cast; ring
      simp only [e]
      convert h1 using 2; ring
  simp only [hb, ha] at this
  convert this using 2; ring

/-! ## Polynomials: exact up to degree three, and by how much not at degree four -/

/-- The quartic with these coefficients; `c₄ = 0` gives every cubic. -/
def quartic (c₀ c₁ c₂ c₃ c₄ : ℝ) (x : ℝ) : ℝ := c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3 + c₄ * x ^ 4

/-- Its antiderivative. -/
noncomputable def quarticInt (c₀ c₁ c₂ c₃ c₄ : ℝ) (x : ℝ) : ℝ :=
  c₀ * x + c₁ / 2 * x ^ 2 + c₂ / 3 * x ^ 3 + c₃ / 4 * x ^ 4 + c₄ / 5 * x ^ 5

theorem quartic_integral (c₀ c₁ c₂ c₃ c₄ a b : ℝ) :
    ∫ x in a..b, quartic c₀ c₁ c₂ c₃ c₄ x =
      quarticInt c₀ c₁ c₂ c₃ c₄ b - quarticInt c₀ c₁ c₂ c₃ c₄ a := by
  refine integral_eq_sub_of_hasDerivAt (fun x _ => ?_) ?_
  · have h := ((((((hasDerivAt_id' x).const_mul c₀).add
      ((hasDerivAt_pow 2 x).const_mul (c₁ / 2))).add
      ((hasDerivAt_pow 3 x).const_mul (c₂ / 3))).add
      ((hasDerivAt_pow 4 x).const_mul (c₃ / 4))).add
      ((hasDerivAt_pow 5 x).const_mul (c₄ / 5)))
    refine h.congr_deriv ?_
    unfold quartic; push_cast; ring
  · refine Continuous.intervalIntegrable ?_ _ _
    unfold quartic; fun_prop

/-- Simpson's error on a quartic is `2 c₄ (b - a) h⁴ / 15`, whatever the lower coefficients. -/
theorem simpson_quartic (c₀ c₁ c₂ c₃ c₄ a b : ℝ) {n : ℕ} (hn : 0 < n) (he : Even n) :
    simpson (quartic c₀ c₁ c₂ c₃ c₄) a b n =
      some ⟨(∫ x in a..b, quartic c₀ c₁ c₂ c₃ c₄ x)
        + 2 * c₄ * (b - a) * width a b n ^ 4 / 15, n + 1⟩ := by
  obtain ⟨m, rfl⟩ := he.two_dvd
  obtain ⟨v, hv, hle⟩ := simpson_composite (f := quartic c₀ c₁ c₂ c₃ c₄)
    (P := quarticInt c₀ c₁ c₂ c₃ c₄) (T := fun x => 2 * c₄ * x * width a b (2 * m) ^ 4 / 15)
    (a := a) (b := b) (δ := 0) (m := m) (by omega) fun j _ x h hh _ => by
      rw [← hh]
      refine le_of_eq (abs_eq_zero.mpr ?_)
      unfold pair quartic quarticInt; ring
  rw [mul_zero] at hle
  have h0 := abs_eq_zero.mp (le_antisymm hle (abs_nonneg _))
  rw [hv, quartic_integral]
  congr 2
  linarith

/-- Simpson's rule integrates every cubic exactly, on any interval and any even panel count. -/
theorem simpson_exact_cubic (c₀ c₁ c₂ c₃ a b : ℝ) {n : ℕ} (hn : 0 < n) (he : Even n) :
    simpson (fun x => c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3) a b n =
      some ⟨∫ x in a..b, (c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3), n + 1⟩ := by
  have e : (fun x => c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3) = quartic c₀ c₁ c₂ c₃ 0 := by
    funext x; unfold quartic; ring
  have h := simpson_quartic c₀ c₁ c₂ c₃ 0 a b hn he
  rw [← e] at h
  simpa using h

/-- Degree three is the limit: on `x⁴` the rule is wrong for every panel count. -/
theorem simpson_not_exact_quartic {a b : ℝ} (hab : a ≠ b) {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson (fun x => x ^ 4) a b n = some ⟨v, n + 1⟩ ∧
      v - ∫ x in a..b, x ^ 4 = 2 / 15 * (b - a) * width a b n ^ 4 ∧
      v ≠ ∫ x in a..b, x ^ 4 := by
  have e : (fun x : ℝ => x ^ 4) = quartic 0 0 0 0 1 := by funext x; unfold quartic; ring
  have h := simpson_quartic 0 0 0 0 1 a b hn he
  rw [← e] at h
  refine ⟨_, h, by ring, fun h0 => ?_⟩
  have hb : b - a ≠ 0 := sub_ne_zero.mpr hab.symm
  have hw : width a b n ≠ 0 := div_ne_zero hb (by exact_mod_cast hn.ne')
  have h1 : 2 * 1 * (b - a) * width a b n ^ 4 / 15 ≠ 0 := by positivity
  exact h1 (by linarith)

/-- The weights `h/3 · (1, 4, 2, 4, …, 2, 4, 1)` sum to the length of the interval. -/
theorem simpson_weights (a b : ℝ) {n : ℕ} (hn : 0 < n) (he : Even n) :
    simpson (fun _ => 1) a b n = some ⟨b - a, n + 1⟩ := by
  have h := simpson_exact_cubic 1 0 0 0 a b hn he
  simpa using h

/-- On a cubic the trapezoids are off by exactly `h²/12 · (p'(b) - p'(a))`. -/
theorem trapezoid_cubic (c₀ c₁ c₂ c₃ a b : ℝ) {n : ℕ} (hn : 0 < n) :
    trapezoid (fun x => c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3) a b n =
      ⟨(∫ x in a..b, (c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3)) + width a b n ^ 2 / 12 *
        ((c₁ + 2 * c₂ * b + 3 * c₃ * b ^ 2) - (c₁ + 2 * c₂ * a + 3 * c₃ * a ^ 2)), n + 1⟩ := by
  have e : (fun x => c₀ + c₁ * x + c₂ * x ^ 2 + c₃ * x ^ 3) = quartic c₀ c₁ c₂ c₃ 0 := by
    funext x; unfold quartic; ring
  obtain ⟨v, hv, hle⟩ := trapezoid_composite (f := quartic c₀ c₁ c₂ c₃ 0)
    (P := quarticInt c₀ c₁ c₂ c₃ 0)
    (T := fun x => width a b n ^ 2 / 12 * (c₁ + 2 * c₂ * x + 3 * c₃ * x ^ 2))
    (a := a) (b := b) (δ := 0) hn fun j _ x h hh _ => by
      rw [← hh]
      refine le_of_eq (abs_eq_zero.mpr ?_)
      unfold panel quartic quarticInt; ring
  rw [mul_zero] at hle
  have h0 := abs_eq_zero.mp (le_antisymm hle (abs_nonneg _))
  rw [e, hv, quartic_integral]
  congr 1
  linarith

/-- The page's cubic, `x³ - 3x² + 2x + 1` on `[0, 3]`: Simpson gives 5.25 on every even count. -/
theorem simpson_page_cubic {n : ℕ} (hn : 0 < n) (he : Even n) :
    simpson (fun x => x ^ 3 - 3 * x * x + 2 * x + 1) 0 3 n = some ⟨5.25, n + 1⟩ := by
  have e : (fun x : ℝ => x ^ 3 - 3 * x * x + 2 * x + 1) = quartic 1 2 (-3) 1 0 := by
    funext x; unfold quartic; ring
  rw [e, simpson_quartic _ _ _ _ _ _ _ hn he, quartic_integral]
  congr 2
  unfold quarticInt; norm_num

/-- On the same nodes the trapezoids are too high by `3h²/4`. -/
theorem trapezoid_page_cubic {n : ℕ} (hn : 0 < n) :
    trapezoid (fun x => x ^ 3 - 3 * x * x + 2 * x + 1) 0 3 n =
      ⟨5.25 + 3 / 4 * width 0 3 n ^ 2, n + 1⟩ := by
  have e : (fun x : ℝ => x ^ 3 - 3 * x * x + 2 * x + 1) =
      fun x => 1 + 2 * x + (-3) * x ^ 2 + 1 * x ^ 3 := by funext x; ring
  have e' : (fun x : ℝ => 1 + 2 * x + (-3) * x ^ 2 + 1 * x ^ 3) = quartic 1 2 (-3) 1 0 := by
    funext x; unfold quartic; ring
  rw [e, trapezoid_cubic _ _ _ _ _ _ hn, e', quartic_integral]
  congr 1
  unfold quarticInt; ring

/-! ## The shapes the plate draws -/

/-- The parabola through `(x₀, y₀)`, `(x₁, y₁)`, `(x₂, y₂)`, in the plate's Lagrange form. -/
noncomputable def parabola (x₀ x₁ x₂ y₀ y₁ y₂ x : ℝ) : ℝ :=
  y₀ * ((x - x₁) * (x - x₂)) / ((x₀ - x₁) * (x₀ - x₂))
    + y₁ * ((x - x₀) * (x - x₂)) / ((x₁ - x₀) * (x₁ - x₂))
    + y₂ * ((x - x₀) * (x - x₁)) / ((x₂ - x₀) * (x₂ - x₁))

theorem parabola_nodes {x₀ x₁ x₂ : ℝ} (h01 : x₀ ≠ x₁) (h02 : x₀ ≠ x₂) (h12 : x₁ ≠ x₂)
    (y₀ y₁ y₂ : ℝ) : parabola x₀ x₁ x₂ y₀ y₁ y₂ x₀ = y₀ ∧ parabola x₀ x₁ x₂ y₀ y₁ y₂ x₁ = y₁ ∧
      parabola x₀ x₁ x₂ y₀ y₁ y₂ x₂ = y₂ := by
  have a1 := sub_ne_zero.mpr h01
  have a2 := sub_ne_zero.mpr h02
  have a3 := sub_ne_zero.mpr h12
  have b1 := sub_ne_zero.mpr h01.symm
  have b2 := sub_ne_zero.mpr h02.symm
  have b3 := sub_ne_zero.mpr h12.symm
  unfold parabola
  refine ⟨?_, ?_, ?_⟩ <;> simp only [sub_self, zero_mul, mul_zero, zero_div, add_zero, zero_add]
  · exact mul_div_cancel_right₀ _ (mul_ne_zero a1 a2)
  · exact mul_div_cancel_right₀ _ (mul_ne_zero b1 a3)
  · exact mul_div_cancel_right₀ _ (mul_ne_zero b2 b3)

theorem pair_eq_integral (c₀ c₁ c₂ x h : ℝ) :
    pair (quartic c₀ c₁ c₂ 0 0) x h = ∫ t in x..x + 2 * h, quartic c₀ c₁ c₂ 0 0 t := by
  rw [quartic_integral]; unfold pair quartic quarticInt; ring

theorem parabola_area (f : ℝ → ℝ) (x : ℝ) {h : ℝ} (hh : h ≠ 0) :
    ∫ t in x..x + 2 * h,
      parabola x (x + h) (x + 2 * h) (f x) (f (x + h)) (f (x + 2 * h)) t = pair f x h := by
  set q := parabola x (x + h) (x + 2 * h) (f x) (f (x + h)) (f (x + 2 * h)) with hq
  obtain ⟨n0, n1, n2⟩ := parabola_nodes (x₀ := x) (x₁ := x + h) (x₂ := x + 2 * h)
    (fun e => hh (by linarith)) (fun e => hh (by linarith)) (fun e => hh (by linarith))
    (f x) (f (x + h)) (f (x + 2 * h))
  rw [← hq] at n0 n1 n2
  have hc : ∃ c₀ c₁ c₂, q = quartic c₀ c₁ c₂ 0 0 := by
    let A := f x / ((x - (x + h)) * (x - (x + 2 * h)))
    let B := f (x + h) / ((x + h - x) * (x + h - (x + 2 * h)))
    let C := f (x + 2 * h) / ((x + 2 * h - x) * (x + 2 * h - (x + h)))
    refine ⟨A * ((x + h) * (x + 2 * h)) + B * (x * (x + 2 * h)) + C * (x * (x + h)),
      -(A * (x + h + (x + 2 * h)) + B * (x + (x + 2 * h)) + C * (x + (x + h))), A + B + C, ?_⟩
    funext t
    have : q t = A * ((t - (x + h)) * (t - (x + 2 * h))) + B * ((t - x) * (t - (x + 2 * h)))
        + C * ((t - x) * (t - (x + h))) := by
      simp only [hq, parabola, A, B, C, div_mul_eq_mul_div]
    rw [this]
    generalize A = A; generalize B = B; generalize C = C
    unfold quartic; ring
  obtain ⟨c₀, c₁, c₂, hc⟩ := hc
  have hp := pair_eq_integral c₀ c₁ c₂ x h
  rw [← hc] at hp
  rw [← hp]
  unfold pair
  rw [n0, n1, n2]

/-- Simpson's value is the area under the plate's parabolas, one through each pair of panels. -/
theorem simpson_is_parabola_area (f : ℝ → ℝ) {a b : ℝ} (hab : a ≠ b) {m : ℕ} (hm : 0 < m)
    (x : ℕ → ℝ) (hx : ∀ i, x i = a + i * width a b (2 * m)) :
    simpson f a b (2 * m) = some ⟨∑ j ∈ Finset.range m, ∫ t in x (2 * j)..x (2 * j + 2),
      parabola (x (2 * j)) (x (2 * j + 1)) (x (2 * j + 2))
        (f (x (2 * j))) (f (x (2 * j + 1))) (f (x (2 * j + 2))) t, 2 * m + 1⟩ := by
  have hw : width a b (2 * m) ≠ 0 :=
    div_ne_zero (sub_ne_zero.mpr hab.symm) (by exact_mod_cast (show 2 * m ≠ 0 by omega))
  rw [simpson_eq f a b hm]
  congr 2
  refine Finset.sum_congr rfl fun j _ => ?_
  rw [← parabola_area f _ hw]
  have h0 : x (2 * j) = a + 2 * j * width a b (2 * m) := by rw [hx]; push_cast; ring
  have h1 : x (2 * j + 1) = a + 2 * j * width a b (2 * m) + width a b (2 * m) := by
    rw [hx]; push_cast; ring
  have h2 : x (2 * j + 2) = a + 2 * j * width a b (2 * m) + 2 * width a b (2 * m) := by
    rw [hx]; push_cast; ring
  rw [h0, h1, h2]

/-! ## Linear in the integrand, additive over adjacent intervals -/

theorem simpson_linear (f g : ℝ → ℝ) (α β a b : ℝ) {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ u v, simpson f a b n = some ⟨u, n + 1⟩ ∧ simpson g a b n = some ⟨v, n + 1⟩ ∧
      simpson (fun x => α * f x + β * g x) a b n = some ⟨α * u + β * v, n + 1⟩ := by
  obtain ⟨m, rfl⟩ := he.two_dvd
  have hm : 0 < m := by omega
  refine ⟨_, _, simpson_eq f a b hm, simpson_eq g a b hm, ?_⟩
  rw [simpson_eq _ a b hm, Finset.mul_sum, Finset.mul_sum, ← Finset.sum_add_distrib]
  congr 2
  refine Finset.sum_congr rfl fun j _ => ?_
  unfold pair; ring

/-- Two runs with one panel width, on `[a, b]` and `[b, c]`, add up to the run on `[a, c]`. -/
theorem simpson_adjacent (f : ℝ → ℝ) (a b c : ℝ) {p q : ℕ} (hp : 0 < p) (hq : 0 < q)
    (ep : Even p) (eq : Even q) (hw : width a b p = width b c q) :
    ∃ u v, simpson f a b p = some ⟨u, p + 1⟩ ∧ simpson f b c q = some ⟨v, q + 1⟩ ∧
      simpson f a c (p + q) = some ⟨u + v, p + q + 1⟩ := by
  obtain ⟨m, rfl⟩ := ep.two_dvd
  obtain ⟨k, rfl⟩ := eq.two_dvd
  have h1 := width_mul a b hp
  have h2 := width_mul b c hq
  have h3 := width_mul a c (n := 2 * (m + k)) (by omega)
  have hac : width a c (2 * (m + k)) = width a b (2 * m) := by
    have h0 : ((2 * (m + k) : ℕ) : ℝ) ≠ 0 := by exact_mod_cast (show 2 * (m + k) ≠ 0 by omega)
    refine mul_left_cancel₀ h0 ?_
    rw [h3]
    rw [← hw] at h2
    push_cast at h1 h2 ⊢
    linarith
  refine ⟨_, _, simpson_eq f a b (by omega), simpson_eq f b c (by omega), ?_⟩
  rw [← Nat.mul_add, simpson_eq f a c (by omega), hac, ← hw, Finset.sum_range_add]
  congr 3
  refine Finset.sum_congr rfl fun j _ => ?_
  congr 1
  push_cast at h1 ⊢
  linarith

/-! ## The error of one panel, for a function with bounded derivatives

The error as a function of the half width `t` starts at zero with its first derivatives, so a
bound on a late derivative integrates back to a bound on the error. -/

/-- `F (i + 1)` is the derivative of `F i`, for the first `k` of them. -/
def Chain (F : ℕ → ℝ → ℝ) (k : ℕ) : Prop := ∀ i < k, ∀ x, HasDerivAt (F i) (F (i + 1) x) x

theorem grow {g g' : ℝ → ℝ} {C h : ℝ} (k : ℕ) (h0 : g 0 = 0)
    (hd : ∀ t, HasDerivAt g (g' t) t) (hb : ∀ t ∈ Icc 0 h, |g' t| ≤ C * t ^ k) :
    ∀ t ∈ Icc 0 h, |g t| ≤ C / (k + 1) * t ^ (k + 1) := by
  intro t ht
  have hk : (k : ℝ) + 1 ≠ 0 := by positivity
  refine image_norm_le_of_norm_deriv_right_le_deriv_boundary (f := g) (f' := g')
    (B := fun t => C / (k + 1) * t ^ (k + 1)) (B' := fun t => C * t ^ k)
    (fun x _ => (hd x).continuousAt.continuousWithinAt) (fun x _ => (hd x).hasDerivWithinAt)
    (by simp [h0]) (fun x => ?_) (fun x hx => hb x ⟨hx.1, hx.2.le⟩) ht
  refine ((hasDerivAt_pow (k + 1) x).const_mul (C / ((k : ℝ) + 1))).congr_deriv ?_
  push_cast
  field_simp

section Panel

variable {F : ℕ → ℝ → ℝ} {P : ℝ → ℝ} {c h M : ℝ}

theorem right {k i : ℕ} (hF : Chain F k) (hi : i < k) (c t : ℝ) :
    HasDerivAt (fun t => F i (c + t)) (F (i + 1) (c + t)) t := (hF i hi _).comp_const_add c t

theorem left {k i : ℕ} (hF : Chain F k) (hi : i < k) (c t : ℝ) :
    HasDerivAt (fun t => F i (c - t)) (-F (i + 1) (c - t)) t := (hF i hi _).comp_const_sub c t

theorem mem_right {t : ℝ} (ht : t ∈ Icc 0 h) : c + t ∈ Icc (c - h) (c + h) :=
  ⟨by linarith [ht.1, ht.2], by linarith [ht.2]⟩

theorem mem_left {t : ℝ} (ht : t ∈ Icc 0 h) : c - t ∈ Icc (c - h) (c + h) :=
  ⟨by linarith [ht.2], by linarith [ht.1, ht.2]⟩

/-- A bound on the next derivative bounds the difference of values `2t` apart. -/
theorem spread {k i : ℕ} (hF : Chain F k) (hi : i < k)
    (hM : ∀ y ∈ Icc (c - h) (c + h), |F (i + 1) y| ≤ M) :
    ∀ t ∈ Icc 0 h, |F i (c + t) - F i (c - t)| ≤ 2 * M * t := by
  intro t ht
  have := grow (g := fun t => F i (c + t) - F i (c - t))
    (g' := fun t => F (i + 1) (c + t) + F (i + 1) (c - t)) (C := 2 * M) (h := h) 0 (by simp)
    (fun t => ((right hF hi c t).sub (left hF hi c t)).congr_deriv (by ring))
    (fun t ht => by
      have h1 := abs_le.mp (hM _ (mem_right ht))
      have h2 := abs_le.mp (hM _ (mem_left ht))
      rw [pow_zero, mul_one]
      exact abs_le.mpr ⟨by linarith, by linarith⟩) t ht
  simpa using this

theorem err1 (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 1) (t : ℝ) :
    HasDerivAt (fun t => P (c + t) - P (c - t) - t / 3 * (F 0 (c - t) + 4 * F 0 c + F 0 (c + t)))
      (2 / 3 * (F 0 (c + t) + F 0 (c - t)) - 4 / 3 * F 0 c
        - t / 3 * (F 1 (c + t) - F 1 (c - t))) t := by
  have h1 := right hF Nat.zero_lt_one c t
  have h2 := left hF Nat.zero_lt_one c t
  refine ((((hP _).comp_const_add c t).sub ((hP _).comp_const_sub c t)).sub
    (((hasDerivAt_id' t).div_const 3).mul ((h2.add_const (4 * F 0 c)).add h1))).congr_deriv ?_
  simp only [Pi.add_apply]
  ring

theorem err2 (hF : Chain F 2) (t : ℝ) :
    HasDerivAt (fun t => 2 / 3 * (F 0 (c + t) + F 0 (c - t)) - 4 / 3 * F 0 c
        - t / 3 * (F 1 (c + t) - F 1 (c - t)))
      (1 / 3 * (F 1 (c + t) - F 1 (c - t)) - t / 3 * (F 2 (c + t) + F 2 (c - t))) t := by
  have h1 := right hF (i := 0) (by omega) c t
  have h2 := left hF (i := 0) (by omega) c t
  have h3 := right hF (i := 1) (by omega) c t
  have h4 := left hF (i := 1) (by omega) c t
  refine ((((h1.add h2).const_mul (2 / 3)).sub_const (4 / 3 * F 0 c)).sub
    (((hasDerivAt_id' t).div_const 3).mul (h3.sub h4))).congr_deriv ?_
  simp only [Pi.sub_apply]
  ring

theorem err3 (hF : Chain F 3) (t : ℝ) :
    HasDerivAt (fun t => 1 / 3 * (F 1 (c + t) - F 1 (c - t))
        - t / 3 * (F 2 (c + t) + F 2 (c - t)))
      (-(t / 3 * (F 3 (c + t) - F 3 (c - t)))) t := by
  have h1 := right hF (i := 1) (by omega) c t
  have h2 := left hF (i := 1) (by omega) c t
  have h3 := right hF (i := 2) (by omega) c t
  have h4 := left hF (i := 2) (by omega) c t
  refine (((h1.sub h2).const_mul (1 / 3)).sub
    (((hasDerivAt_id' t).div_const 3).mul (h3.add h4))).congr_deriv ?_
  simp only [Pi.add_apply]
  ring

theorem Chain.mono {k l : ℕ} (hF : Chain F k) (hl : l ≤ k) : Chain F l :=
  fun i hi => hF i (by omega)

/-- One pair of panels: the error is at most `M h⁵ / 90`. -/
theorem pair_error (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 4) (hh : 0 ≤ h)
    (hM : ∀ y ∈ Icc (c - h) (c + h), |F 4 y| ≤ M) :
    |P (c + h) - P (c - h) - h / 3 * (F 0 (c - h) + 4 * F 0 c + F 0 (c + h))|
      ≤ M * h ^ 5 / 90 := by
  have b3 : ∀ t ∈ Icc 0 h, |-(t / 3 * (F 3 (c + t) - F 3 (c - t)))| ≤ 2 * M / 3 * t ^ 2 := by
    intro t ht
    have hs := spread hF (i := 3) (by omega) hM t ht
    have h3 : 0 ≤ t / 3 := by linarith [ht.1]
    rw [abs_neg, abs_mul, abs_of_nonneg h3]
    calc _ ≤ t / 3 * (2 * M * t) := mul_le_mul_of_nonneg_left hs h3
      _ = _ := by ring
  have b2 := grow 2 (by simp) (err3 (hF.mono (by omega))) b3
  have b1 := grow 3 (by simp; ring) (err2 (hF.mono (by omega))) b2
  have b0 := grow 4 (by simp) (err1 (c := c) hP (hF.mono (by omega))) b1 h ⟨hh, le_rfl⟩
  refine b0.trans (le_of_eq ?_)
  push_cast; ring

/-- The first derivative of the correction `t⁴/180 · (f‴(c+t) - f‴(c-t))`, and the next two. -/
theorem cor1 (hF : Chain F 4) (t : ℝ) :
    HasDerivAt (fun t => t ^ 4 / 180 * (F 3 (c + t) - F 3 (c - t)))
      (t ^ 3 / 45 * (F 3 (c + t) - F 3 (c - t))
        + t ^ 4 / 180 * (F 4 (c + t) + F 4 (c - t))) t := by
  refine (((hasDerivAt_pow 4 t).div_const 180).mul
    ((right hF (i := 3) (by omega) c t).sub (left hF (i := 3) (by omega) c t))).congr_deriv ?_
  simp only [Pi.sub_apply]
  push_cast; ring

theorem cor2 (hF : Chain F 5) (t : ℝ) :
    HasDerivAt (fun t => t ^ 3 / 45 * (F 3 (c + t) - F 3 (c - t))
        + t ^ 4 / 180 * (F 4 (c + t) + F 4 (c - t)))
      (t ^ 2 / 15 * (F 3 (c + t) - F 3 (c - t)) + 2 * t ^ 3 / 45 * (F 4 (c + t) + F 4 (c - t))
        + t ^ 4 / 180 * (F 5 (c + t) - F 5 (c - t))) t := by
  refine ((((hasDerivAt_pow 3 t).div_const 45).mul
    ((right hF (i := 3) (by omega) c t).sub (left hF (i := 3) (by omega) c t))).add
    (((hasDerivAt_pow 4 t).div_const 180).mul
    ((right hF (i := 4) (by omega) c t).add (left hF (i := 4) (by omega) c t)))).congr_deriv ?_
  simp only [Pi.add_apply, Pi.sub_apply]
  push_cast; ring

theorem cor3 (hF : Chain F 6) (t : ℝ) :
    HasDerivAt (fun t => t ^ 2 / 15 * (F 3 (c + t) - F 3 (c - t))
        + 2 * t ^ 3 / 45 * (F 4 (c + t) + F 4 (c - t))
        + t ^ 4 / 180 * (F 5 (c + t) - F 5 (c - t)))
      (2 * t / 15 * (F 3 (c + t) - F 3 (c - t)) + t ^ 2 / 5 * (F 4 (c + t) + F 4 (c - t))
        + t ^ 3 / 15 * (F 5 (c + t) - F 5 (c - t))
        + t ^ 4 / 180 * (F 6 (c + t) + F 6 (c - t))) t := by
  refine (((((hasDerivAt_pow 2 t).div_const 15).mul
    ((right hF (i := 3) (by omega) c t).sub (left hF (i := 3) (by omega) c t))).add
    ((((hasDerivAt_pow 3 t).const_mul 2).div_const 45).mul
    ((right hF (i := 4) (by omega) c t).add (left hF (i := 4) (by omega) c t)))).add
    (((hasDerivAt_pow 4 t).div_const 180).mul
    ((right hF (i := 5) (by omega) c t).sub (left hF (i := 5) (by omega) c t)))).congr_deriv ?_
  simp only [Pi.add_apply, Pi.sub_apply]
  push_cast; ring

/-- One pair of panels: past the `h⁴/180` term the error is at most `M h⁷ / 756`. -/
theorem pair_estimate (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 6) (hh : 0 ≤ h)
    (hM : ∀ y ∈ Icc (c - h) (c + h), |F 6 y| ≤ M) :
    |P (c + h) - P (c - h) - h / 3 * (F 0 (c - h) + 4 * F 0 c + F 0 (c + h))
      + h ^ 4 / 180 * (F 3 (c + h) - F 3 (c - h))| ≤ M * h ^ 7 / 756 := by
  have s5 := spread hF (i := 5) (by omega) hM
  -- `t g' - g` for `g t = f‴(c+t) - f‴(c-t)`
  have r := grow (g := fun t => t * (F 4 (c + t) + F 4 (c - t)) - (F 3 (c + t) - F 3 (c - t)))
    (g' := fun t => t * (F 5 (c + t) - F 5 (c - t))) (C := 2 * M) (h := h) 2 (by simp)
    (fun t => (((hasDerivAt_id' t).mul
      ((right hF (i := 4) (by omega) c t).add (left hF (i := 4) (by omega) c t))).sub
      ((right hF (i := 3) (by omega) c t).sub
        (left hF (i := 3) (by omega) c t))).congr_deriv (by
          simp only [Pi.add_apply]; ring))
    (fun t ht => by
      rw [abs_mul, abs_of_nonneg ht.1]
      calc _ ≤ t * (2 * M * t) := mul_le_mul_of_nonneg_left (s5 t ht) ht.1
        _ = _ := by ring)
  have b3 : ∀ t ∈ Icc 0 h, |-(t / 3 * (F 3 (c + t) - F 3 (c - t)))
      + (2 * t / 15 * (F 3 (c + t) - F 3 (c - t)) + t ^ 2 / 5 * (F 4 (c + t) + F 4 (c - t))
        + t ^ 3 / 15 * (F 5 (c + t) - F 5 (c - t))
        + t ^ 4 / 180 * (F 6 (c + t) + F 6 (c - t)))| ≤ 5 * M / 18 * t ^ 4 := by
    intro t ht
    have t0 := ht.1
    have h1 := r t ht
    have h2 := s5 t ht
    have h3 : |F 6 (c + t) + F 6 (c - t)| ≤ 2 * M :=
      (abs_add_le _ _).trans (by linarith [hM _ (mem_right ht), hM _ (mem_left ht)])
    have k1 : |t / 5 * (t * (F 4 (c + t) + F 4 (c - t)) - (F 3 (c + t) - F 3 (c - t)))|
        ≤ t / 5 * (2 * M / 3 * t ^ 3) := by
      rw [abs_mul, abs_of_nonneg (show 0 ≤ t / 5 by positivity)]
      refine mul_le_mul_of_nonneg_left (h1.trans (le_of_eq ?_)) (by positivity)
      push_cast; ring
    have k2 : |t ^ 3 / 15 * (F 5 (c + t) - F 5 (c - t))| ≤ t ^ 3 / 15 * (2 * M * t) := by
      rw [abs_mul, abs_of_nonneg (show 0 ≤ t ^ 3 / 15 by positivity)]
      exact mul_le_mul_of_nonneg_left h2 (by positivity)
    have k3 : |t ^ 4 / 180 * (F 6 (c + t) + F 6 (c - t))| ≤ t ^ 4 / 180 * (2 * M) := by
      rw [abs_mul, abs_of_nonneg (show 0 ≤ t ^ 4 / 180 by positivity)]
      exact mul_le_mul_of_nonneg_left h3 (by positivity)
    have k1 := abs_le.mp k1
    have k2 := abs_le.mp k2
    have k3 := abs_le.mp k3
    exact abs_le.mpr ⟨by linarith [k1.1, k2.1, k3.1], by linarith [k1.2, k2.2, k3.2]⟩
  have b2 := grow 4 (by simp)
    (fun t => (err3 (hF.mono (by omega)) t).add (cor3 (c := c) hF t)) b3
  have b1 := grow 5 (by simp; ring)
    (fun t => (err2 (hF.mono (by omega)) t).add (cor2 (c := c) (hF.mono (by omega)) t)) b2
  have b0 := grow 6 (by simp)
    (fun t => (err1 hP (hF.mono (by omega)) t).add (cor1 (c := c) (hF.mono (by omega)) t))
    b1 h ⟨hh, le_rfl⟩
  refine b0.trans (le_of_eq ?_)
  push_cast; ring

theorem mem_panel {x t : ℝ} (ht : t ∈ Icc 0 h) : x + t ∈ Icc x (x + h) :=
  ⟨by linarith [ht.1], by linarith [ht.2]⟩

theorem trap1 (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 1) (x t : ℝ) :
    HasDerivAt (fun t => P (x + t) - P x - t / 2 * (F 0 x + F 0 (x + t)))
      (1 / 2 * (F 0 (x + t) - F 0 x) - t / 2 * F 1 (x + t)) t := by
  refine ((((hP _).comp_const_add x t).sub_const (P x)).sub (((hasDerivAt_id' t).div_const 2).mul
    ((right hF Nat.zero_lt_one x t).const_add (F 0 x)))).congr_deriv ?_
  ring

theorem trap2 (hF : Chain F 2) (x t : ℝ) :
    HasDerivAt (fun t => 1 / 2 * (F 0 (x + t) - F 0 x) - t / 2 * F 1 (x + t))
      (-(t / 2 * F 2 (x + t))) t := by
  refine ((((right hF (i := 0) (by omega) x t).sub_const (F 0 x)).const_mul (1 / 2)).sub
    (((hasDerivAt_id' t).div_const 2).mul (right hF (i := 1) (by omega) x t))).congr_deriv ?_
  ring

/-- One trapezoid: the error is at most `M h³ / 12`. -/
theorem panel_error {x : ℝ} (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 2) (hh : 0 ≤ h)
    (hM : ∀ y ∈ Icc x (x + h), |F 2 y| ≤ M) :
    |P (x + h) - P x - h / 2 * (F 0 x + F 0 (x + h))| ≤ M * h ^ 3 / 12 := by
  have b2 : ∀ t ∈ Icc 0 h, |-(t / 2 * F 2 (x + t))| ≤ M / 2 * t ^ 1 := by
    intro t ht
    have h3 : 0 ≤ t / 2 := by linarith [ht.1]
    rw [abs_neg, abs_mul, abs_of_nonneg h3]
    calc _ ≤ t / 2 * M := mul_le_mul_of_nonneg_left (hM _ (mem_panel ht)) h3
      _ = _ := by ring
  have b1 := grow 1 (by simp) (trap2 hF x) b2
  have b0 := grow 2 (by simp) (trap1 hP (hF.mono (by omega)) x) b1 h ⟨hh, le_rfl⟩
  refine b0.trans (le_of_eq ?_)
  push_cast; ring

/-- One trapezoid: past the `h²/12` term the error is at most `M h⁵ / 720`. -/
theorem panel_estimate {x : ℝ} (hP : ∀ x, HasDerivAt P (F 0 x) x) (hF : Chain F 4) (hh : 0 ≤ h)
    (hM : ∀ y ∈ Icc x (x + h), |F 4 y| ≤ M) :
    |P (x + h) - P x - h / 2 * (F 0 x + F 0 (x + h)) + h ^ 2 / 12 * (F 1 (x + h) - F 1 x)|
      ≤ M * h ^ 5 / 720 := by
  have d1 : ∀ t, HasDerivAt (fun t => t ^ 2 / 12 * (F 1 (x + t) - F 1 x))
      (t / 6 * (F 1 (x + t) - F 1 x) + t ^ 2 / 12 * F 2 (x + t)) t := fun t => by
    refine (((hasDerivAt_pow 2 t).div_const 12).mul
      ((right hF (i := 1) (by omega) x t).sub_const (F 1 x))).congr_deriv ?_
    push_cast; ring
  have d2 : ∀ t, HasDerivAt (fun t => t / 6 * (F 1 (x + t) - F 1 x) + t ^ 2 / 12 * F 2 (x + t))
      (1 / 6 * (F 1 (x + t) - F 1 x) + t / 3 * F 2 (x + t) + t ^ 2 / 12 * F 3 (x + t)) t :=
    fun t => by
    refine ((((hasDerivAt_id' t).div_const 6).mul
      ((right hF (i := 1) (by omega) x t).sub_const (F 1 x))).add
      (((hasDerivAt_pow 2 t).div_const 12).mul
        (right hF (i := 2) (by omega) x t))).congr_deriv ?_
    push_cast; ring
  have d3 : ∀ t, HasDerivAt (fun t => -(t / 2 * F 2 (x + t))
      + (1 / 6 * (F 1 (x + t) - F 1 x) + t / 3 * F 2 (x + t) + t ^ 2 / 12 * F 3 (x + t)))
      (t ^ 2 / 12 * F 4 (x + t)) t := fun t => by
    have r1 := right hF (i := 1) (by omega) x t
    have r2 := right hF (i := 2) (by omega) x t
    have r3 := right hF (i := 3) (by omega) x t
    refine ((((hasDerivAt_id' t).div_const 2).mul r2).neg.add
      ((((r1.sub_const (F 1 x)).const_mul (1 / 6)).add
        (((hasDerivAt_id' t).div_const 3).mul r2)).add
        (((hasDerivAt_pow 2 t).div_const 12).mul r3))).congr_deriv ?_
    push_cast; ring
  have b3 : ∀ t ∈ Icc 0 h, |t ^ 2 / 12 * F 4 (x + t)| ≤ M / 12 * t ^ 2 := by
    intro t ht
    have h3 : 0 ≤ t ^ 2 / 12 := by positivity
    rw [abs_mul, abs_of_nonneg h3]
    calc _ ≤ t ^ 2 / 12 * M := mul_le_mul_of_nonneg_left (hM _ (mem_panel ht)) h3
      _ = _ := by ring
  have b2 := grow 2 (by simp) d3 b3
  have b1 := grow 3 (by simp) (fun t => (trap2 (hF.mono (by omega)) x t).add (d2 t)) b2
  have b0 := grow 4 (by simp) (fun t => (trap1 hP (hF.mono (by omega)) x t).add (d1 t))
    b1 h ⟨hh, le_rfl⟩
  refine b0.trans (le_of_eq ?_)
  push_cast; ring

end Panel

/-! ## The error of the composite rules -/

section Composite

variable {F : ℕ → ℝ → ℝ} {a b M : ℝ}

theorem primitive {f : ℝ → ℝ} (hf : Continuous f) (a x : ℝ) :
    HasDerivAt (fun u => ∫ t in a..u, f t) (f x) x :=
  integral_hasDerivAt_right (hf.intervalIntegrable _ _)
    hf.stronglyMeasurable.stronglyMeasurableAtFilter hf.continuousAt

theorem Chain.continuous {k : ℕ} (hF : Chain F k) (hk : 0 < k) : Continuous (F 0) :=
  continuous_iff_continuousAt.mpr fun x => (hF 0 hk x).continuousAt

theorem width_nonneg (hab : a ≤ b) (n : ℕ) : 0 ≤ width a b n :=
  div_nonneg (sub_nonneg.mpr hab) (Nat.cast_nonneg n)

/-- Panel `j` of `n` lies inside `[a, b]`. -/
theorem inside (hab : a ≤ b) {n i k : ℕ} (hn : 0 < n) (hk : i + k ≤ n) {y : ℝ}
    (h1 : a + i * width a b n ≤ y) (h2 : y ≤ a + (i + k) * width a b n) : y ∈ Icc a b := by
  have hw := width_mul a b hn
  have h0 := width_nonneg hab n
  have hi : (0 : ℝ) ≤ i * width a b n := by positivity
  have hc : ((i : ℝ) + k) * width a b n ≤ n * width a b n :=
    mul_le_mul_of_nonneg_right (by exact_mod_cast hk) h0
  exact ⟨by linarith, by linarith⟩

/-- Simpson's error is at most `(b - a) M h⁴ / 180` when `|f⁗| ≤ M` on `[a, b]`. -/
theorem simpson_error_chain (hF : Chain F 4) (hab : a ≤ b) (hM : ∀ y ∈ Icc a b, |F 4 y| ≤ M)
    {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson (F 0) a b n = some ⟨v, n + 1⟩ ∧
      |v - ∫ x in a..b, F 0 x| ≤ (b - a) * M * width a b n ^ 4 / 180 := by
  obtain ⟨m, rfl⟩ := he.two_dvd
  have hw := width_mul a b hn
  obtain ⟨v, hv, hle⟩ := simpson_composite (f := F 0) (P := fun u => ∫ t in a..u, F 0 t)
    (T := fun _ => 0) (a := a) (b := b) (δ := M * width a b (2 * m) ^ 5 / 90) (m := m)
    (by omega) fun j hj x h hh hx => by
      have := pair_error (c := x + h) (h := h) (M := M)
        (primitive (hF.continuous (by omega)) a) hF (hh ▸ width_nonneg hab _) fun y hy =>
          hM y (inside hab (i := 2 * j) (k := 2) hn (by omega)
            (by rw [← hh]; push_cast; linarith [hy.1]) (by rw [← hh]; push_cast; linarith [hy.2]))
      rw [← hh, ← abs_neg]
      have e1 : x + h - h = x := by ring
      have e2 : x + h + h = x + 2 * h := by ring
      rw [e1, e2] at this
      refine le_trans (le_of_eq ?_) this
      congr 1; unfold pair; ring
  refine ⟨v, hv, ?_⟩
  simp only [integral_same, sub_zero] at hle
  refine hle.trans (le_of_eq ?_)
  rw [← hw]; push_cast; ring

/-- The page's estimate: Simpson's error is `h⁴ (f‴(b) - f‴(a)) / 180` up to order `h⁶`. -/
theorem simpson_estimate_chain (hF : Chain F 6) (hab : a ≤ b) (hM : ∀ y ∈ Icc a b, |F 6 y| ≤ M)
    {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson (F 0) a b n = some ⟨v, n + 1⟩ ∧
      |v - (∫ x in a..b, F 0 x) - width a b n ^ 4 * (F 3 b - F 3 a) / 180|
        ≤ (b - a) * M * width a b n ^ 6 / 1512 := by
  obtain ⟨m, rfl⟩ := he.two_dvd
  have hw := width_mul a b hn
  obtain ⟨v, hv, hle⟩ := simpson_composite (f := F 0) (P := fun u => ∫ t in a..u, F 0 t)
    (T := fun u => width a b (2 * m) ^ 4 / 180 * F 3 u) (a := a) (b := b)
    (δ := M * width a b (2 * m) ^ 7 / 756) (m := m) (by omega) fun j hj x h hh hx => by
      have := pair_estimate (c := x + h) (h := h) (M := M)
        (primitive (hF.continuous (by omega)) a) hF (hh ▸ width_nonneg hab _) fun y hy =>
          hM y (inside hab (i := 2 * j) (k := 2) hn (by omega)
            (by rw [← hh]; push_cast; linarith [hy.1]) (by rw [← hh]; push_cast; linarith [hy.2]))
      rw [← hh, ← abs_neg]
      have e1 : x + h - h = x := by ring
      have e2 : x + h + h = x + 2 * h := by ring
      rw [e1, e2] at this
      refine le_trans (le_of_eq ?_) this
      congr 1; unfold pair; ring
  refine ⟨v, hv, ?_⟩
  simp only [integral_same, sub_zero] at hle
  have e : v - (∫ x in a..b, F 0 x) - width a b (2 * m) ^ 4 * (F 3 b - F 3 a) / 180 =
      v - (∫ x in a..b, F 0 x) - (width a b (2 * m) ^ 4 / 180 * F 3 b
        - width a b (2 * m) ^ 4 / 180 * F 3 a) := by ring
  rw [e]
  refine hle.trans (le_of_eq ?_)
  rw [← hw]; push_cast; ring

/-- The trapezoids' error is at most `(b - a) M h² / 12` when `|f″| ≤ M` on `[a, b]`. -/
theorem trapezoid_error_chain (hF : Chain F 2) (hab : a ≤ b) (hM : ∀ y ∈ Icc a b, |F 2 y| ≤ M)
    {n : ℕ} (hn : 0 < n) :
    ∃ v, trapezoid (F 0) a b n = ⟨v, n + 1⟩ ∧
      |v - ∫ x in a..b, F 0 x| ≤ (b - a) * M * width a b n ^ 2 / 12 := by
  have hw := width_mul a b hn
  obtain ⟨v, hv, hle⟩ := trapezoid_composite (f := F 0) (P := fun u => ∫ t in a..u, F 0 t)
    (T := fun _ => 0) (a := a) (b := b) (δ := M * width a b n ^ 3 / 12) hn
    fun j hj x h hh hx => by
      have := panel_error (x := x) (h := h) (M := M)
        (primitive (hF.continuous (by omega)) a) hF (hh ▸ width_nonneg hab _) fun y hy =>
          hM y (inside hab (i := j) (k := 1) hn (by omega)
            (by rw [← hh]; linarith [hy.1]) (by rw [← hh]; push_cast; linarith [hy.2]))
      rw [← hh, ← abs_neg]
      refine le_trans (le_of_eq ?_) this
      congr 1; unfold panel; ring
  refine ⟨v, hv, ?_⟩
  simp only [integral_same, sub_zero] at hle
  refine hle.trans (le_of_eq ?_)
  rw [← hw]; ring

/-- The trapezoids' error is `h² (f'(b) - f'(a)) / 12` up to order `h⁴`. -/
theorem trapezoid_estimate_chain (hF : Chain F 4) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |F 4 y| ≤ M) {n : ℕ} (hn : 0 < n) :
    ∃ v, trapezoid (F 0) a b n = ⟨v, n + 1⟩ ∧
      |v - (∫ x in a..b, F 0 x) - width a b n ^ 2 * (F 1 b - F 1 a) / 12|
        ≤ (b - a) * M * width a b n ^ 4 / 720 := by
  have hw := width_mul a b hn
  obtain ⟨v, hv, hle⟩ := trapezoid_composite (f := F 0) (P := fun u => ∫ t in a..u, F 0 t)
    (T := fun u => width a b n ^ 2 / 12 * F 1 u) (a := a) (b := b)
    (δ := M * width a b n ^ 5 / 720) hn fun j hj x h hh hx => by
      have := panel_estimate (x := x) (h := h) (M := M)
        (primitive (hF.continuous (by omega)) a) hF (hh ▸ width_nonneg hab _) fun y hy =>
          hM y (inside hab (i := j) (k := 1) hn (by omega)
            (by rw [← hh]; linarith [hy.1]) (by rw [← hh]; push_cast; linarith [hy.2]))
      rw [← hh, ← abs_neg]
      refine le_trans (le_of_eq ?_) this
      congr 1; unfold panel; ring
  refine ⟨v, hv, ?_⟩
  simp only [integral_same, sub_zero] at hle
  have e : v - (∫ x in a..b, F 0 x) - width a b n ^ 2 * (F 1 b - F 1 a) / 12 =
      v - (∫ x in a..b, F 0 x) - (width a b n ^ 2 / 12 * F 1 b
        - width a b n ^ 2 / 12 * F 1 a) := by ring
  rw [e]
  refine hle.trans (le_of_eq ?_)
  rw [← hw]; ring

end Composite

/-! ## The same, said of a smooth function -/

section Smooth

variable {f : ℝ → ℝ} {a b M : ℝ}

theorem chain_of_contDiff {k : ℕ} (hf : ContDiff ℝ k f) : Chain (fun i => iteratedDeriv i f) k := by
  intro i hi x
  have := (hf.differentiable_iteratedDeriv i (by exact_mod_cast hi)) x
  simpa only [iteratedDeriv_succ] using this.hasDerivAt

theorem simpson_error (hf : ContDiff ℝ 4 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 4 f y| ≤ M) {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson f a b n = some ⟨v, n + 1⟩ ∧
      |v - ∫ x in a..b, f x| ≤ (b - a) * M * width a b n ^ 4 / 180 := by
  have := simpson_error_chain (chain_of_contDiff (k := 4) hf) hab hM hn he
  simpa only [iteratedDeriv_zero] using this

theorem simpson_estimate (hf : ContDiff ℝ 6 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 6 f y| ≤ M) {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson f a b n = some ⟨v, n + 1⟩ ∧
      |v - (∫ x in a..b, f x)
          - width a b n ^ 4 * (iteratedDeriv 3 f b - iteratedDeriv 3 f a) / 180|
        ≤ (b - a) * M * width a b n ^ 6 / 1512 := by
  have := simpson_estimate_chain (chain_of_contDiff (k := 6) hf) hab hM hn he
  simpa only [iteratedDeriv_zero] using this

theorem trapezoid_error (hf : ContDiff ℝ 2 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 2 f y| ≤ M) {n : ℕ} (hn : 0 < n) :
    ∃ v, trapezoid f a b n = ⟨v, n + 1⟩ ∧
      |v - ∫ x in a..b, f x| ≤ (b - a) * M * width a b n ^ 2 / 12 := by
  have := trapezoid_error_chain (chain_of_contDiff (k := 2) hf) hab hM hn
  simpa only [iteratedDeriv_zero] using this

theorem trapezoid_estimate (hf : ContDiff ℝ 4 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 4 f y| ≤ M) {n : ℕ} (hn : 0 < n) :
    ∃ v, trapezoid f a b n = ⟨v, n + 1⟩ ∧
      |v - (∫ x in a..b, f x) - width a b n ^ 2 * (deriv f b - deriv f a) / 12|
        ≤ (b - a) * M * width a b n ^ 4 / 720 := by
  have := trapezoid_estimate_chain (chain_of_contDiff (k := 4) hf) hab hM hn
  simpa only [iteratedDeriv_zero, iteratedDeriv_one] using this

theorem width_double (a b : ℝ) (n : ℕ) : width a b (2 * n) = width a b n / 2 := by
  unfold width; push_cast; rw [div_div, mul_comm (2 : ℝ)]

/-- Halving the panels divides Simpson's error by sixteen, up to order `h⁶`. -/
theorem simpson_halving (hf : ContDiff ℝ 6 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 6 f y| ≤ M) {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v w, simpson f a b n = some ⟨v, n + 1⟩ ∧ simpson f a b (2 * n) = some ⟨w, 2 * n + 1⟩ ∧
      |16 * (w - ∫ x in a..b, f x) - (v - ∫ x in a..b, f x)|
        ≤ (b - a) * M * width a b n ^ 6 / 1200 := by
  obtain ⟨v, hv, h1⟩ := simpson_estimate hf hab hM hn he
  obtain ⟨w, hw, h2⟩ := simpson_estimate hf hab hM (n := 2 * n) (by omega) (even_two_mul n)
  refine ⟨v, w, hv, hw, ?_⟩
  rw [width_double] at h2
  have hM0 : 0 ≤ M := (abs_nonneg _).trans (hM a ⟨le_rfl, hab⟩)
  have h0 : 0 ≤ (b - a) * M * width a b n ^ 6 := by
    have := sub_nonneg.mpr hab; have := width_nonneg hab n; positivity
  have h1 := abs_le.mp h1
  have h2 := abs_le.mp h2
  ring_nf at h0 h1 h2 ⊢
  exact abs_le.mpr ⟨by linarith [h1.1, h1.2, h2.1, h2.2], by linarith [h1.1, h1.2, h2.1, h2.2]⟩

/-- Halving the panels divides the trapezoids' error by four, up to order `h⁴`. -/
theorem trapezoid_halving (hf : ContDiff ℝ 4 f) (hab : a ≤ b)
    (hM : ∀ y ∈ Icc a b, |iteratedDeriv 4 f y| ≤ M) {n : ℕ} (hn : 0 < n) :
    ∃ v w, trapezoid f a b n = ⟨v, n + 1⟩ ∧ trapezoid f a b (2 * n) = ⟨w, 2 * n + 1⟩ ∧
      |4 * (w - ∫ x in a..b, f x) - (v - ∫ x in a..b, f x)|
        ≤ (b - a) * M * width a b n ^ 4 / 576 := by
  obtain ⟨v, hv, h1⟩ := trapezoid_estimate hf hab hM hn
  obtain ⟨w, hw, h2⟩ := trapezoid_estimate hf hab hM (n := 2 * n) (by omega)
  refine ⟨v, w, hv, hw, ?_⟩
  rw [width_double] at h2
  have h1 := abs_le.mp h1
  have h2 := abs_le.mp h2
  ring_nf at h1 h2 ⊢
  exact abs_le.mpr ⟨by linarith [h1.1, h1.2, h2.1, h2.2], by linarith [h1.1, h1.2, h2.1, h2.2]⟩

end Smooth

/-! ## The page's sine -/

/-- `sin` and its first six derivatives. -/
noncomputable def sines : ℕ → ℝ → ℝ
  | 0 => Real.sin
  | 1 => Real.cos
  | 2 => fun x => -Real.sin x
  | 3 => fun x => -Real.cos x
  | 4 => Real.sin
  | 5 => Real.cos
  | _ => fun x => -Real.sin x

theorem sines_chain : Chain sines 6 := by
  intro i hi x
  have hs := Real.hasDerivAt_sin x
  have hc := Real.hasDerivAt_cos x
  interval_cases i
  · exact hs
  · exact hc
  · exact hs.neg
  · exact hc.neg.congr_deriv (neg_neg _)
  · exact hs
  · exact hc

theorem sine_integral : ∫ x in (0 : ℝ)..Real.pi, Real.sin x = 2 := by
  rw [integral_eq_sub_of_hasDerivAt (f := fun x => -Real.cos x)
    (fun x _ => (Real.hasDerivAt_cos x).neg.congr_deriv (neg_neg _))
    (Real.continuous_sin.intervalIntegrable _ _)]
  rw [Real.cos_pi, Real.cos_zero]; norm_num

/-- On `sin x` over `[0, π]` Simpson's error is `h⁴/90`, up to `π h⁶/1512`. -/
theorem simpson_sine {n : ℕ} (hn : 0 < n) (he : Even n) :
    ∃ v, simpson Real.sin 0 Real.pi n = some ⟨v, n + 1⟩ ∧
      |v - 2 - (Real.pi / n) ^ 4 / 90| ≤ Real.pi * (Real.pi / n) ^ 6 / 1512 := by
  obtain ⟨v, hv, h⟩ := simpson_estimate_chain (F := sines) (M := 1) sines_chain
    Real.pi_pos.le (fun y _ => by
      show |-Real.sin y| ≤ 1
      rw [abs_neg]; exact Real.abs_sin_le_one y) hn he
  refine ⟨v, hv, ?_⟩
  have h3 : sines 3 Real.pi - sines 3 0 = 2 := by
    show -Real.cos Real.pi - -Real.cos 0 = 2
    rw [Real.cos_pi, Real.cos_zero]; norm_num
  have h0 : ∫ x in (0 : ℝ)..Real.pi, sines 0 x = 2 := sine_integral
  rw [h3, h0] at h
  simp only [width, sub_zero, mul_one] at h
  convert h using 3; ring

/-- The page's number: on 1,024 panels the exact rule errs by `9.8437e-13`, right in every digit. -/
theorem simpson_sine_1024 :
    ∃ v, simpson Real.sin 0 Real.pi 1024 = some ⟨v, 1025⟩ ∧ |v - 2 - 9.8437e-13| < 5e-18 := by
  obtain ⟨v, hv, h⟩ := simpson_sine (n := 1024) (by norm_num) (by decide)
  refine ⟨v, hv, ?_⟩
  have l := Real.pi_gt_d20
  have u := Real.pi_lt_d20
  have p := Real.pi_pos.le
  have l4 : (3.14159265358979323846 : ℝ) ^ 4 ≤ Real.pi ^ 4 :=
    pow_le_pow_left₀ (by norm_num) l.le 4
  have u4 : Real.pi ^ 4 ≤ (3.14159265358979323847 : ℝ) ^ 4 :=
    pow_le_pow_left₀ p u.le 4
  have u7 : Real.pi ^ 7 ≤ (3.14159265358979323847 : ℝ) ^ 7 :=
    pow_le_pow_left₀ p u.le 7
  have h := abs_le.mp h
  push_cast at h
  have e4 : (Real.pi / 1024) ^ 4 / 90 = Real.pi ^ 4 / (1024 ^ 4 * 90) := by ring
  have e7 : Real.pi * (Real.pi / 1024) ^ 6 / 1512 = Real.pi ^ 7 / (1024 ^ 6 * 1512) := by ring
  rw [e4, e7] at h
  norm_num at h l4 u4 u7 ⊢
  exact abs_lt.mpr ⟨by linarith [h.1], by linarith [h.2]⟩

end Algoglyph.SimpsonQuadrature
