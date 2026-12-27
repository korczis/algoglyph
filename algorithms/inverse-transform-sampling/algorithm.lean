/-!
# Inverse transform sampling, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A distribution is a row of bars,
each with a width and a height; the mass up to a place is the area to its left. The number is taken as an area,
from 0 to just under the area of all bars, and the inverse finds the place with that much to its left.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `lands`: for every row of bars and every number below the whole area, the mass up to the place drawn is that
  number, exactly.
- `mass_mono`: the mass up to a place does not fall from left to right.
- `at_most` and `beyond`: so a place drawn at or before `x` comes from a number of at most the mass up to `x`,
  and one drawn after `x` from a number of at least that. The numbers that draw at or before `x` are therefore
  those up to the mass at `x`, but for that one number itself: evenly spread numbers give the distribution.
- `bars_area` and `bars_fair`: the bars drawn between rising edges with weights not below zero hold exactly the
  weights, and the theorems above apply to them.
- The reference cases (`cases.lean`): every place, exactly.

Not proved:
- Anything about the source of the numbers, about rounding or the search among the bars, or that
  `algorithm.rhai` computes this model.
-/

namespace Algoglyph.InverseTransformSampling

/-- A bar: its width and its height. -/
structure Bar where
  wide : Rat
  high : Rat

def Bar.fair (b : Bar) : Prop := 0 < b.wide ∧ 0 ≤ b.high

/-- The area of all bars. -/
def area : List Bar → Rat
  | [] => 0
  | b :: bs => b.wide * b.high + area bs

/-- The mass up to `x`, counted from the left edge. -/
def mass : List Bar → Rat → Rat
  | [], _ => 0
  | b :: bs, x => if x < b.wide then b.high * x else b.wide * b.high + mass bs (x - b.wide)

/-- The place with the mass `u` to its left. -/
def place : List Bar → Rat → Rat
  | [], _ => 0
  | b :: bs, u => if u < b.wide * b.high then u / b.high else b.wide + place bs (u - b.wide * b.high)

theorem place_nonneg (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (u : Rat) (h : 0 ≤ u) : 0 ≤ place bs u := by
  induction bs generalizing u with
  | nil => simp [place]
  | cons b bs ih =>
    have ⟨w, t⟩ := fair b (by simp)
    unfold place
    split
    · rcases Rat.le_iff_lt_or_eq.mp t with p | p
      · exact Rat.not_lt.mp fun c => by have := (Rat.div_lt_iff p).mp c; grind
      · rw [← p, Rat.div_def, Rat.inv_zero]; grind
    · have := ih (fun c m => fair c (List.mem_cons_of_mem _ m)) (u - b.wide * b.high) (by grind)
      grind

theorem lands (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (u : Rat) (low : 0 ≤ u) (top : u < area bs) :
    mass bs (place bs u) = u := by
  induction bs generalizing u with
  | nil => simp only [area] at top; grind
  | cons b bs ih =>
    have ⟨w, t⟩ := fair b (by simp)
    have rest : ∀ c ∈ bs, c.fair := fun c m => fair c (List.mem_cons_of_mem _ m)
    unfold place
    split
    · rename_i inside
      have up : 0 < b.high := by
        rcases Rat.le_iff_lt_or_eq.mp t with p | p
        · exact p
        · rw [← p] at inside; grind
      have short : u / b.high < b.wide := (Rat.div_lt_iff up).mpr inside
      have back : b.high * (u / b.high) = u := by
        rw [Rat.mul_comm]; exact Rat.div_mul_cancel (by grind)
      simp only [mass, short, ite_true, back]
    · have far := place_nonneg bs rest (u - b.wide * b.high) (by grind)
      have past : ¬ (b.wide + place bs (u - b.wide * b.high) < b.wide) := by grind
      have same : b.wide + place bs (u - b.wide * b.high) - b.wide = place bs (u - b.wide * b.high) := by grind
      have := ih rest (u - b.wide * b.high) (by grind) (by simp only [area] at top; grind)
      simp only [mass, past, ite_false, same, this]; grind

theorem mass_nonneg (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (x : Rat) (h : 0 ≤ x) : 0 ≤ mass bs x := by
  induction bs generalizing x with
  | nil => simp [mass]
  | cons b bs ih =>
    have ⟨w, t⟩ := fair b (by simp)
    unfold mass
    split
    · exact Rat.mul_nonneg t h
    · have := ih (fun c m => fair c (List.mem_cons_of_mem _ m)) (x - b.wide) (by grind)
      have := Rat.mul_nonneg (Rat.le_of_lt w) t
      grind

theorem mass_mono (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (x y : Rat) (low : 0 ≤ x) (h : x ≤ y) :
    mass bs x ≤ mass bs y := by
  induction bs generalizing x y with
  | nil => simp [mass]
  | cons b bs ih =>
    have ⟨w, t⟩ := fair b (by simp)
    have rest : ∀ c ∈ bs, c.fair := fun c m => fair c (List.mem_cons_of_mem _ m)
    by_cases p : x < b.wide <;> by_cases q : y < b.wide
    · simp only [mass, p, q, ite_true]; exact Rat.mul_le_mul_of_nonneg_left h t
    · have one := Rat.mul_le_mul_of_nonneg_left (Rat.le_of_lt p) t
      have two := mass_nonneg bs rest (y - b.wide) (by grind)
      simp only [mass, p, q, ite_true, ite_false]; grind
    · grind
    · have := ih rest (x - b.wide) (y - b.wide) (by grind) (by grind)
      simp only [mass, p, q, ite_false]; grind

theorem at_most (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (u x : Rat) (low : 0 ≤ u) (top : u < area bs)
    (h : place bs u ≤ x) : u ≤ mass bs x := by
  have m := mass_mono bs fair _ x (place_nonneg bs fair u low) h
  rwa [lands bs fair u low top] at m

theorem beyond (bs : List Bar) (fair : ∀ b ∈ bs, b.fair) (u x : Rat) (low : 0 ≤ u) (top : u < area bs)
    (from0 : 0 ≤ x) (h : x < place bs u) : mass bs x ≤ u := by
  have m := mass_mono bs fair x _ from0 (Rat.le_of_lt h)
  rwa [lands bs fair u low top] at m

/-! ## The reference cases -/

/-- The bars between whole edges with whole weights: a weight is an area. -/
def bars : List Int → List Int → List Bar
  | a :: b :: es, w :: ws => ⟨(b - a : Int), (w : Rat) / ((b - a : Int) : Rat)⟩ :: bars (b :: es) ws
  | _, _ => []

/-- Edges that rise. -/
def Rising : List Int → Prop
  | a :: b :: es => a < b ∧ Rising (b :: es)
  | _ => True

instance : (es : List Int) → Decidable (Rising es)
  | [] => .isTrue trivial
  | [_] => .isTrue trivial
  | _ :: b :: es => @instDecidableAnd _ _ _ (instDecidableRising (b :: es))

theorem bars_fair (es ws : List Int) (up : Rising es) (pos : ∀ w ∈ ws, 0 ≤ w) : ∀ b ∈ bars es ws, b.fair := by
  induction ws generalizing es with
  | nil => cases es with
    | nil => simp [bars]
    | cons a es => cases es <;> simp [bars]
  | cons w ws ih => cases es with
    | nil => simp [bars]
    | cons a es => cases es with
      | nil => simp [bars]
      | cons b es =>
        intro c m
        rcases List.mem_cons.1 m with rfl | m
        · have wide : (0 : Rat) < ((b - a : Int) : Rat) := by exact_mod_cast (by have := up.1; omega : (0 : Int) < b - a)
          have weight : (0 : Rat) ≤ (w : Rat) := by exact_mod_cast pos w List.mem_cons_self
          exact ⟨wide, by rw [Rat.div_def]; exact Rat.mul_nonneg weight (Rat.le_of_lt (Rat.inv_pos.2 wide))⟩
        · exact ih (b :: es) up.2 (fun w h => pos w (List.mem_cons_of_mem _ h)) c m

theorem bars_area (es ws : List Int) (up : Rising es) (n : es.length = ws.length + 1) :
    area (bars es ws) = (ws.map fun (w : Int) => (w : Rat)).sum := by
  induction ws generalizing es with
  | nil => cases es with
    | nil => simp at n
    | cons a es => cases es with
      | nil => rfl
      | cons => simp at n
  | cons w ws ih => cases es with
    | nil => simp at n
    | cons a es => cases es with
      | nil => simp at n
      | cons b es =>
        have wide : ((b - a : Int) : Rat) ≠ 0 := by
          have : (0 : Rat) < ((b - a : Int) : Rat) := by exact_mod_cast (by have := up.1; omega : (0 : Int) < b - a)
          grind
        rw [bars, area, ih (b :: es) up.2 (by simpa using n), List.map_cons, List.sum_cons, Rat.mul_comm, Rat.div_mul_cancel wide]

/-- What a case states: whole edges that rise, weights not below zero and not all zero, the numbers as `picks` over
`grid`, from 0 to just under 1, and every value as a fraction. -/
def Answers (edges weights : List Int) (grid : Int) (picks nums dens : List Int) : Prop :=
  (Rising edges ∧ edges.length = weights.length + 1 ∧ (∀ w ∈ weights, 0 ≤ w) ∧ ∃ w ∈ weights, 0 < w) ∧
  (0 < grid ∧ (∀ k ∈ picks, 0 ≤ k ∧ k < grid) ∧ nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d) ∧
  picks.map (fun (k : Int) => ((edges.getD 0 0 : Int) : Rat)
    + place (bars edges weights) ((k : Rat) / (grid : Rat) * area (bars edges weights)))
  = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers [0, 1, 3] [1, 1] 4 [0, 1, 2, 3] [0, 1, 1, 2] [1, 2, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.InverseTransformSampling
