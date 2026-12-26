/-!
# The Metropolis–Hastings algorithm, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). The states stand in a ring; a step to
the right is proposed with the chance `r`, one to the left with `1 - r`, and it is taken with the chance `accept`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `balance`: of two flows `a` and `b`, each let through by `accept`, exactly as much goes one way as the other.
- `through`: what goes through is the smaller of the two flows.
- `stationary`: so when the walkers stand on the states as the weights say, one step for all of them leaves as many
  on every state as before, for every ring, all weights not below 0 and every `r` from 0 to 1.
- The reference cases (`cases.lean`): every state of the walk and every chance, exactly.

Not proved:
- That a walk from any start comes to the weights, or how long it takes. With a state of weight 0 in its way it may
  never. Nor anything about the source of the numbers or about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.MetropolisHastings

/-- The chance to take a proposal whose flow is `there`, when the flow of the way back is `back`. -/
def accept (there back : Rat) : Rat := if back < there then back / there else 1

theorem through (a b : Rat) (hb : 0 ≤ b) : a * accept a b = if b < a then b else a := by
  unfold accept
  by_cases h : b < a
  · have : a ≠ 0 := by grind
    simp only [h, ite_true]
    rw [Rat.div_def, Rat.mul_comm b, ← Rat.mul_assoc, Rat.mul_inv_cancel a this, Rat.one_mul]
  · simp only [h, ite_false, Rat.mul_one]

theorem balance (a b : Rat) (ha : 0 ≤ a) (hb : 0 ≤ b) : a * accept a b = b * accept b a := by
  rw [through a b hb, through b a ha]
  grind

/-- The walkers on `x` after one step of all: those who came from the left, from the right, and who stayed. -/
def after {S : Type} (next prev : S → S) (w : S → Rat) (r : Rat) (x : S) : Rat :=
  w (prev x) * r * accept (w (prev x) * r) (w x * (1 - r))
  + w (next x) * (1 - r) * accept (w (next x) * (1 - r)) (w x * r)
  + (w x - w x * r * accept (w x * r) (w (next x) * (1 - r))
         - w x * (1 - r) * accept (w x * (1 - r)) (w (prev x) * r))

theorem stationary {S : Type} (next prev : S → S) (w : S → Rat) (r : Rat) (x : S)
    (hw : ∀ s, 0 ≤ w s) (h0 : 0 ≤ r) (h1 : r ≤ 1) : after next prev w r x = w x := by
  have h2 : 0 ≤ 1 - r := by grind
  have right := balance (w x * r) (w (next x) * (1 - r)) (Rat.mul_nonneg (hw _) h0) (Rat.mul_nonneg (hw _) h2)
  have left := balance (w x * (1 - r)) (w (prev x) * r) (Rat.mul_nonneg (hw _) h2) (Rat.mul_nonneg (hw _) h0)
  unfold after
  grind

/-! ## The reference cases -/

/-- The walk, two numbers a step: every state after its step, and the chance the proposal had. -/
def walk (w : List Rat) (r : Rat) (x : Nat) : List Rat → List (Nat × Rat)
  | u :: v :: us =>
    let right := decide (u < r)
    let to := if right then (x + 1) % w.length else (x + w.length - 1) % w.length
    let a := accept (w.getD x 0 * if right then r else 1 - r) (w.getD to 0 * if right then 1 - r else r)
    let here := if v < a then to else x
    (here, a) :: walk w r here us
  | _ => []

/-- What a case states: whole weights, `right_of` as a fraction, the start, the numbers as `picks` over `grid`, and for
every step the state after it and the chance of its proposal as a fraction. -/
def Answers (weights right : List Int) (start : Nat) (grid : Int) (picks : List Int) (states : List Nat)
    (nums dens : List Int) : Prop :=
  walk (weights.map fun (v : Int) => (v : Rat)) (((right.getD 0 0 : Int) : Rat) / ((right.getD 1 1 : Int) : Rat)) start
    (picks.map fun (k : Int) => (k : Rat) / (grid : Rat))
  = List.zipWith (fun s c => (s, c)) states (List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens)

example : Answers [1, 2, 4] [1, 2] 0 4 [1, 3, 3, 2, 3, 1] [1, 1, 0] [1, 1, 1] [1, 2, 2] := by
  unfold Answers; decide +kernel

end Algoglyph.MetropolisHastings
