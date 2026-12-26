/-!
# Gibbs sampling, in Lean 4

What `algorithm.rhai` rests on, in Lean 4 core (no Mathlib). A table of weights over rows and columns; one turn
draws the column anew from the row it stands in, the next the row anew from the column.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `picked_exactly`: of the numbers 0, 1, … up to the sum of a line, taken once each, exactly as many pick a cell
  as the cell weighs.
- `line_keeps`: when the walkers in a line stand as its weights say and every one of them draws its cell anew, the
  line stands as before.
- `column_turn` and `row_turn`: so either turn, made by all walkers at once, leaves the whole table as it was.
- The reference cases (`cases.lean`): every cell visited and the chance of every draw, exactly.

Not proved:
- That a walk from any start comes to the table, or how long it takes. Between parts that share no row and no
  column it never crosses. Nor anything about the source of the numbers or about rounding, or that `algorithm.rhai`
  computes this model.
-/

namespace Algoglyph.GibbsSampling

/-- The cell of a line in which the whole number `k` falls. -/
def pick : List Nat → Nat → Nat
  | [], _ => 0
  | w :: ws, k => if k < w then 0 else pick ws (k - w) + 1

theorem picked_exactly (ws : List Nat) (i : Nat) (h : i < ws.length) :
    (List.range ws.sum).countP (fun k => decide (pick ws k = i)) = ws.getD i 0 := by
  induction ws generalizing i with
  | nil => simp at h
  | cons w ws ih =>
    rw [List.sum_cons, List.range_add, List.countP_append, List.countP_map]
    have first : (List.range w).countP (fun k => decide (pick (w :: ws) k = i)) = if i = 0 then w else 0 := by
      have same : ∀ k ∈ List.range w, decide (pick (w :: ws) k = i) = decide (i = 0) := by
        intro k hk
        have : k < w := List.mem_range.mp hk
        simp only [pick, this, ite_true]
        exact decide_eq_decide.mpr eq_comm
      rw [List.countP_congr (fun k hk => by rw [same k hk])]
      by_cases z : i = 0 <;> simp [z]
    rw [first]
    have rest : ((fun k => decide (pick (w :: ws) k = i)) ∘ fun x => w + x) = fun k => decide (pick ws k + 1 = i) := by
      funext k
      have : ¬ w + k < w := by omega
      simp only [Function.comp, pick, this, ite_false, Nat.add_sub_cancel_left]
    rw [rest]
    cases i with
    | zero => simp
    | succ j =>
      have := ih j (by simpa using h)
      simpa using this

/-- The walkers of a line, all drawing anew: how many stand on a cell of weight `w` afterwards. -/
def redrawn (line : List Rat) (w : Rat) : Rat := (line.map fun stood => stood * (w / line.sum)).sum

theorem line_keeps (line : List Rat) (w : Rat) (h : line.sum ≠ 0) : redrawn line w = w := by
  have pull : ∀ (l : List Rat) (c : Rat), (l.map fun s => s * c).sum = l.sum * c := by
    intro l c
    induction l with
    | nil => simp
    | cons a l ih => simp only [List.map_cons, List.sum_cons, ih, Rat.add_mul]
  unfold redrawn
  rw [pull, Rat.div_def, Rat.mul_comm w, ← Rat.mul_assoc, Rat.mul_inv_cancel _ h, Rat.one_mul]

/-- A row of a table, and a column of it. -/
def rowOf (t : Nat → Nat → Rat) (cols r : Nat) : List Rat := (List.range cols).map fun c => t r c
def colOf (t : Nat → Nat → Rat) (rows c : Nat) : List Rat := (List.range rows).map fun r => t r c

theorem column_turn (t : Nat → Nat → Rat) (cols r c : Nat) (h : (rowOf t cols r).sum ≠ 0) :
    redrawn (rowOf t cols r) (t r c) = t r c := line_keeps _ _ h

theorem row_turn (t : Nat → Nat → Rat) (rows r c : Nat) (h : (colOf t rows c).sum ≠ 0) :
    redrawn (colOf t rows c) (t r c) = t r c := line_keeps _ _ h

/-! ## The reference cases -/

/-- The cell of a line in which `z` falls, cells counted from the first. -/
def fall : List Rat → Rat → Nat
  | [], _ => 0
  | w :: ws, z => if z < w then 0 else fall ws (z - w) + 1

/-- The walk: every cell after its draw and the chance the draw had; `across` says whose turn it is. -/
def walk (t : List (List Rat)) (across : Bool) (row col : Nat) : List Rat → List (Nat × Nat × Rat)
  | [] => []
  | u :: us =>
    let line := if across then t.getD row [] else t.map fun r => r.getD col 0
    let at_ := fall line (u * line.sum)
    let row' := if across then row else at_
    let col' := if across then at_ else col
    (row', col', line.getD at_ 0 / line.sum) :: walk t (!across) row' col' us

/-- What a case states: the table in whole numbers, the start, the numbers as `picks` over `grid`, and for every draw
the cell it leads to and its chance as a fraction. -/
def Answers (table : List (List Int)) (row col : Nat) (grid : Int) (picks : List Int) (rows cols : List Nat)
    (nums dens : List Int) : Prop :=
  walk (table.map fun r => r.map fun (v : Int) => (v : Rat)) true row col (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  = List.zipWith (fun s c => (s, c)) rows (List.zipWith (fun s c => (s, c)) cols
      (List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens))

example : Answers [[1, 3], [1, 1]] 0 0 4 [1, 3, 2] [0, 1, 1] [1, 1, 1] [3, 1, 1] [4, 4, 2] := by
  unfold Answers; decide +kernel

end Algoglyph.GibbsSampling
