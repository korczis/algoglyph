/-!
# The alias method, in Lean 4

What `algorithm.rhai` rests on, over whole numbers, in Lean 4 core (no Mathlib). Each of `n` weights is
taken `n` times, so that every column of the table holds the total `T` of the weights. A step fills one
column: with all that a poor entry has left, topped up from a rich one.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `step_keeps`: a step moves weight and makes none: for every entry, what the table holds of it and what it
  has left add up to the same before and after.
- `rich_pays`: a rich entry, with `T` or more left, can always pay for the column, and has nothing below zero
  left.
- `some_rich`: as long as the entries left hold `T` each on average, one of them has `T` or more, so the
  method never gets stuck.
- `average_kept`: after a step the entries left still hold `T` each on average.
- The reference cases (`cases.lean`): that every table gives every entry exactly `n` times its weight.

Not proved:
- Anything about rounding or about the source of the random numbers, or that `algorithm.rhai` computes this
  model.
-/

namespace Algoglyph.AliasMethod

/-- A column: the entry it belongs to, how much of `T` that entry has in it, and who has the rest. -/
structure Column where
  own : Nat
  keep : Int
  other : Nat

/-- What one column holds of the entry `j`. -/
def Column.holds (T : Int) (c : Column) (j : Nat) : Int :=
  (if c.own = j then c.keep else 0) + (if c.other = j then T - c.keep else 0)

/-- What a table holds of the entry `j`. -/
def mass (T : Int) : List Column → Nat → Int
  | [], _ => 0
  | c :: cs, j => c.holds T j + mass T cs j

/-- What every entry has left after the poor one `s` gave all and the rich one `l` topped it up. -/
def pay (T : Int) (left : Nat → Int) (s l : Nat) : Nat → Int :=
  fun j => if j = s then 0 else if j = l then left l - (T - left s) else left j

theorem step_keeps (T : Int) (cs : List Column) (left : Nat → Int) (s l j : Nat) (h : s ≠ l) :
    mass T (⟨s, left s, l⟩ :: cs) j + pay T left s l j = mass T cs j + left j := by
  show Column.holds T _ j + mass T cs j + _ = _
  generalize mass T cs j = m
  unfold Column.holds pay
  by_cases a : j = s
  · subst a; simp [Ne.symm h]; omega
  · by_cases b : j = l
    · subst b; simp [h, a]; omega
    · simp [a, b, Ne.symm a, Ne.symm b]

theorem rich_pays (T : Int) (left : Nat → Int) (s l j : Nat) (poor : 0 ≤ left s) (rich : T ≤ left l)
    (all : 0 ≤ left j) : 0 ≤ pay T left s l j := by
  unfold pay; split
  · omega
  · split <;> omega

def total : List Int → Int
  | [] => 0
  | x :: xs => x + total xs

theorem some_rich (T : Int) (xs : List Int) (some : xs ≠ []) (h : T * xs.length ≤ total xs) : ∃ x ∈ xs, T ≤ x := by
  induction xs with
  | nil => exact absurd rfl some
  | cons x xs ih =>
    by_cases c : T ≤ x
    · exact ⟨x, by simp, c⟩
    · cases xs with
      | nil => simp [total] at h; omega
      | cons y ys =>
        have e : T * ((x :: y :: ys).length : Int) = T * ((y :: ys).length : Int) + T := by
          simp only [List.length_cons]; push_cast; grind
        have t : total (x :: y :: ys) = x + total (y :: ys) := rfl
        obtain ⟨z, m, r⟩ := ih (by simp) (by rw [e, t] at h; omega)
        exact ⟨z, List.mem_cons_of_mem _ m, r⟩

theorem average_kept (T s l : Int) (xs : List Int) (h : total (s :: l :: xs) = T * (xs.length + 2)) :
    total ((l - (T - s)) :: xs) = T * (xs.length + 1) := by
  simp only [total] at *; grind

/-! ## The reference cases -/

/-- What a case states: whole weights, and for every column how much of the total its own entry keeps and who has
the rest. Each entry must come out with `n` times its weight. -/
def Answers (weights keeps others : List Int) : Prop :=
  let T := total weights
  let table := (List.range weights.length).map fun (i : Nat) => Column.mk i (keeps.getD i 0) (others.getD i 0).toNat
  keeps.length = weights.length ∧ others.length = weights.length ∧
    (∀ i, i < weights.length → 0 ≤ keeps.getD i 0 ∧ keeps.getD i 0 ≤ T) ∧
    ∀ j, j < weights.length → mass T table j = weights.length * weights.getD j 0

example : Answers [1, 3] [2, 4] [1, 1] := by unfold Answers; decide +kernel

end Algoglyph.AliasMethod
