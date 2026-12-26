/-!
# Cell-averaging CFAR detection, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A cell is compared with the sum of
its neighbours, a guard to either side left out, times a factor that depends only on how many neighbours there
are.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `threshold_scales`: when every power is multiplied by the same number, so is every threshold.
- `same_hits`: so for every signal and every positive factor the very same cells are hits. The loudness of the
  noise has no say in what is found; this is the "constant" in the name.
- `own_cell_free`: a cell's threshold does not depend on the power of the cell itself, so a target does not
  hide itself.
- The reference cases (`cases.lean`): that the factor of every count of neighbours gives the rate of false
  alarms asked for by the law `(1 + factor) ^ count · rate = 1`, and every threshold and every hit, exactly.

Not proved:
- The law itself, which is a statement of probability: that in noise whose power is exponentially distributed,
  and equal in all the cells, a quiet cell passes with that rate. Nor anything about rounding, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.CaCfar

/-- The sum of a list. -/
def total : List Rat → Rat
  | [] => 0
  | v :: vs => v + total vs

/-- The neighbours of cell `n`: up to `train` cells before the guard and up to `train` after it. -/
def near (guard train n : Nat) (xs : List Rat) : List Rat :=
  (xs.take (n - guard)).drop (n - guard - train) ++ (xs.drop (n + guard + 1)).take train

/-- The factor for the count of neighbours, times their sum. -/
def threshold (factor : Nat → Rat) (guard train : Nat) (xs : List Rat) (n : Nat) : Rat :=
  factor (near guard train n xs).length * total (near guard train n xs)

/-- A cell is a hit when it stands above its threshold. -/
def Hit (factor : Nat → Rat) (guard train : Nat) (xs : List Rat) (n : Nat) : Prop :=
  threshold factor guard train xs n < xs.getD n 0

theorem total_scales (c : Rat) (xs : List Rat) : total (xs.map (c * ·)) = c * total xs := by
  induction xs with
  | nil => simp only [List.map_nil, total]; grind
  | cons v vs ih => simp only [List.map_cons, total, ih]; grind

theorem near_scales (c : Rat) (g t n : Nat) (xs : List Rat) :
    near g t n (xs.map (c * ·)) = (near g t n xs).map (c * ·) := by
  simp only [near, List.map_append, List.map_take, List.map_drop]

theorem threshold_scales (c : Rat) (f : Nat → Rat) (g t n : Nat) (xs : List Rat) :
    threshold f g t (xs.map (c * ·)) n = c * threshold f g t xs n := by
  simp only [threshold, near_scales, total_scales, List.length_map]; grind

theorem getD_scales (c : Rat) (xs : List Rat) (n : Nat) : (xs.map (c * ·)).getD n 0 = c * xs.getD n 0 := by
  induction xs generalizing n with
  | nil => simp only [List.map_nil, List.getD_nil]; grind
  | cons v vs ih =>
    cases n with
    | zero => simp only [List.map_cons, List.getD_cons_zero]
    | succ n => simp only [List.map_cons, List.getD_cons_succ, ih]

theorem same_hits (c : Rat) (loud : 0 < c) (f : Nat → Rat) (g t n : Nat) (xs : List Rat) :
    Hit f g t (xs.map (c * ·)) n ↔ Hit f g t xs n := by
  unfold Hit
  rw [threshold_scales, getD_scales]
  exact Rat.mul_lt_mul_left loud

theorem own_cell_free (f : Nat → Rat) (g t n : Nat) (xs : List Rat) (v : Rat) :
    threshold f g t (xs.set n v) n = threshold f g t xs n := by
  have before : (xs.set n v).take (n - g) = xs.take (n - g) := List.take_set_of_le (by omega)
  have after : (xs.set n v).drop (n + g + 1) = xs.drop (n + g + 1) := List.drop_set_of_lt (by omega)
  simp only [threshold, near, before, after]

/-! ## The reference cases -/

def ratio (n d : Int) : Rat := (n : Rat) / (d : Rat)

/-- What a case states: the rate as a fraction; for every count of neighbours, from none, the factor (a whole
number, 0 where the count does not occur); the guard and the neighbours to a side; whole powers; every
threshold; and the cells that are hits. -/
def Answers (rate factors : List Int) (guard train : Nat) (powers thresholds : List Int) (hits : List Nat) : Prop :=
  let factor (k : Nat) : Rat := ((factors.getD k 0 : Int) : Rat)
  let xs : List Rat := powers.map fun (v : Int) => (v : Rat)
  let cells := List.range powers.length
  (∀ n ∈ cells, let k := (near guard train n xs).length
    (1 + factor k) ^ k * ratio (rate.getD 0 0) (rate.getD 1 1) = 1) ∧
  cells.map (threshold factor guard train xs) = thresholds.map (fun (v : Int) => (v : Rat)) ∧
  cells.filter (fun n => decide (threshold factor guard train xs n < xs.getD n 0)) = hits

example : Answers [1, 4] [0, 3, 1] 0 1 [1, 9, 1] [27, 2, 27] [1] := by unfold Answers; decide +kernel

end Algoglyph.CaCfar
