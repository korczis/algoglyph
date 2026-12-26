/-!
# Halving a sample rate with a half-band filter, in Lean 4

What `algorithm.rhai` computes, over any commutative ring, in Lean 4 core (no Mathlib). The filter has
`4 * n + 3` coefficients: one in the middle, and to either side the same `n + 1` at odd distances; every
coefficient at an even distance is zero. An output adds the two samples of a pair before it multiplies.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `folded`: at every place and for every signal, the middle and the `n + 1` pairs give the whole
  convolution with all `4 * n + 3` coefficients, the zeros among them.
- `two_halves`: the output for a signal and the output for the same signal with every other sample turned
  round add up to twice the middle coefficient times the middle sample. A frequency `f` turned round so
  is `1/2 - f`: this is why the band and what would fold onto it get gains that add up to one.
- `constant_out`: a constant comes out times the middle and twice the sum of the side.
- The reference cases (`cases.lean`): every output, stated of the whole convolution.

Not proved:
- How well a filter stops, which is its design; anything about rounding; or that `algorithm.rhai`
  computes this model.
-/

namespace Algoglyph.HalfbandDecimation

open Lean.Grind

variable {R : Type} [CommRing R]

/-- `f 0 + ... + f (n - 1)`. -/
def sum : Nat → (Nat → R) → R
  | 0, _ => 0
  | n + 1, f => sum n f + f n

theorem sum_congr {n : Nat} {f g : Nat → R} (h : ∀ k, k < n → f k = g k) : sum n f = sum n g := by
  induction n with
  | zero => rfl
  | succ n ih => rw [sum, sum, ih fun k hk => h k (by omega), h n (by omega)]

theorem sum_add (a b : Nat) (f : Nat → R) : sum (a + b) f = sum a f + sum b fun k => f (a + k) := by
  induction b with
  | zero => simp only [Nat.add_zero, sum]; grind
  | succ b ih => rw [← Nat.add_assoc, sum, sum, ih]; grind

theorem sum_plus (n : Nat) (f g : Nat → R) : (sum n fun k => f k + g k) = sum n f + sum n g := by
  induction n with
  | zero => simp only [sum]; grind
  | succ n ih => simp only [sum]; rw [ih]; grind

theorem sum_first (n : Nat) (f : Nat → R) : sum (n + 1) f = f 0 + sum n fun k => f (k + 1) := by
  induction n with
  | zero => simp only [sum]; grind
  | succ n ih => rw [sum, ih, sum]; grind

/-- From the other end. -/
theorem sum_back (n : Nat) (f : Nat → R) : sum n f = sum n fun k => f (n - 1 - k) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [sum_first n fun k => f (n + 1 - 1 - k), sum, ih]
    rw [sum_congr (f := fun k => f (n + 1 - 1 - (k + 1))) (g := fun k => f (n - 1 - k)) fun k _ => by
      show f (n + 1 - 1 - (k + 1)) = f (n - 1 - k)
      rw [show n + 1 - 1 - (k + 1) = n - 1 - k by omega]]
    show _ = f (n + 1 - 1 - 0) + _
    rw [show n + 1 - 1 - 0 = n by omega]
    exact Semiring.add_comm _ _

/-- A sum whose odd terms are zero is the sum of its even ones. -/
theorem sum_even (n : Nat) (f : Nat → R) (h : ∀ k, k < n → f (2 * k + 1) = 0) :
    sum (2 * n + 1) f = sum (n + 1) fun k => f (2 * k) := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [show 2 * (n + 1) + 1 = 2 * n + 1 + 1 + 1 by omega, sum, sum, ih fun k hk => h k (by omega),
      h n (by omega)]
    show _ = (sum (n + 1) fun k => f (2 * k)) + f (2 * (n + 1))
    rw [show 2 * n + 1 + 1 = 2 * (n + 1) by omega]; grind

/-- Coefficient `j` of the whole filter: `mid` in the middle, `side k` at the distance `2 * k + 1`. -/
def tap (n : Nat) (mid : R) (side : Nat → R) (j : Nat) : R :=
  if j = 2 * n + 1 then mid
  else if j % 2 = 1 then 0
  else if j < 2 * n + 1 then side (n - j / 2)
  else side (j / 2 - (n + 1))

/-- The whole filter over the signal, the newest sample at `t`. -/
def whole (n : Nat) (mid : R) (side : Nat → R) (x : Int → R) (t : Int) : R :=
  sum (4 * n + 3) fun j => tap n mid side j * x (t - j)

/-- The middle sample and the pairs about it. -/
def pairs (n : Nat) (mid : R) (side : Nat → R) (x : Int → R) (c : Int) : R :=
  mid * x c + sum (n + 1) fun k => side k * (x (c + (2 * k + 1 : Nat)) + x (c - (2 * k + 1 : Nat)))

theorem folded (n : Nat) (mid : R) (side : Nat → R) (x : Int → R) (t : Int) :
    whole n mid side x t = pairs n mid side x (t - (2 * n + 1 : Nat)) := by
  have before : (sum (2 * n + 1) fun j => tap n mid side j * x (t - j)) =
      sum (n + 1) fun k => side k * x (t - (2 * n + 1 : Nat) + (2 * k + 1 : Nat)) := by
    rw [sum_even n _ fun k hk => by
      show tap n mid side (2 * k + 1) * _ = 0
      unfold tap; rw [ite_eq_right (by omega), ite_eq_left (by omega)]; grind]
    rw [sum_back]
    apply sum_congr
    intro k hk
    show tap n mid side (2 * (n + 1 - 1 - k)) * x (t - (2 * (n + 1 - 1 - k) : Nat)) = _
    have e : tap n mid side (2 * (n + 1 - 1 - k)) = side k := by
      unfold tap
      rw [ite_eq_right (by omega), ite_eq_right (by omega), ite_eq_left (by omega),
        show n - 2 * (n + 1 - 1 - k) / 2 = k by omega]
    rw [e, show t - (2 * (n + 1 - 1 - k) : Nat) = t - (2 * n + 1 : Nat) + (2 * k + 1 : Nat) by omega]
  have after : (sum (2 * n + 1) fun j => tap n mid side (2 * n + 1 + 1 + j) * x (t - (2 * n + 1 + 1 + j : Nat))) =
      sum (n + 1) fun k => side k * x (t - (2 * n + 1 : Nat) - (2 * k + 1 : Nat)) := by
    rw [sum_even n _ fun k hk => by
      show tap n mid side (2 * n + 1 + 1 + (2 * k + 1)) * _ = 0
      unfold tap; rw [ite_eq_right (by omega), ite_eq_left (by omega)]; grind]
    apply sum_congr
    intro k hk
    show tap n mid side (2 * n + 1 + 1 + 2 * k) * x (t - (2 * n + 1 + 1 + 2 * k : Nat)) = _
    have e : tap n mid side (2 * n + 1 + 1 + 2 * k) = side k := by
      unfold tap
      rw [ite_eq_right (by omega), ite_eq_right (by omega), ite_eq_right (by omega),
        show (2 * n + 1 + 1 + 2 * k) / 2 - (n + 1) = k by omega]
    rw [e, show t - (2 * n + 1 + 1 + 2 * k : Nat) = t - (2 * n + 1 : Nat) - (2 * k + 1 : Nat) by omega]
  have middle : tap n mid side (2 * n + 1) = mid := by unfold tap; rw [ite_eq_left rfl]
  unfold whole pairs
  rw [show 4 * n + 3 = (2 * n + 1) + 1 + (2 * n + 1) by omega, sum_add, sum, before, after, middle]
  rw [sum_congr (f := fun k => side k * (x (t - (2 * n + 1 : Nat) + (2 * k + 1 : Nat)) +
      x (t - (2 * n + 1 : Nat) - (2 * k + 1 : Nat))))
    (g := fun k => side k * x (t - (2 * n + 1 : Nat) + (2 * k + 1 : Nat)) +
      side k * x (t - (2 * n + 1 : Nat) - (2 * k + 1 : Nat))) fun k _ => by grind, sum_plus]
  grind

/-- The signal with every sample at an odd place turned round. -/
def turned (x : Int → R) (i : Int) : R := if i % 2 = 0 then x i else -x i

theorem two_halves (n : Nat) (mid : R) (side : Nat → R) (x : Int → R) (c : Int) (even : c % 2 = 0) :
    pairs n mid side x c + pairs n mid side (turned x) c = 2 * (mid * x c) := by
  have gone : (sum (n + 1) fun k => side k * (turned x (c + (2 * k + 1 : Nat)) + turned x (c - (2 * k + 1 : Nat)))) =
      -(sum (n + 1) fun k => side k * (x (c + (2 * k + 1 : Nat)) + x (c - (2 * k + 1 : Nat)))) := by
    have neg (m : Nat) (f : Nat → R) : (sum m fun k => -f k) = -sum m f := by
      induction m with
      | zero => simp only [sum]; grind
      | succ m ih => simp only [sum]; rw [ih]; grind
    rw [← neg]
    apply sum_congr
    intro k _
    unfold turned
    rw [ite_eq_right (by omega), ite_eq_right (by omega)]; grind
  unfold pairs
  rw [gone]
  unfold turned
  rw [ite_eq_left even]; grind

theorem constant_out (n : Nat) (mid : R) (side : Nat → R) (a : R) (c : Int) :
    pairs n mid side (fun _ => a) c = (mid + 2 * sum (n + 1) side) * a := by
  have scale (m : Nat) : (sum m fun k => side k * (a + a)) = 2 * sum m side * a := by
    induction m with
    | zero => simp only [sum]; grind
    | succ m ih => simp only [sum]; rw [ih]; grind
  unfold pairs
  rw [scale]; grind

/-! ## The reference cases -/

/-- A list as a signal: nothing before it and nothing after it. -/
def signal (x : List Int) (i : Int) : Int := if i < 0 then 0 else x.getD i.toNat 0

/-- What a case states, every coefficient given `2 * mid` times as large: these are the values of the
whole convolution at every second place. -/
def Answers (mid : Int) (side x y : List Int) : Prop :=
  ∀ m, m < y.length →
    whole (side.length - 1) mid (fun k => side.getD k 0) (signal x) (2 * m + 1) = y.getD m 0

example : Answers 2 [1] [1, 2, 3, 4] [4, 12] := by unfold Answers; decide +kernel

end Algoglyph.HalfbandDecimation
