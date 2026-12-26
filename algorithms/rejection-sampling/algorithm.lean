/-!
# Rejection sampling, in Lean 4

What `algorithm.rhai` rests on, in Lean 4 core (no Mathlib). The box is cut into columns of `bound` cells each,
so that every cell is hit equally often; a hit is kept when its cell lies under the curve.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `kept_column`: of the `bound` cells of a column exactly as many are kept as the curve is high there, or all of
  them where the curve is higher than the box.
- `kept_exact`: under a bound that holds, that is the height of the curve: what is kept is spread as the curve.
- `kept_all`: over all columns as many cells are kept as the curve has under it, of the `bound` times the number
  of columns there are. That is the chance of a try to be kept.
- `too_low`: where the curve stands above the box, fewer are kept than the curve asks for.
- The reference cases (`cases.lean`), over fractions, for a curve of straight pieces: which tries are kept, and
  every value, exactly.

Not proved:
- The step from cells to a continuous curve, anything about the source of the numbers or about rounding, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.RejectionSampling

/-- The cells of one column that are kept, counted from the ground. -/
def kept (bound high : Nat) : Nat := (List.range bound).countP fun cell => decide (cell < high)

theorem kept_column (bound high : Nat) : kept bound high = min high bound := by
  unfold kept
  induction bound with
  | zero => simp
  | succ n ih => rw [List.range_succ, List.countP_append, ih]; by_cases h : n < high <;> simp [h] <;> omega

theorem kept_exact (bound high : Nat) (holds : high ≤ bound) : kept bound high = high := by
  rw [kept_column]; omega

theorem kept_all (bound : Nat) (curve : List Nat) (holds : ∀ h ∈ curve, h ≤ bound) :
    (curve.map (kept bound)).sum = curve.sum ∧ curve.sum ≤ bound * curve.length := by
  induction curve with
  | nil => simp
  | cons h hs ih =>
    have ⟨a, b⟩ := ih (fun k m => holds k (List.mem_cons_of_mem _ m))
    have top := holds h (by simp)
    simp only [List.map_cons, List.sum_cons, List.length_cons, kept_exact bound h top, a, Nat.mul_add]
    exact ⟨trivial, by omega⟩

theorem too_low (bound high : Nat) (h : bound < high) : kept bound high < high := by
  rw [kept_column]; omega

/-! ## The reference cases -/

/-- The curve through heights evenly apart, at `z` steps from the first. -/
def curve : List Rat → Rat → Rat
  | [], _ => 0
  | [h], _ => h
  | h :: k :: hs, z => if z ≤ 1 then h + z * (k - h) else curve (k :: hs) (z - 1)

/-- The tries, two numbers each, and what is kept of them. -/
def draws (low high bound : Rat) (heights : List Rat) : List Rat → List Rat
  | s :: v :: us =>
    let rest := draws low high bound heights us
    if v * bound < curve heights (s * ((heights.length : Rat) - 1)) then (low + s * (high - low)) :: rest else rest
  | _ => []

/-- What a case states: whole ends, bound and heights, the numbers as `picks` over `grid`, and every value kept as
a fraction. -/
def Answers (low high bound : Int) (heights : List Int) (grid : Int) (picks nums dens : List Int) : Prop :=
  draws low high bound (heights.map fun (h : Int) => (h : Rat)) (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 0 2 2 [0, 2] 4 [2, 1, 1, 3, 3, 2] [1, 3] [1, 2] := by unfold Answers; decide +kernel

end Algoglyph.RejectionSampling
