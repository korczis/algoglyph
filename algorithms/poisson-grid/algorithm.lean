/-!
# Poisson's equation on a grid, in Lean 4

What the answer of `algorithm.rhai` means, over exact rationals, in Lean 4 core (no Mathlib): the
five-point equations at the free nodes of a square box, the held nodes, and how near a small
residual puts a potential to the solution. `lap` is the operator times the cell's area, so a
charge `q` stands on the right as `q` itself.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `maximum_principle`: where every free node lies below the mean of its neighbours, no value
  exceeds the held ones.
- `error_le`: a potential that meets the held nodes and misses each equation by at most `r` is
  within `r c² / 8` of the solution at every node, `c` the cells along a side.
- `solution_unique`: so the equations have one solution at most.
- The reference cases (`cases.lean`): any solution is within the stated tolerance of each value
  `cases.json` states. The kernel relaxes a candidate in whole numbers and then judges its
  residual; the proof rests on that judgement, never on how the candidate was found.

Not proved:
- That a solution exists. The theorems speak of any solution there is.
- Conjugate gradients: neither that they converge, nor in how many steps.
- Anything about `algorithm.rhai` itself, which solves in 64-bit floating point.
- How near the grid's solution is to that of the differential equation.
-/

namespace Algoglyph.PoissonGrid

/-- Four times a node's value less its four neighbours: the operator, times the cell's area. -/
def lap (u : Nat → Nat → Rat) (i j : Nat) : Rat :=
  4 * u i j - u (i - 1) j - u (i + 1) j - u i (j - 1) - u i (j + 1)

/-- The nodes solved for lie strictly inside a box of `c` cells a side; the others are held. -/
def Inside (c : Nat) (free : Nat → Nat → Bool) : Prop :=
  ∀ i j, free i j = true → 1 ≤ i ∧ i < c ∧ 1 ≤ j ∧ j < c

/-- `u` solves the problem: `source` at every free node, `held` at every other node of the box. -/
def Solves (c : Nat) (free : Nat → Nat → Bool) (source held u : Nat → Nat → Rat) : Prop :=
  (∀ i j, free i j = true → lap u i j = source i j) ∧
    ∀ i j, i ≤ c → j ≤ c → free i j = false → u i j = held i j

theorem greatest {α : Type} (f : α → Rat) : ∀ {l : List α}, l ≠ [] → ∃ x ∈ l, ∀ y ∈ l, f y ≤ f x
  | [x], _ => ⟨x, List.mem_cons_self .., by simp⟩
  | x :: y :: l, _ => by
    obtain ⟨z, hz, h⟩ := greatest f (l := y :: l) (by simp)
    by_cases le : f x ≤ f z
    · exact ⟨z, List.mem_cons_of_mem _ hz, List.forall_mem_cons.2 ⟨le, h⟩⟩
    · exact ⟨x, List.mem_cons_self .., List.forall_mem_cons.2 ⟨Rat.le_refl, fun w hw => by
        have := h w hw; grind⟩⟩

/-- The maximum principle: where every free node lies below the mean of its neighbours, the greatest
value is at a held node; so when those are at most 0, every value is. -/
theorem maximum_principle {c : Nat} {free : Nat → Nat → Bool} (box : Inside c free)
    {u : Nat → Nat → Rat} (below : ∀ i j, free i j = true → lap u i j < 0)
    (edge : ∀ i j, i ≤ c → j ≤ c → free i j = false → u i j ≤ 0) :
    ∀ i j, i ≤ c → j ≤ c → u i j ≤ 0 := by
  let nodes := (List.range (c + 1)).flatMap fun i => (List.range (c + 1)).map fun j => (i, j)
  have mem : ∀ i j, i ≤ c → j ≤ c → (i, j) ∈ nodes := fun i j hi hj =>
    List.mem_flatMap.2 ⟨i, List.mem_range.2 (by omega), List.mem_map.2 ⟨j, List.mem_range.2 (by omega), rfl⟩⟩
  obtain ⟨⟨a, b⟩, hab, top⟩ := greatest (fun p : Nat × Nat => u p.1 p.2)
    (List.ne_nil_of_mem (mem 0 0 (by omega) (by omega)))
  have bound : a ≤ c ∧ b ≤ c := by
    obtain ⟨i, hi, h⟩ := List.mem_flatMap.1 hab
    obtain ⟨j, hj, e⟩ := List.mem_map.1 h
    have := List.mem_range.1 hi; have := List.mem_range.1 hj
    simp only [Prod.mk.injEq] at e; omega
  have at' : ∀ i j, i ≤ c → j ≤ c → u i j ≤ u a b := fun i j hi hj => top (i, j) (mem i j hi hj)
  intro i j hi hj
  refine Rat.le_trans (at' i j hi hj) ?_
  cases f : free a b with
  | false => exact edge a b bound.1 bound.2 f
  | true =>
    have ⟨a1, a2, b1, b2⟩ := box a b f
    have := below a b f
    have n1 := at' (a - 1) b (by omega) (by omega)
    have n2 := at' (a + 1) b (by omega) (by omega)
    have n3 := at' a (b - 1) (by omega) (by omega)
    have n4 := at' a (b + 1) (by omega) (by omega)
    unfold lap at this
    grind

/-- A parabola across the box: 0 at its left and right edge, and `lap` is 1 at every node inside. -/
def arch (c i : Nat) : Rat := (i : Rat) * ((c : Rat) - i) / 2

theorem arch_lap (c : Nat) {i : Nat} (hi : 1 ≤ i) (j : Nat) : lap (fun i _ => arch c i) i j = 1 := by
  obtain ⟨k, rfl⟩ : ∃ k, i = k + 1 := ⟨i - 1, by omega⟩
  simp only [lap, arch, Nat.add_sub_cancel, Rat.natCast_add, Rat.natCast_ofNat]
  grind

theorem arch_nonneg {c i : Nat} (h : i ≤ c) : 0 ≤ arch c i := by
  have a : (0 : Rat) ≤ i := Rat.natCast_nonneg
  have b : (i : Rat) ≤ c := Rat.natCast_le_natCast.2 h
  have := Rat.mul_nonneg a (show 0 ≤ (c : Rat) - i by grind)
  unfold arch; grind

theorem arch_le (c i : Nat) : arch c i ≤ (c : Rat) * c / 8 := by
  have : 0 ≤ ((c : Rat) - 2 * i) * ((c : Rat) - 2 * i) := by
    rcases Rat.le_total (a := 0) (b := (c : Rat) - 2 * i) with h | h
    · exact Rat.mul_nonneg h h
    · have := Rat.mul_nonneg (show 0 ≤ -((c : Rat) - 2 * i) by grind) (show 0 ≤ -((c : Rat) - 2 * i) by grind)
      grind
  unfold arch; grind

/-- One side of the error bound: a residual of at most `r` lifts no node by more than `r` arches. -/
theorem above_le {c : Nat} {free : Nat → Nat → Bool} (box : Inside c free) {d : Nat → Nat → Rat}
    {r : Rat} (hr : 0 ≤ r) (small : ∀ i j, free i j = true → lap d i j ≤ r)
    (edge : ∀ i j, i ≤ c → j ≤ c → free i j = false → d i j ≤ 0) {i j : Nat} (hi : i ≤ c) (hj : j ≤ c) :
    d i j ≤ r * arch c i := by
  refine Rat.not_lt.1 fun gt => ?_
  -- a slightly larger multiple of the arch makes the inequality strict
  have pos : 0 ≤ arch c i := arch_nonneg hi
  let t : Rat := (d i j - r * arch c i) / (2 * (arch c i + 1))
  have ht : 0 < t := by
    show 0 < (d i j - r * arch c i) / (2 * (arch c i + 1))
    rw [Rat.div_def]
    exact Rat.mul_pos (by grind) (Rat.inv_pos.2 (by grind))
  have hm : t * (2 * (arch c i + 1)) = d i j - r * arch c i :=
    Rat.div_mul_cancel (by grind)
  have low := maximum_principle box (u := fun i j => d i j - (r + t) * arch c i) (by
    intro a b f
    have h1 := small a b f
    have h2 := arch_lap c (box a b f).1 b
    have h3 : lap (fun i j => d i j - (r + t) * arch c i) a b =
        lap d a b - (r + t) * lap (fun i _ => arch c i) a b := by unfold lap; grind
    rw [h3, h2]
    grind) (by
    intro a b ha hb f
    have h1 := edge a b ha hb f
    have h2 := Rat.mul_nonneg (show 0 ≤ r + t by grind) (arch_nonneg (c := c) ha)
    grind) i j hi hj
  have := Rat.mul_nonneg (Rat.le_of_lt ht) pos
  grind

def absolute (x : Rat) : Rat := if x < 0 then -x else x

theorem absolute_le {x b : Rat} : absolute x ≤ b ↔ -b ≤ x ∧ x ≤ b := by
  unfold absolute; split <;> constructor <;> intro h <;> grind

/-- The error bound: a potential that meets the held nodes and misses the equation by at most `r` at
every free node is within `r c² / 8` of the solution everywhere. -/
theorem error_le {c : Nat} {free : Nat → Nat → Bool} (box : Inside c free)
    {source held u w : Nat → Nat → Rat} (hu : Solves c free source held u) {r : Rat} (hr : 0 ≤ r)
    (small : ∀ i j, free i j = true → absolute (lap w i j - source i j) ≤ r)
    (edge : ∀ i j, i ≤ c → j ≤ c → free i j = false → w i j = held i j) {i j : Nat} (hi : i ≤ c)
    (hj : j ≤ c) : absolute (w i j - u i j) ≤ r * ((c : Rat) * c / 8) := by
  have up := above_le box (d := fun i j => w i j - u i j) hr (by
    intro a b f
    have h1 := absolute_le.1 (small a b f); have h2 := hu.1 a b f
    unfold lap at h1 h2 ⊢; grind) (by
    intro a b ha hb f
    have h1 := edge a b ha hb f; have h2 := hu.2 a b ha hb f; grind) hi hj
  have down := above_le box (d := fun i j => u i j - w i j) hr (by
    intro a b f
    have h1 := absolute_le.1 (small a b f); have h2 := hu.1 a b f
    unfold lap at h1 h2 ⊢; grind) (by
    intro a b ha hb f
    have h1 := edge a b ha hb f; have h2 := hu.2 a b ha hb f; grind) hi hj
  have := Rat.mul_le_mul_of_nonneg_left (arch_le c i) hr
  rw [absolute_le]; grind

/-- The potential is the only one: two solutions agree at every node of the box. -/
theorem solution_unique {c : Nat} {free : Nat → Nat → Bool} (box : Inside c free)
    {source held u w : Nat → Nat → Rat} (hu : Solves c free source held u)
    (hw : Solves c free source held w) {i j : Nat} (hi : i ≤ c) (hj : j ≤ c) : w i j = u i j := by
  have := error_le box hu (r := 0) (by grind) (fun a b f => by
    rw [hw.1 a b f]; unfold absolute; grind) hw.2 hi hj
  have := absolute_le.1 this
  grind

/-! ## The reference cases -/

/-- An electrode as cases.json writes it: its corners `i0, j0, i1, j1` and its potential. -/
abbrev Electrode := Nat × Nat × Nat × Nat × Rat

def covers (e : Electrode) (i j : Nat) : Bool :=
  Nat.ble e.1 i && Nat.ble i e.2.2.1 && Nat.ble e.2.1 j && Nat.ble j e.2.2.2.1

def inner (c : Nat) (i j : Nat) : Bool :=
  Nat.ble 1 i && Nat.blt i c && Nat.ble 1 j && Nat.blt j c

def freeOf (c : Nat) (es : List Electrode) (i j : Nat) : Bool :=
  inner c i j && !es.any fun e => covers e i j

/-- The last electrode that covers a node holds it; the box's edge is held at 0. -/
def heldOf (c : Nat) (es : List Electrode) (i j : Nat) : Rat :=
  if inner c i j then es.foldl (fun v e => if covers e i j then e.2.2.2.2 else v) 0 else 0

/-- The charges at a node, added up. -/
def sourceOf (qs : List (Nat × Nat × Rat)) (i j : Nat) : Rat :=
  qs.foldl (fun v q => if Nat.beq q.1 i && Nat.beq q.2.1 j then v + q.2.2 else v) 0

/-- What an answer states: any solution is within the tolerance of the stated values. -/
def Answers (c : Nat) (qs : List (Nat × Nat × Rat)) (es : List Electrode)
    (points : List (Nat × Nat × Rat)) (tolerance : Rat) : Prop :=
  ∀ u, Solves c (freeOf c es) (sourceOf qs) (heldOf c es) u →
    ∀ p ∈ points, absolute (u p.1 p.2.1 - p.2.2) ≤ tolerance

theorem inside_freeOf (c : Nat) (es : List Electrode) : Inside c (freeOf c es) := by
  intro i j h
  simp only [freeOf, inner, Bool.and_eq_true, Nat.ble_eq, Nat.blt_eq] at h
  omega

/-- One relaxation of a row of whole numbers, `up` the row before it and `down` the row after:
each free node moves by `5/3` of the way to its equation. -/
def relaxRow (free : Nat → Bool) (source : Nat → Int) : Nat → Int → List Int → List Int → List Int → List Int
  | j, left, a :: up, b :: b' :: row, d :: down =>
    let v := if free j then b + 5 * (source j + a + d + left + b' - 4 * b) / 12 else b
    v :: relaxRow free source (j + 1) v up (b' :: row) down
  | _, _, _, row, _ => row

def relaxRows (free : Nat → Nat → Bool) (source : Nat → Nat → Int) : Nat → List Int → List (List Int) → List (List Int)
  | i, up, row :: down :: rows =>
    let v := relaxRow (free i) (source i) 0 0 up row down
    v :: relaxRows free source (i + 1) v (down :: rows)
  | _, _, rows => rows

/-- A candidate potential, in units of `1 / unit`; whatever it is, `accepts` judges it. -/
def candidate (c : Nat) (qs : List (Nat × Nat × Rat)) (es : List Electrode) (unit sweeps : Nat) : List (List Int) :=
  let zero := (List.range (c + 1)).map fun _ => (0 : Int)
  let start := (List.range (c + 1)).map fun i => (List.range (c + 1)).map fun j => (heldOf c es i j * unit).num
  let source := (List.range (c + 1)).map fun i => (List.range (c + 1)).map fun j => (sourceOf qs i j * unit).num
  (List.range sweeps).foldl (fun g _ => relaxRows (freeOf c es)
    (fun i j => (source.getD i []).getD j 0) 0 zero g) start

def accepts (c : Nat) (qs : List (Nat × Nat × Rat)) (es : List Electrode)
    (points : List (Nat × Nat × Rat)) (tolerance : Rat) (unit sweeps : Nat) : Bool :=
  -- the residual whose error bound takes half of the tolerance
  let r := tolerance * 4 / ((c : Rat) * c)
  let g := candidate c qs es unit sweeps
  let w := fun i j => (((g.getD i []).getD j 0 : Int) : Rat) / unit
  decide (0 ≤ r) &&
    ((List.range (c + 1)).all fun i => (List.range (c + 1)).all fun j =>
      if freeOf c es i j then decide (absolute (lap w i j - sourceOf qs i j) ≤ r)
      else decide (w i j = heldOf c es i j)) &&
    points.all fun p => Nat.ble p.1 c && Nat.ble p.2.1 c &&
      decide (absolute (w p.1 p.2.1 - p.2.2) + r * ((c : Rat) * c / 8) ≤ tolerance)

theorem accepts_sound {c : Nat} {qs : List (Nat × Nat × Rat)} {es : List Electrode}
    {points : List (Nat × Nat × Rat)} {tolerance : Rat} (unit sweeps : Nat)
    (h : accepts c qs es points tolerance unit sweeps = true) : Answers c qs es points tolerance := by
  intro u hu p hp
  unfold accepts at h
  generalize candidate c qs es unit sweeps = g at h
  dsimp only at h
  generalize tolerance * 4 / ((c : Rat) * c) = r at h
  simp only [Bool.and_eq_true, List.all_eq_true, List.mem_range, decide_eq_true_eq, Nat.ble_eq] at h
  obtain ⟨⟨hr, nodes⟩, pts⟩ := h
  have ⟨⟨hi, hj⟩, near⟩ := pts p hp
  have e := error_le (inside_freeOf c es) hu (w := fun i j => (((g.getD i []).getD j 0 : Int) : Rat) / unit) hr
    (by
      intro a b f
      have ⟨_, a2, _, b2⟩ := inside_freeOf c es a b f
      have := nodes a (by omega) b (by omega)
      simpa [f] using this)
    (by
      intro a b ha hb f
      have := nodes a (by omega) b (by omega)
      simpa [f] using this) hi hj

  generalize (((g.getD p.1 []).getD p.2.1 0 : Int) : Rat) / unit = v at near e
  have k := absolute_le.1 e
  have m := absolute_le.1 (Rat.le_refl (a := absolute (v - p.2.2)))
  rw [absolute_le]
  grind

end Algoglyph.PoissonGrid
