/-!
# Roots and Logarithms by Hand, in Lean 4

The integer facts the package's square roots stand on, in Lean 4 core (no Mathlib), on natural
numbers: the fixed-point root X of x² = a is an integer with X² ≤ T < (X + 1)², T = a·S².

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `sqrt_unique`: two naturals r and s with r² ≤ T < (r + 1)² and s² ≤ T < (s + 1)² are equal, so
  the bound `fn check` tests of the pencil root (reference_holds) pins it as ⌊√T⌋, and the same
  bound pins each rung of the ladder as ⌊√(r_{k−1}·S)⌋.
- `newton_ge`: the integer Newton step ⌊(x + ⌊T/x⌋)/2⌋ from any x > 0 is never below a root
  r with r² ≤ T: the arithmetic–geometric mean bound in integers, which `fn check` requires of
  every iterate after the start.
- `newton_lt`: above the root (T < x²) the step falls strictly, so the iterates descend to ⌊√T⌋.
- `bisect_keeps`: a bisection step keeps lo² ≤ T, the bracket `fn check` requires.
- `newtons_ge`: so every iterate after the first is at least ⌊√T⌋, however many are run.
- `reference_sqrt2`: for the reference request, a = 2 at 8 digits, the pencil root 141,421,356
  satisfies the bound against T = 2·10¹⁶, by `decide`.

Not proved:
- That `algorithm.rhai` computes these: the script runs in 64-bit integers in the bounded
  engine, and no proof connects it to the statements here; its tests hold its iterates to the
  plate's BigInt kernel at the same precision.
- The orders of convergence (Newton's 2, the secant method's golden ratio, bisection's one bit a
  step) and the ladder's accuracy: they are measured by the plate and the package in double
  precision, as correct digits, and not stated here.
- The logarithms: the ladder's bits and Feynman's correction, and the atanh series reference,
  are real analysis that Lean core does not have.
-/

namespace Algoglyph.RootsAndLogarithms

theorem sq_mono {r s : Nat} (h : r ≤ s) : r * r ≤ s * s := Nat.mul_le_mul h h

theorem sqrt_unique {r s T : Nat} (hr : r * r ≤ T) (hr' : T < (r + 1) * (r + 1))
    (hs : s * s ≤ T) (hs' : T < (s + 1) * (s + 1)) : r = s := by
  rcases Nat.lt_trichotomy r s with h | h | h
  · have := sq_mono (show r + 1 ≤ s by omega); omega
  · exact h
  · have := sq_mono (show s + 1 ≤ r by omega); omega

theorem newton_ge {x T r : Nat} (hx : 0 < x) (hr : r * r ≤ T) : r ≤ (x + T / x) / 2 := by
  apply Nat.le_of_lt_succ
  apply Nat.lt_of_not_le
  intro h
  -- 2r ≥ x + q + 1 with q = ⌊T/x⌋, and T < (q + 1)·x
  have hq : T < (T / x + 1) * x := by
    have := Nat.lt_div_mul_add (a := T) hx
    rw [Nat.add_mul, Nat.one_mul]; exact this
  have h2 : x + T / x + 1 ≤ 2 * r := by omega
  have h3 := sq_mono h2
  -- (x + q + 1)² ≥ 4·x·(q + 1), the square (x − q − 1)² being nonnegative
  have amgm : 4 * (x * (T / x + 1)) ≤ (x + T / x + 1) * (x + T / x + 1) := by
    generalize T / x = q
    rcases Nat.le_total x (q + 1) with hle | hle
    · obtain ⟨d, hd⟩ := Nat.exists_eq_add_of_le hle
      rw [show x + q + 1 = x + (q + 1) by omega, hd]
      grind
    · obtain ⟨d, hd⟩ := Nat.exists_eq_add_of_le hle
      rw [show x + q + 1 = x + (q + 1) by omega, hd]
      grind
  have : 2 * r * (2 * r) = 4 * (r * r) := by grind
  grind

theorem newton_lt {x T : Nat} (hx : 0 < x) (h : T < x * x) : (x + T / x) / 2 < x := by
  have : T / x < x := (Nat.div_lt_iff_lt_mul hx).2 h
  omega

theorem bisect_keeps {lo hi T : Nat} (h : lo * lo ≤ T) :
    let m := (lo + hi) / 2
    (if m * m ≤ T then m else lo) * (if m * m ≤ T then m else lo) ≤ T := by
  intro m
  by_cases hm : m * m ≤ T <;> simp [hm, h]

theorem reference_sqrt2 :
    141421356 * 141421356 ≤ 2 * 10 ^ 16 ∧ 2 * 10 ^ 16 < 141421357 * 141421357 := by decide

/-- Newton's integer iterates from `x`: x itself and the next k. -/
def newtons (T : Nat) : Nat → Nat → List Nat
  | 0, x => [x]
  | k + 1, x => x :: newtons T k ((x + T / x) / 2)

/-- The lower end of the bracket from [lo, hi]: lo itself and after each of the next k halvings. -/
def halvings (T : Nat) : Nat → Nat → Nat → List Nat
  | 0, lo, _ => [lo]
  | k + 1, lo, hi =>
    let m := (lo + hi) / 2
    lo :: (if m * m ≤ T then halvings T k m hi else halvings T k lo m)

theorem newtons_ge {T r : Nat} (hr : r * r ≤ T) (pos : 0 < r) : ∀ (k x : Nat), 0 < x →
    ∀ y ∈ (newtons T k x).tail, r ≤ y
  | 0, _, _, y, hy => by simp [newtons] at hy
  | k + 1, x, hx, y, hy => by
    have low : r ≤ (x + T / x) / 2 := newton_ge hx hr
    simp only [newtons, List.tail_cons] at hy
    cases k with
    | zero =>
      simp only [newtons, List.mem_singleton] at hy
      exact hy ▸ low
    | succ k =>
      have rest := newtons_ge hr pos (k + 1) ((x + T / x) / 2) (by omega) y
      simp only [newtons, List.tail_cons] at rest
      simp only [newtons, List.mem_cons] at hy
      rcases hy with rfl | hy
      · exact low
      · exact rest hy

/-- The root of a number a at a precision of `digits` places: r is ⌊√(a·10^(2·digits))⌋, and Newton and
bisection from the scale itself pass through the iterates given. -/
def Rooted (a digits r : Nat) (newton bisection : List Nat) : Prop :=
  let S := 10 ^ digits
  let T := a * S * S
  (r * r ≤ T ∧ T < (r + 1) * (r + 1)) ∧ newtons T (newton.length - 1) S = newton ∧
    halvings T (bisection.length - 1) S (a * S) = bisection

instance (a digits r : Nat) (newton bisection : List Nat) :
    Decidable (Rooted a digits r newton bisection) := by unfold Rooted; infer_instance

end Algoglyph.RootsAndLogarithms
