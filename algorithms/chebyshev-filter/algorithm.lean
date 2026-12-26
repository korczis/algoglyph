/-!
# The Chebyshev filter, in Lean 4

What `algorithm.rhai` rests on, over any commutative ring, in Lean 4 core (no Mathlib): a chain of sections
`y n = b0 x n + b1 x (n-1) + b2 x (n-2) - a1 y (n-1) - a2 y (n-2)`, silent before the start, whose
gain follows a Chebyshev polynomial `T`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `ripple_two`, `ripple_three`: for these orders the squared sizes of the sections' denominators at the
  frequency `w` multiply to a constant times `1 + e² T(w)²`, where `e` is tied to the narrowness of the
  ellipse the poles lie on.
- `edge`: every `T` is 1 at 1, so the gain at the band's edge is the same for every order: the ripple's
  lowest.
- `equal_waves`: `T (m + 1) ^ 2 + (1 - w²) U m ^ 2 = 1` for the second kind `U`: within the band, where
  `1 - w²` is not negative, no wave of `T` is higher than any other.
- `forms_agree`, `only_answer`, `superposed`: the transposed form gives what the equation gives, only
  the output satisfies the equation, and a weighted sum of signals gives that sum of outputs.
- The reference cases (`cases.lean`): every output of filters of order one and three, exactly, as fractions.

Not proved:
- The sizes for the orders above three, that the script's sines and hyperbolic sines are the numbers named
  here, that a section is stable, anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ChebyshevFilter

open Lean.Grind

variable {R : Type} [CommRing R]

/-- The Chebyshev polynomials of the first kind. -/
def T (w : R) : Nat → R
  | 0 => 1
  | 1 => w
  | n + 2 => 2 * w * T w (n + 1) - T w n

/-- And of the second kind. -/
def U (w : R) : Nat → R
  | 0 => 1
  | 1 => 2 * w
  | n + 2 => 2 * w * U w (n + 1) - U w n

/-- The squared size of `s ^ 2 + d s + q` at `s = i w`. -/
def size (d q w : R) : R := (q - w ^ 2) ^ 2 + (d * w) ^ 2

theorem ripple_two (d q e w : R) (hd : d ^ 2 = 2 * q - 1) (he : 4 * e ^ 2 * q ^ 2 = 1 + e ^ 2) :
    4 * e ^ 2 * size d q w = 1 + e ^ 2 * T w 2 ^ 2 := by
  unfold size; simp only [T]; grind

/-- `v` is the hyperbolic sine, the ellipse's half width; the pair of the third order has `q = v ^ 2 + 3 / 4`. -/
theorem ripple_three (v q e w : R) (hq : 4 * q = 4 * v ^ 2 + 3) (he : e * (4 * v ^ 3 + 3 * v) = 1) :
    16 * e ^ 2 * ((v ^ 2 + w ^ 2) * size v q w) = 1 + e ^ 2 * T w 3 ^ 2 := by
  have h2 : e ^ 2 * (4 * v ^ 3 + 3 * v) ^ 2 = 1 := by grind
  unfold size; simp only [T]; grind

theorem edge (n : Nat) : T (1 : R) n = 1 := by
  have two : ∀ n, T (1 : R) n = 1 ∧ T (1 : R) (n + 1) = 1 := by
    intro n
    induction n with
    | zero => exact ⟨rfl, rfl⟩
    | succ n ih => refine ⟨ih.2, ?_⟩; rw [T, ih.1, ih.2]; grind
  exact (two n).1

theorem equal_waves (w : R) (m : Nat) : T w (m + 1) ^ 2 + (1 - w ^ 2) * U w m ^ 2 = 1 := by
  -- the two kinds step together
  have step : ∀ m, T w (m + 1) = w * T w m - (1 - w ^ 2) * (if m = 0 then 0 else U w (m - 1)) ∧
      U w m = T w m + w * (if m = 0 then 0 else U w (m - 1)) := by
    intro m
    have two : ∀ m, (T w (m + 2) = w * T w (m + 1) - (1 - w ^ 2) * U w m ∧ U w (m + 1) = T w (m + 1) + w * U w m) ∧
        (T w (m + 3) = w * T w (m + 2) - (1 - w ^ 2) * U w (m + 1) ∧ U w (m + 2) = T w (m + 2) + w * U w (m + 1)) := by
      intro m
      induction m with
      | zero => refine ⟨⟨?_, ?_⟩, ?_, ?_⟩ <;> simp only [T, U] <;> grind
      | succ m ih =>
        refine ⟨ih.2, ?_, ?_⟩
        · rw [show m + 1 + 3 = (m + 2) + 2 from rfl, T]; have := ih.1; have := ih.2; simp only [U] at *; grind
        · rw [show m + 1 + 2 = (m + 1) + 2 from rfl, U]; have := ih.1; have := ih.2; simp only [T] at *; grind
    cases m with
    | zero => constructor <;> simp [T, U] <;> grind
    | succ m => exact (two m).1
  induction m with
  | zero => simp only [T, U]; grind
  | succ m ih =>
    have a := (step (m + 1)).1
    have b := (step (m + 1)).2
    simp only [Nat.add_eq_zero_iff, Nat.succ_ne_self, and_false, ite_false, Nat.add_sub_cancel] at a b
    rw [a, b]; grind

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

/-! ## The reference cases -/

/-- The sections of a filter of order one or three for the edge `k` and the ellipse's half width `v`; a high-pass
has the frequencies turned over. Its gain at the middle of the band is one. -/
def sections (order : Nat) (high : Bool) (k v : Rat) : List (Section Rat) :=
  let q := v * v + 3 / 4
  -- of s + v and s ^ 2 + v s + q, at s = (1 - z) / (k (1 + z)) or, turned over, k (1 + z) / (1 - z)
  let a := 1 + v * k
  let first : Section Rat :=
    if high then ⟨v / (v + k), -v / (v + k), 0, (k - v) / (v + k), 0⟩ else ⟨v * k / a, v * k / a, 0, (v * k - 1) / a, 0⟩
  let second : Section Rat :=
    if high then
      let b := q + v * k + k * k
      ⟨q / b, -2 * q / b, q / b, 2 * (k * k - q) / b, (q - v * k + k * k) / b⟩
    else
      let b := 1 + v * k + q * k * k
      ⟨q * k * k / b, 2 * q * k * k / b, q * k * k / b, 2 * (q * k * k - 1) / b, (1 - v * k + q * k * k) / b⟩
  if order = 1 then [first] else [first, second]

/-- The transposed form run along a list, from the two numbers kept. -/
def along (s : Section Rat) : Rat × Rat → List Rat → List Rat
  | _, [] => []
  | (p, q), x :: xs =>
    let y := s.b0 * x + p
    y :: along s (s.b1 * x - s.a1 * y + q, s.b2 * x - s.a2 * y) xs

/-- What a case states: with the edge `p / q` and the half width `r / t` these whole samples come out as these
fractions. -/
def Answers (order high : Nat) (p q r t : Int) (samples nums dens : List Int) : Prop :=
  (sections order (high == 1) (p / q) (r / t)).foldl (fun x s => along s (0, 0) x) (samples.map fun (x : Int) => (x : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

end Algoglyph.ChebyshevFilter
