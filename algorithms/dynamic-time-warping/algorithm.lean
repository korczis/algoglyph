/-!
# Dynamic time warping, in Lean 4

A model of `algorithm.rhai` over exact rationals, in Lean 4 core (no Mathlib): the table of
accumulated costs, filled row by row from the three pairs before each pair, inside a Sakoe-Chiba
band. `Warp` is a warping path as the definition gives it: it starts at the first pair, and each
step moves one frame on in one series or in both.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `cell_least`: from the least costs of the pairs before it, one step gives the least cost of a
  path to a pair, or shows that no path inside the band reaches it.
- `row_least`: so every entry of the table is the least cost of a warping path to its pair, for
  any costs, below 0 too, and any band.
- The reference cases (`cases.lean`): the distance `cases.json` states is the least cost of a path
  from the first pair to the last, and the band admits as many pairs as it says.

Not proved:
- That `algorithm.rhai` computes this model: it fills the table by columns in 64-bit floating
  point. The tests compare it with a dynamic programme written apart from it.
- That the path the script traces back is one of the cheapest: the package's check re-adds its
  costs, and the certificate bounds them from below.
- The band's edge in floating point: the model compares whole numbers, the script a quotient.
- That the distance is a metric. It is not: the triangle inequality fails for warping distances.
-/

namespace Algoglyph.DynamicTimeWarping

/-- The grid of an alignment: the cost of each pair of frames, and which pairs the band admits. -/
structure Grid where
  cost : Nat → Nat → Rat
  band : Nat → Nat → Bool

/-- `Warp g i j t`: a warping path from the first pair to `(i, j)`, inside the band, of total cost
`t`. Each step moves one frame on in one series or in both. -/
inductive Warp (g : Grid) : Nat → Nat → Rat → Prop
  | start (h : g.band 0 0 = true) : Warp g 0 0 (g.cost 0 0)
  | down {i j : Nat} {t : Rat} (p : Warp g i j t) (h : g.band (i + 1) j = true) :
      Warp g (i + 1) j (t + g.cost (i + 1) j)
  | right {i j : Nat} {t : Rat} (p : Warp g i j t) (h : g.band i (j + 1) = true) :
      Warp g i (j + 1) (t + g.cost i (j + 1))
  | both {i j : Nat} {t : Rat} (p : Warp g i j t) (h : g.band (i + 1) (j + 1) = true) :
      Warp g (i + 1) (j + 1) (t + g.cost (i + 1) (j + 1))

/-- The lesser of two accumulated costs, `none` for a pair no path reaches. -/
def least : Option Rat → Option Rat → Option Rat
  | none, y => y
  | x, none => x
  | some x, some y => some (if y < x then y else x)

/-- One cell from the three before it. -/
def cell (g : Grid) (i j : Nat) (before : Option Rat) : Option Rat :=
  if g.band i j then before.map (· + g.cost i j) else none

/-- A row after the first, from the row above it: `diag` is above and to the left, `left` the cell
just made, `j` its column. -/
def nextRow (g : Grid) (i : Nat) : Nat → Option Rat → Option Rat → List (Option Rat) → List (Option Rat)
  | _, _, _, [] => []
  | j, diag, left, up :: above =>
    let v := cell g i j (least diag (least up left))
    v :: nextRow g i (j + 1) up v above

/-- The first row, to the right of its first cell. -/
def firstRow (g : Grid) : Nat → Option Rat → Nat → List (Option Rat)
  | _, _, 0 => []
  | j, left, n + 1 =>
    let v := cell g 0 j left
    v :: firstRow g (j + 1) v n

/-- Row `i` of the table of accumulated costs, with `n + 1` columns. -/
def row (g : Grid) (n : Nat) : Nat → List (Option Rat)
  | 0 =>
    let v := if g.band 0 0 then some (g.cost 0 0) else none
    v :: firstRow g 1 v n
  | i + 1 => nextRow g (i + 1) 0 none none (row g n i)

/-- `v` is the least cost of a warping path to `(i, j)`, or `none` when there is no path. -/
def Least (g : Grid) (i j : Nat) : Option Rat → Prop
  | some t => Warp g i j t ∧ ∀ t', Warp g i j t' → t ≤ t'
  | none => ∀ t, ¬ Warp g i j t

theorem warp_band {g : Grid} {i j : Nat} {t : Rat} (p : Warp g i j t) : g.band i j = true := by
  cases p <;> assumption

/-- The three ways into a pair, with `none` for a way the grid's edge closes. -/
theorem cell_least {g : Grid} {i j : Nat} {a b c : Option Rat} (start : ¬(i = 0 ∧ j = 0))
    (ha : match i, j with | i + 1, j + 1 => Least g i j a | _, _ => a = none)
    (hb : match i with | i + 1 => Least g i j b | 0 => b = none)
    (hc : match j with | j + 1 => Least g i j c | 0 => c = none) :
    Least g i j (cell g i j (least a (least b c))) := by
  unfold cell
  by_cases hbd : g.band i j = true
  · rw [ite_eq_left hbd]
    rcases i with _ | i <;> rcases j with _ | j
    · exact absurd ⟨rfl, rfl⟩ start
    · subst ha hb
      cases c with
      | none => intro t p; cases p with | right p _ => exact hc _ p
      | some c => exact ⟨.right hc.1 hbd, fun t' p => by cases p with | right p _ => have := hc.2 _ p; grind⟩
    · subst ha hc
      cases b with
      | none => intro t p; cases p with | down p _ => exact hb _ p
      | some b => exact ⟨.down hb.1 hbd, fun t' p => by cases p with | down p _ => have := hb.2 _ p; grind⟩
    · dsimp only at ha hb hc
      have low : ∀ v, least a (least b c) = some v → Warp g (i + 1) (j + 1) (v + g.cost (i + 1) (j + 1)) := by
        intro v hv
        cases a <;> cases b <;> cases c <;> simp only [least, Option.some.injEq, reduceCtorEq] at hv
        all_goals (repeat' split at hv)
        all_goals subst hv
        all_goals first
          | exact .both ha.1 hbd
          | exact .down hb.1 hbd
          | exact .right hc.1 hbd
      cases hv : least a (least b c) with
      | none =>
        cases a <;> cases b <;> cases c <;> simp only [least, reduceCtorEq] at hv
        intro t p
        cases p with
        | both p _ => exact ha _ p
        | down p _ => exact hb _ p
        | right p _ => exact hc _ p
      | some v =>
        refine ⟨low v hv, fun t' p => ?_⟩
        cases p with
        | both p _ =>
          cases a with
          | none => exact absurd p (ha _)
          | some a => have := ha.2 _ p; cases b <;> cases c <;> simp only [least, Option.some.injEq] at hv <;> grind
        | down p _ =>
          cases b with
          | none => exact absurd p (hb _)
          | some b => have := hb.2 _ p; cases a <;> cases c <;> simp only [least, Option.some.injEq] at hv <;> grind
        | right p _ =>
          cases c with
          | none => exact absurd p (hc _)
          | some c => have := hc.2 _ p; cases a <;> cases b <;> simp only [least, Option.some.injEq] at hv <;> grind
  · rw [ite_eq_right hbd]
    exact fun t p => hbd (warp_band p)

theorem firstRow_least {g : Grid} : ∀ (n j : Nat) (left : Option Rat), Least g 0 j left →
    ∀ k v, (firstRow g (j + 1) left n)[k]? = some v → Least g 0 (j + 1 + k) v
  | 0, _, _, _, k, v, h => by simp [firstRow] at h
  | n + 1, j, left, hl, k, v, h => by
    have here : Least g 0 (j + 1) (cell g 0 (j + 1) left) := by
      have := cell_least (g := g) (i := 0) (j := j + 1) (a := none) (b := none) (c := left)
        (by simp) rfl rfl hl
      cases left <;> exact this
    unfold firstRow at h
    cases k with
    | zero => simp only [List.getElem?_cons_zero, Option.some.injEq] at h; exact h ▸ here
    | succ k =>
      rw [List.getElem?_cons_succ] at h
      have := firstRow_least n (j + 1) _ here k v h
      rwa [show j + 1 + (k + 1) = j + 1 + 1 + k by omega]

theorem nextRow_least {g : Grid} {i : Nat} : ∀ (above : List (Option Rat)) (j : Nat)
    (diag left : Option Rat),
    (match j with | j + 1 => Least g i j diag | 0 => diag = none) →
    (match j with | j + 1 => Least g (i + 1) j left | 0 => left = none) →
    (∀ k v, above[k]? = some v → Least g i (j + k) v) →
    ∀ k v, (nextRow g (i + 1) j diag left above)[k]? = some v → Least g (i + 1) (j + k) v
  | [], _, _, _, _, _, _, k, v, h => by simp [nextRow] at h
  | up :: above, j, diag, left, hd, hl, ha, k, v, h => by
    have hu : Least g i j up := ha 0 up rfl
    have here : Least g (i + 1) j (cell g (i + 1) j (least diag (least up left))) := by
      cases j with
      | zero => exact cell_least (by simp) hd hu hl
      | succ j => exact cell_least (by simp) hd hu hl
    unfold nextRow at h
    cases k with
    | zero => simp only [List.getElem?_cons_zero, Option.some.injEq] at h; exact h ▸ here
    | succ k =>
      rw [List.getElem?_cons_succ] at h
      have := nextRow_least above (j + 1) up _ hu here (fun k v h => by
        have := ha (k + 1) v (by simpa using h)
        rwa [show j + 1 + k = j + (k + 1) by omega]) k v h
      rwa [show j + (k + 1) = j + 1 + k by omega]

/-- Every entry of the table is the least cost of a warping path to its pair, or says there is none. -/
theorem row_least (g : Grid) (n : Nat) : ∀ i j v, (row g n i)[j]? = some v → Least g i j v
  | 0, j, v, h => by
    have first : Least g 0 0 (if g.band 0 0 then some (g.cost 0 0) else none) := by
      by_cases hb : g.band 0 0 = true
      · rw [ite_eq_left hb]
        exact ⟨.start hb, fun t' p => by cases p; exact Rat.le_refl⟩
      · rw [ite_eq_right hb]
        exact fun t p => hb (warp_band p)
    unfold row at h
    cases j with
    | zero => simp only [List.getElem?_cons_zero, Option.some.injEq] at h; exact h ▸ first
    | succ j =>
      rw [List.getElem?_cons_succ] at h
      have := firstRow_least n 0 _ first j v h
      rwa [show j + 1 = 0 + 1 + j by omega]
  | i + 1, j, v, h => by
    have := nextRow_least (row g n i) 0 none none rfl rfl
      (fun k v h => by simpa using row_least g n i k v h) j v h
    simpa using this

/-! ## The reference cases -/

def distance (x y : Rat) : Rat := if x < y then y - x else x - y

/-- The grid of two series: absolute differences, inside a Sakoe-Chiba band of radius `r` around the
line from the first pair to the last, compared in whole numbers. -/
def gridOf (a b : List Rat) (r : Nat) : Grid where
  cost i j := distance (a.getD i 0) (b.getD j 0)
  band i j :=
    let x := i * (b.length - 1)
    let y := j * (a.length - 1)
    Nat.ble (x - y + (y - x)) (r * (b.length - 1))

/-- What an answer states: the least cost of a warping path from the first pair to the last, and how
many pairs the band admits. -/
def Answers (a b : List Rat) (r : Nat) (d : Rat) (cells : Nat) : Prop :=
  Least (gridOf a b r) (a.length - 1) (b.length - 1) (some d) ∧
    ((List.range a.length).map fun i => (List.range b.length).countP ((gridOf a b r).band i)).sum = cells

theorem answers_of_table {a b : List Rat} {r : Nat} {d : Rat} {cells : Nat}
    (h : (row (gridOf a b r) (b.length - 1) (a.length - 1))[b.length - 1]? = some (some d) ∧
      ((List.range a.length).map fun i => (List.range b.length).countP ((gridOf a b r).band i)).sum =
        cells) : Answers a b r d cells :=
  ⟨row_least _ _ _ _ _ h.1, h.2⟩

end Algoglyph.DynamicTimeWarping
