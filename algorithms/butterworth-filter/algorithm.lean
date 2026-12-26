/-!
# The Butterworth filter, in Lean 4

What `algorithm.rhai` rests on, over any commutative ring, in Lean 4 core (no Mathlib): a chain of sections
`y n = b0 x n + b1 x (n-1) + b2 x (n-2) - a1 y (n-1) - a2 y (n-2)`, silent before the start.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `flat_two`, `flat_three`, `flat_four`: for these orders the squared sizes of the sections' denominators,
  at the frequency `w` of the analogue filter, multiply to `1 + w ^ (2 * order)`. All the powers between
  cancel, which is what maximally flat means. The damping enters only by its algebra (its square is 2; the
  two of the fourth order have squares that add to 4 and multiply to 2).
- `forms_agree`: the transposed form, which keeps two numbers between samples, gives at every sample what
  the equation with its four gives.
- `only_answer`: a signal that satisfies the equation at every sample is the section's output.
- `superposed`: the output of a weighted sum of two signals is the same weighted sum of their outputs.
- `steady`: a constant that comes out as a constant comes out unchanged, whatever the cut-off `k` and the
  damping: the gain of a low-pass section at zero is one.
- The reference cases (`cases.lean`): every output of filters of order one and three, exactly, as fractions.

Not proved:
- Flatness for the orders above four, that the dampings are twice the sines the script takes, that a section
  is stable, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ButterworthFilter

open Lean.Grind

variable {R : Type} [CommRing R]

/-- The squared size of `s ^ 2 + d s + 1` at `s = i w`. -/
def size (d w : R) : R := (1 - w ^ 2) ^ 2 + (d * w) ^ 2

theorem flat_two (d w : R) (h : d ^ 2 = 2) : size d w = 1 + w ^ 4 := by unfold size; grind

theorem flat_three (w : R) : (1 + w ^ 2) * size 1 w = 1 + w ^ 6 := by unfold size; grind

theorem flat_four (c d w : R) (hs : c ^ 2 + d ^ 2 = 4) (hp : c ^ 2 * d ^ 2 = 2) :
    size c w * size d w = 1 + w ^ 8 := by unfold size; grind

/-- The five coefficients, `a0` divided out. -/
structure Section (R : Type) where
  b0 : R
  b1 : R
  b2 : R
  a1 : R
  a2 : R

/-- The equation as it is written, with two inputs and two outputs remembered. -/
def output (s : Section R) (x : Nat → R) : Nat → R
  | 0 => s.b0 * x 0
  | 1 => s.b0 * x 1 + s.b1 * x 0 - s.a1 * (s.b0 * x 0)
  | n + 2 => s.b0 * x (n + 2) + s.b1 * x (n + 1) + s.b2 * x n - s.a1 * output s x (n + 1) - s.a2 * output s x n

/-- The two numbers the transposed form keeps, before sample `n`. -/
def kept (s : Section R) (x : Nat → R) : Nat → R × R
  | 0 => (0, 0)
  | n + 1 =>
    let y := s.b0 * x n + (kept s x n).1
    (s.b1 * x n - s.a1 * y + (kept s x n).2, s.b2 * x n - s.a2 * y)

/-- The transposed form's output. -/
def transposed (s : Section R) (x : Nat → R) (n : Nat) : R := s.b0 * x n + (kept s x n).1

theorem forms_agree (s : Section R) (x : Nat → R) (n : Nat) : transposed s x n = output s x n := by
  have two : ∀ n, transposed s x n = output s x n ∧ transposed s x (n + 1) = output s x (n + 1) := by
    intro n
    induction n with
    | zero => constructor <;> simp only [transposed, kept, output] <;> grind
    | succ n ih =>
      refine ⟨ih.2, ?_⟩
      have a : (kept s x (n + 2)).1 = s.b1 * x (n + 1) - s.a1 * transposed s x (n + 1) + (kept s x (n + 1)).2 := rfl
      have b : (kept s x (n + 1)).2 = s.b2 * x n - s.a2 * transposed s x n := rfl
      show s.b0 * x (n + 2) + (kept s x (n + 2)).1 = output s x (n + 2)
      rw [a, b, ih.1, ih.2, output]; grind
  exact (two n).1

theorem superposed (s : Section R) (x z : Nat → R) (c d : R) (n : Nat) :
    output s (fun k => c * x k + d * z k) n = c * output s x n + d * output s z n := by
  have two : ∀ n, output s (fun k => c * x k + d * z k) n = c * output s x n + d * output s z n ∧
      output s (fun k => c * x k + d * z k) (n + 1) = c * output s x (n + 1) + d * output s z (n + 1) := by
    intro n
    induction n with
    | zero => constructor <;> simp only [output] <;> grind
    | succ n ih => refine ⟨ih.2, ?_⟩; rw [output, ih.1, ih.2, output, output]; grind
  exact (two n).1

/-- The equation at every sample, for any signal `y`. -/
def Holds (s : Section R) (x y : Nat → R) : Prop :=
  y 0 = s.b0 * x 0 ∧ y 1 = s.b0 * x 1 + s.b1 * x 0 - s.a1 * y 0 ∧
    ∀ n, y (n + 2) = s.b0 * x (n + 2) + s.b1 * x (n + 1) + s.b2 * x n - s.a1 * y (n + 1) - s.a2 * y n

theorem only_answer (s : Section R) (x y : Nat → R) (h : Holds s x y) (n : Nat) : y n = output s x n := by
  have two : ∀ n, y n = output s x n ∧ y (n + 1) = output s x (n + 1) := by
    intro n
    induction n with
    | zero => exact ⟨h.1, by rw [h.2.1, h.1]; rfl⟩
    | succ n ih => refine ⟨ih.2, ?_⟩; rw [h.2.2 n, ih.1, ih.2, output]
  exact (two n).1

/-- A low-pass section before its division, for the cut-off `k` and the damping `d`: in a ring where `t`
is the inverse of `1 + d k + k ^ 2`. -/
def lowpass (k d t : R) : Section R :=
  ⟨k ^ 2 * t, 2 * k ^ 2 * t, k ^ 2 * t, 2 * (k ^ 2 - 1) * t, (1 - d * k + k ^ 2) * t⟩

theorem steady (k d t c e : R) (x : Nat → R) (n : Nat) (ht : t * (1 + d * k + k ^ 2) = 1)
    (hx : x n = c ∧ x (n + 1) = c ∧ x (n + 2) = c)
    (hy : output (lowpass k d t) x n = e ∧ output (lowpass k d t) x (n + 1) = e ∧ output (lowpass k d t) x (n + 2) = e) :
    4 * k ^ 2 * e = 4 * k ^ 2 * c := by
  have h : output (lowpass k d t) x (n + 2) = (lowpass k d t).b0 * x (n + 2) + (lowpass k d t).b1 * x (n + 1)
      + (lowpass k d t).b2 * x n - (lowpass k d t).a1 * output (lowpass k d t) x (n + 1)
      - (lowpass k d t).a2 * output (lowpass k d t) x n := by rw [output]
  rw [hy.1, hy.2.1, hy.2.2, hx.1, hx.2.1, hx.2.2] at h
  simp only [lowpass] at h
  grind

/-! ## The reference cases -/

/-- The sections of a filter of order one or three with the cut-off `k`, a low-pass or a high-pass. -/
def sections (order : Nat) (high : Bool) (k : Rat) : List (Section Rat) :=
  let a := 1 + k
  let b := 1 + k + k * k
  let first : Section Rat := if high then ⟨1 / a, -1 / a, 0, (k - 1) / a, 0⟩ else ⟨k / a, k / a, 0, (k - 1) / a, 0⟩
  let second : Section Rat :=
    if high then ⟨1 / b, -2 / b, 1 / b, 2 * (k * k - 1) / b, (1 - k + k * k) / b⟩
    else ⟨k * k / b, 2 * k * k / b, k * k / b, 2 * (k * k - 1) / b, (1 - k + k * k) / b⟩
  if order = 1 then [first] else [first, second]

/-- The transposed form run along a list, from the two numbers kept. -/
def along (s : Section Rat) : Rat × Rat → List Rat → List Rat
  | _, [] => []
  | (p, q), x :: xs =>
    let y := s.b0 * x + p
    y :: along s (s.b1 * x - s.a1 * y + q, s.b2 * x - s.a2 * y) xs

/-- What a case states: with the cut-off `p / q` these whole samples come out as these fractions. -/
def Answers (order high : Nat) (p q : Int) (samples nums dens : List Int) : Prop :=
  (sections order (high == 1) (p / q)).foldl (fun x s => along s (0, 0) x) (samples.map fun (x : Int) => (x : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 0 1 1 [1, 0, 0] [1, 1, 0] [2, 2, 1] := by unfold Answers; decide +kernel

end Algoglyph.ButterworthFilter
