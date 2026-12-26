/-!
# The Savitzky-Golay filter, in Lean 4

What `algorithm.rhai` rests on, over whole numbers, in Lean 4 core (no Mathlib). The filter replaces a
sample by a weighted sum of the `2 h + 1` samples around it; the weights are those of the parabola that
fits them best.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `weights_level`, `weights_flat`: for every window `h` the weights `3 (3 h² + 3 h - 1 - 5 i²)` of the
  parabola add up to `(2 h - 1) (2 h + 1) (2 h + 3)`, and times `i²` they add up to zero.
- `cubic_kept`: so every polynomial up to the third degree comes out as it went in, though only a
  parabola was fitted.
- `additive`: the sum of two signals gives the sum of their outputs.
- The reference cases (`cases.lean`): for windows and degrees of every kind, that each window's fitted values
  leave a remainder at right angles to every power up to the degree. That is what the best fit means.

Not proved:
- How much noise is taken away, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.SavitzkyGolay

/-- The sum of `f` over `-h, …, h`. -/
def around (f : Int → Int) : Nat → Int
  | 0 => f 0
  | h + 1 => around f h + f (h + 1) + f (-(h + 1))

theorem around_add (f g : Int → Int) (h : Nat) : around (fun i => f i + g i) h = around f h + around g h := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; omega

theorem around_scale (c : Int) (f : Int → Int) (h : Nat) : around (fun i => c * f i) h = c * around f h := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; grind

/-- What changes its sign with `i` adds up to nothing. -/
theorem around_odd (f : Int → Int) (odd : ∀ i, f (-i) = -f i) (h : Nat) : around f h = 0 := by
  induction h with
  | zero => have := odd 0; simp only [around]; simp at this; omega
  | succ h ih => simp only [around, ih, odd]; omega

theorem ones (h : Nat) : around (fun _ => 1) h = 2 * h + 1 := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around, ih]; omega

theorem squares (h : Nat) : 3 * around (fun i => i ^ 2) h = h * (h + 1) * (2 * h + 1) := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around]; push_cast; grind

theorem fourths (h : Nat) : 15 * around (fun i => i ^ 4) h = h * (h + 1) * (2 * h + 1) * (3 * h ^ 2 + 3 * h - 1) := by
  induction h with
  | zero => rfl
  | succ h ih => simp only [around]; push_cast; grind

/-- The weight of the sample `i` places away, over `whole h`. -/
def weight (h : Nat) (i : Int) : Int := 3 * (3 * h ^ 2 + 3 * h - 1 - 5 * i ^ 2)
def whole (h : Nat) : Int := (2 * h - 1) * (2 * h + 1) * (2 * h + 3)

theorem weights_level (h : Nat) : around (weight h) h = whole h := by
  have e : around (weight h) h = around (fun i => 3 * (3 * h ^ 2 + 3 * h - 1) * 1 + -15 * i ^ 2) h := by
    congr 1; funext i; unfold weight; grind
  rw [e, around_add, around_scale, around_scale, ones]
  have := squares h; unfold whole; grind

theorem weights_flat (h : Nat) : around (fun i => weight h i * i ^ 2) h = 0 := by
  have e : around (fun i => weight h i * i ^ 2) h
      = around (fun i => 3 * (3 * h ^ 2 + 3 * h - 1) * i ^ 2 + -15 * i ^ 4) h := by
    congr 1; funext i; unfold weight; grind
  rw [e, around_add, around_scale, around_scale]
  have := squares h; have := fourths h; grind

/-- The filter's output before its division, at the place `n`. -/
def smooth (h : Nat) (x : Int → Int) (n : Int) : Int := around (fun i => weight h i * x (n + i)) h

theorem cubic_kept (h : Nat) (a b c d n : Int) :
    smooth h (fun t => a + b * t + c * t ^ 2 + d * t ^ 3) n = whole h * (a + b * n + c * n ^ 2 + d * n ^ 3) := by
  have e : smooth h (fun t => a + b * t + c * t ^ 2 + d * t ^ 3) n
      = around (fun i => ((a + b * n + c * n ^ 2 + d * n ^ 3) * weight h i + (c + 3 * d * n) * (weight h i * i ^ 2))
          + weight h i * ((b + 2 * c * n + 3 * d * n ^ 2) * i + d * i ^ 3)) h := by
    unfold smooth; congr 1; funext i; grind
  have odd : around (fun i => weight h i * ((b + 2 * c * n + 3 * d * n ^ 2) * i + d * i ^ 3)) h = 0 := by
    apply around_odd; intro i; unfold weight; grind
  rw [e, around_add, around_add, odd, around_scale, around_scale, weights_flat]
  have := weights_level h
  have f : around (fun i => weight h i) h = whole h := this
  rw [f]; grind

theorem additive (h : Nat) (x y : Int → Int) (n : Int) :
    smooth h (fun t => x t + y t) n = smooth h x n + smooth h y n := by
  unfold smooth; rw [← around_add]; congr 1; funext i; grind

/-! ## The reference cases -/

/-- The sum of a list of whole numbers. -/
def total (l : List Int) : Int := l.foldl (· + ·) 0

/-- The value at `t` of the polynomial with these coefficients, the constant first. -/
def at_ (p : List Int) (t : Int) : Int := p.foldr (fun c s => c + t * s) 0

/-- `p` over `den` is the best fit of its degree to the window: what it leaves is at right angles to every
power of the place up to that degree. -/
def Fits (degree : Nat) (den : Int) (window p : List Int) : Prop :=
  p.length = degree + 1 ∧ den ≠ 0 ∧ ∀ k, k < degree + 1 →
    total ((List.range window.length).map fun (i : Nat) =>
      (i : Int) ^ k * (den * window.getD i 0 - at_ p i)) = 0

/-- What a case states: for every sample a polynomial that fits the window that serves it, and the value it
has at the sample's own place in that window. -/
def Answers (h degree : Nat) (den : Int) (samples : List Int) (fits : List (List Int)) (nums : List Int) : Prop :=
  nums.length = samples.length ∧ fits.length = samples.length - 2 * h ∧
    (∀ s, s < fits.length → Fits degree den ((samples.drop s).take (2 * h + 1)) (fits.getD s [])) ∧
    ∀ n, n < nums.length →
      let s := min (n - h) (samples.length - (2 * h + 1))
      at_ (fits.getD s []) ((n - s : Nat) : Int) = nums.getD n 0

example : Answers 1 1 6 [1, 2, 6, 3] [[3, 15], [19, 3]] [3, 18, 22, 25] := by unfold Answers Fits; decide +kernel

end Algoglyph.SavitzkyGolay
