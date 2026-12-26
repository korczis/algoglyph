/-!
# Emphasis and de-emphasis, in Lean 4

What `algorithm.rhai` computes, over any commutative ring, in Lean 4 core (no Mathlib). The time constant
is `p / q` samples. The station sends `x` with `q * x n = (p + q) * y n - p * y (n-1)`; the receiver solves
the same equation for `y`. `g` stands for `1 / (p + q)` and `h` for `1 / q`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `undone`, `redone`: each of the two undoes the other, at every sample and for every signal, exactly.
- `added_noise`: noise added on the way comes out as the receiver's filter makes it, beside the signal, which
  is untouched. This is why the pair wins: the noise is cut and the signal is not.
- `step_left`: of a constant that sets in, `(p / (p + q)) ^ (n + 1)` is still missing after `n + 1` samples.
- `cleared`: the receiver's recursion in whole numbers, over `(p + q) ^ (n + 1)`.
- The reference cases (`cases.lean`): every value, both ways.

Not proved:
- How far the difference is from the station's analogue network, how much noise is won, anything about
  rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.DeEmphasis

open Lean.Grind

variable {R : Type} [CommRing R]

/-- What the station sends. -/
def boost (p q h : R) (y : Nat → R) : Nat → R
  | 0 => h * ((p + q) * y 0)
  | n + 1 => h * ((p + q) * y (n + 1) - p * y n)

/-- What the receiver makes of it. -/
def undo (p q g : R) (x : Nat → R) : Nat → R
  | 0 => g * (q * x 0)
  | n + 1 => g * (q * x (n + 1) + p * undo p q g x n)

theorem undone (p q g h : R) (hg : g * (p + q) = 1) (hh : h * q = 1) (y : Nat → R) (n : Nat) :
    undo p q g (boost p q h y) n = y n := by
  induction n with
  | zero => simp only [undo, boost]; grind
  | succ n ih => rw [undo, ih, boost]; grind

theorem redone (p q g h : R) (hg : g * (p + q) = 1) (hh : h * q = 1) (x : Nat → R) (n : Nat) :
    boost p q h (undo p q g x) n = x n := by
  cases n with
  | zero => simp only [undo, boost]; grind
  | succ n => rw [boost, undo]; grind

theorem undo_add (p q g : R) (x z : Nat → R) (n : Nat) :
    undo p q g (fun k => x k + z k) n = undo p q g x n + undo p q g z n := by
  induction n with
  | zero => simp only [undo]; grind
  | succ n ih => rw [undo, ih, undo, undo]; grind

theorem added_noise (p q g h : R) (hg : g * (p + q) = 1) (hh : h * q = 1) (y noise : Nat → R) (n : Nat) :
    undo p q g (fun k => boost p q h y k + noise k) n = y n + undo p q g noise n := by
  rw [undo_add, undone p q g h hg hh]

theorem step_left (p q g c : R) (hg : g * (p + q) = 1) (n : Nat) :
    c - undo p q g (fun _ => c) n = (g * p) ^ (n + 1) * c := by
  induction n with
  | zero => simp only [undo]; grind
  | succ n ih =>
    have : undo p q g (fun _ => c) n = c - (g * p) ^ (n + 1) * c := by grind
    rw [undo, this, Semiring.pow_succ _ (n + 1)]; grind

/-- The receiver in whole numbers: `(p + q) ^ (n + 1)` times its output, with nothing divided. -/
def whole (p q : R) (x : Nat → R) : Nat → R
  | 0 => q * x 0
  | n + 1 => q * x (n + 1) * (p + q) ^ (n + 1) + p * whole p q x n

theorem cleared (p q g : R) (hg : g * (p + q) = 1) (x : Nat → R) (n : Nat) :
    whole p q x n = (p + q) ^ (n + 1) * undo p q g x n := by
  induction n with
  | zero => simp only [whole, undo]; grind
  | succ n ih => rw [whole, ih, undo, Semiring.pow_succ _ (n + 1)]; grind

/-! ## The reference cases -/

/-- A list as a signal: nothing after it. -/
def signal (x : List Int) (n : Nat) : Int := x.getD n 0

/-- What a case states: the receiver's outputs, the `n`-th over `(p + q) ^ (n + 1)`, or where `up` is 1
the station's, each over `q`. -/
def Answers (up p q : Int) (x y : List Int) : Prop :=
  ∀ n, n < y.length → (if up = 1 then boost p q 1 (signal x) n else whole p q (signal x) n) = y.getD n 0

example : Answers 0 1 1 [1, 1, 1] [1, 3, 7] := by unfold Answers; decide +kernel

end Algoglyph.DeEmphasis
