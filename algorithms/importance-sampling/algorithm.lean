/-!
# Importance sampling, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A finite list of entries, each with
its chance `p` in the distribution asked about, its chance `q` in the one drawn from, and its value `h`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `unbiased`: if every entry that `p` can give can be drawn, the average of weight times value over the draws of
  `q` is the average of the value over `p`, whatever `q` is.
- `weights_average`: the weights themselves average to the sum of the `p`, which is one.
- `no_spread`: if `q` is in proportion to `p` times `h`, every single draw gives the same number, so one draw
  is enough. (That number is the answer sought, by `unbiased`.)
- `effective_at_most`: the square of the sum of `n` weights is at most `n` times the sum of their squares, so
  the effective number of draws is never more than the draws made.
- The reference cases (`cases.lean`): the entries drawn, the estimate, the normalised one and the effective
  number, exactly.

Not proved:
- How far an estimate is from the truth after so many draws, that the normalised one comes near it, anything
  about rounding or the source of the random numbers, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ImportanceSampling

structure Entry where
  p : Rat
  q : Rat
  h : Rat

def sum (f : Entry → Rat) : List Entry → Rat
  | [] => 0
  | e :: es => f e + sum f es

theorem one_entry (p q h : Rat) (drawn : q = 0 → p = 0) : q * (p / q * h) = p * h := by
  by_cases z : q = 0
  · rw [z, drawn z]; grind
  · grind

theorem unbiased (es : List Entry) (drawn : ∀ e ∈ es, e.q = 0 → e.p = 0) :
    sum (fun e => e.q * (e.p / e.q * e.h)) es = sum (fun e => e.p * e.h) es := by
  induction es with
  | nil => rfl
  | cons e es ih =>
    simp only [sum]
    rw [one_entry e.p e.q e.h (drawn e (by simp)), ih fun x m => drawn x (by simp [m])]

theorem weights_average (es : List Entry) (drawn : ∀ e ∈ es, e.q = 0 → e.p = 0) :
    sum (fun e => e.q * (e.p / e.q)) es = sum (fun e => e.p) es := by
  induction es with
  | nil => rfl
  | cons e es ih =>
    have one := one_entry e.p e.q 1 (drawn e (by simp))
    simp only [Rat.mul_one] at one
    simp only [sum]
    rw [one, ih fun x m => drawn x (by simp [m])]

theorem no_spread (p q h c : Rat) (can : q ≠ 0) (shape : p * h = c * q) : p / q * h = c := by grind

def total : List Rat → Rat
  | [] => 0
  | w :: ws => w + total ws

def squares : List Rat → Rat
  | [] => 0
  | w :: ws => w * w + squares ws

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have n : 0 ≤ -a := by grind
    have := Rat.mul_nonneg n n
    grind

/-- The squared distances of all weights from any one number `v`, summed, are not below zero. -/
theorem distances (v : Rat) (ws : List Rat) : 0 ≤ squares ws - 2 * v * total ws + ws.length * (v * v) := by
  induction ws with
  | nil => simp only [squares, total, List.length_nil]; grind
  | cons w ws ih =>
    have := square_nonneg (w - v)
    simp only [squares, total, List.length_cons]
    grind

theorem effective_at_most (ws : List Rat) : total ws * total ws ≤ ws.length * squares ws := by
  induction ws with
  | nil => simp only [total, squares, List.length_nil]; grind
  | cons w ws ih =>
    have := distances w ws
    simp only [squares, total, List.length_cons]
    grind

/-! ## The reference cases -/

/-- The entry that the number `u` of the whole falls on, walking along the weights. -/
def pick (u : Rat) : List Rat → Nat
  | [] => 0
  | w :: ws => if u < w then 0 else 1 + pick (u - w) ws

/-- What a case states: whole values and weights, the numbers drawn by in thousandths, the entries they give,
and the estimate, the normalised one and the effective number as fractions. -/
def Answers (values target proposal thousandths entries estimate normalised effective : List Int) : Prop :=
  let r (l : List Int) : List Rat := l.map fun (v : Int) => (v : Rat)
  let of (l : List Int) : Rat := (l.getD 0 0 : Int) / (l.getD 1 1 : Int)
  let P := total (r target)
  let Q := total (r proposal)
  let ws := entries.map fun (j : Int) => ((r target).getD j.toNat 0 / P) / ((r proposal).getD j.toNat 0 / Q)
  let hs := entries.map fun (j : Int) => (r values).getD j.toNat 0
  let both := total (List.zipWith (· * ·) ws hs)
  thousandths.map (fun (u : Int) => (pick ((u : Rat) / 1000 * Q) (r proposal) : Int)) = entries ∧
    both / entries.length = of estimate ∧ both / total ws = of normalised ∧
    total ws * total ws / squares ws = of effective

end Algoglyph.ImportanceSampling
