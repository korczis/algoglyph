/-!
# The elliptic filter, in Lean 4

What `algorithm.rhai` rests on, over any commutative ring, in Lean 4 core (no Mathlib): a chain of sections
`y n = b0 x n + b1 x (n-1) + b2 x (n-2) - a1 y (n-1) - a2 y (n-2)`, silent before the start, and the fraction
`R` of the third order, `w (w² - z)` over `s² - (2 s - 1) w²` with `z = s (2 - s)`, which its gain follows. The
number `s` is the elliptic sine of a third of the way.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `band_edge`: at the band's edge the two parts of `R` have the same square, so the gain there is the ripple's lowest.
- `waves_below`: the square of `R`'s lower part less that of its upper part is `(1 - w²)(w² - s²)²`. Within the band
  that is not negative, so `R²` never passes one, and it touches one where `w` is `s` and at the edge.
- `band_turned_over`: at `w` and at its image beyond the edge, `k w v = 1`, the two values of `R` multiply to the
  same number: the stop band is the band turned over, with waves of one height too.
- `poles_three`: the squared sizes of the two denominators at `w` multiply to the weighed sum of the squares of
  `R`'s parts, so the poles named are those of the gain `1 / (1 + e² R²)`.
- `silenced`: a tone at a zero on the unit circle comes out of its section's upper part as nothing.
- `forms_agree`, `only_answer`, `superposed`: the transposed form gives what the equation gives, only
  the output satisfies the equation, and a weighted sum of signals gives that sum of outputs.
- The reference cases (`cases.lean`): every output of filters of order one and three, exactly, as fractions.

Not proved:
- `R` for the other orders, that no filter of the order has a narrower gap, that the script's Landen steps give
  the numbers named here, that a section is stable, anything about rounding, or that `algorithm.rhai` computes
  this model.
-/

namespace Algoglyph.EllipticFilter

open Lean.Grind

variable {R : Type} [CommRing R]

/-- The upper part of the fraction of the third order, for the sine `s` of a third of the way. -/
def upper (s w : R) : R := w * (w ^ 2 - s * (2 - s))

/-- And its lower part. -/
def lower (s w : R) : R := s ^ 2 - (2 * s - 1) * w ^ 2

theorem band_edge (s : R) : upper s 1 ^ 2 = lower s 1 ^ 2 := by
  unfold upper lower; grind

theorem waves_below (s w : R) : lower s w ^ 2 - upper s w ^ 2 = (1 - w ^ 2) * (w ^ 2 - s ^ 2) ^ 2 := by
  unfold upper lower; grind

/-- `k` is the selectivity, the edge over the start of the stop band. -/
theorem band_turned_over (s k w v : R) (hk : k ^ 2 * (s ^ 3 * (2 - s)) = 2 * s - 1) (hv : k * w * v = 1) :
    k ^ 3 * s ^ 4 * (upper s w * upper s v) = lower s w * lower s v := by
  -- with the lower part written by the selectivity, both sides are one product
  have a : lower s w = s ^ 2 * (1 - k ^ 2 * (s * (2 - s)) * w ^ 2) := by unfold lower; grind
  have b : lower s v = s ^ 2 * (1 - k ^ 2 * (s * (2 - s)) * v ^ 2) := by unfold lower; grind
  have c : k ^ 2 * w ^ 2 * v ^ 2 = 1 := by
    have : (k * w * v) ^ 2 = 1 := by rw [hv]; grind
    grind
  rw [a, b]; unfold upper
  generalize s * (2 - s) = z at *
  have d : k ^ 3 * (w * (w ^ 2 - z) * (v * (v ^ 2 - z))) = k ^ 2 * ((w ^ 2 - z) * (v ^ 2 - z)) := by
    have : k ^ 3 * (w * (w ^ 2 - z) * (v * (v ^ 2 - z))) = k * w * v * (k ^ 2 * ((w ^ 2 - z) * (v ^ 2 - z))) := by grind
    rw [this, hv]; grind
  have e : k ^ 2 * ((w ^ 2 - z) * (v ^ 2 - z)) = (1 - k ^ 2 * z * w ^ 2) * (1 - k ^ 2 * z * v ^ 2) := by grind
  have f : k ^ 3 * s ^ 4 * (w * (w ^ 2 - z) * (v * (v ^ 2 - z))) = s ^ 4 * (k ^ 3 * (w * (w ^ 2 - z) * (v * (v ^ 2 - z)))) := by grind
  rw [f, d, e]; grind

/-- The squared size of `f s ^ 2 + d s + q` at `s = i w`. -/
def size (f d q w : R) : R := (q - f * w ^ 2) ^ 2 + (d * w) ^ 2

/-- The lone pole is at `-t`; `z` is the square of `R`'s zero and `m` one over the square of its pole. -/
theorem poles_three (t z m w : R) :
    (w ^ 2 + t ^ 2) * size (1 + m * t ^ 2) (t * (1 - m * z)) (z + t ^ 2) w
      = (t * (z + t ^ 2) * (1 - m * w ^ 2)) ^ 2 + ((1 + m * t ^ 2) * (w * (w ^ 2 - z))) ^ 2 := by
  unfold size; grind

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

/-- `c` is twice the cosine of the tone's angle between samples, which every tone at that angle obeys. -/
theorem silenced (b c : R) (x : Nat → R) (h : ∀ n, x (n + 2) = c * x (n + 1) - x n) (n : Nat) :
    b * x (n + 2) + -c * b * x (n + 1) + b * x n = 0 := by
  rw [h n]; grind

/-! ## The reference cases -/

/-- The sections of a filter of order one or three for the edge `k`, the lone pole at `-t` and the elliptic sine
`s` of a third of the way; a high-pass has the frequencies turned over. Its gain at the middle of the band is one. -/
def sections (order : Nat) (high : Bool) (k t s : Rat) : List (Section Rat) :=
  let a := 1 + t * k
  let first : Section Rat :=
    if high then ⟨t / (t + k), -t / (t + k), 0, (k - t) / (t + k), 0⟩ else ⟨t * k / a, t * k / a, 0, (t * k - 1) / a, 0⟩
  let z := s * (2 - s)
  let m := (2 * s - 1) / (s * s)
  let f := 1 + m * t * t
  let d := t * (1 - m * z) / f
  let q := (z + t * t) / f
  -- of q (1 + m s ^ 2) over s ^ 2 + d s + q, at s = (1 - z) / (k (1 + z)) or, turned over, k (1 + z) / (1 - z)
  let square := if high then k * k else 1
  let level := if high then q else q * k * k
  let turn : Rat := if high then -2 else 2
  let b := square + d * k + level
  let notch := m * q * square
  let second : Section Rat := ⟨(level + notch) / b, turn * (level - notch) / b, (level + notch) / b,
    turn * (level - square) / b, (square - d * k + level) / b⟩
  if order = 1 then [first] else [first, second]

/-- The transposed form run along a list, from the two numbers kept. -/
def along (s : Section Rat) : Rat × Rat → List Rat → List Rat
  | _, [] => []
  | (p, q), x :: xs =>
    let y := s.b0 * x + p
    y :: along s (s.b1 * x - s.a1 * y + q, s.b2 * x - s.a2 * y) xs

/-- What a case states: with the edge `p / q`, the lone pole `r / t` from the middle and the sine `u / v` these whole
samples come out as these fractions. -/
def Answers (order high : Nat) (p q r t u v : Int) (samples nums dens : List Int) : Prop :=
  (sections order (high == 1) (p / q) (r / t) (u / v)).foldl (fun x s => along s (0, 0) x)
      (samples.map fun (x : Int) => (x : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

end Algoglyph.EllipticFilter
