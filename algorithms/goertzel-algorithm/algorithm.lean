/-!
# The Goertzel algorithm, in Lean 4

What `algorithm.rhai` computes, over any commutative ring, in Lean 4 core (no Mathlib). A tone is a
pair `z`, `w` with `z * w = 1`: over the complex numbers `z = e^(jω)`, `w = e^(-jω)`, and `z + w` is
the coefficient `2 cos ω`. Real samples make `dft z` the conjugate of `dft w`, so their product is
`|X(ω)|²`.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `state_is_horner`: after every sample, `s[n] - w s[n-1]` is the sum of the samples so far, each
  turned by `z` once for every sample after it.
- `power_is_dft`: for every list of samples, `s₁² + s₂² - c s₁ s₂` is `dft w * dft z`, the squared
  magnitude of the transform at that one frequency, on a bin or between two.
- The reference cases (`cases.lean`): for integer samples and an integer coefficient, the power
  stated is that product in every commutative ring that holds such a tone, the complex numbers
  among them.

Not proved:
- That complex numbers with these properties exist, or that `2 cos ω` is `e^(jω) + e^(-jω)`: known
  analysis, which core Lean does not have.
- Anything about rounding, and anything about `algorithm.rhai` itself, which computes in 64-bit
  floating point. The recursion loses digits when ω is near 0 or π.
- The amplitude and the share, which are the power times known factors.
-/

namespace Algoglyph.Goertzel

open Lean.Grind

variable {R : Type} [CommRing R]

attribute [local instance] Lean.Grind.Ring.intCast

/-- One step of the recursion: the state is `(s[n-1], s[n-2])`. -/
def step (c : R) (s : R × R) (x : R) : R × R := (x + c * s.1 - s.2, s.1)

/-- The state after all samples, from rest. -/
def run (c : R) (xs : List R) : R × R := xs.foldl (step c) (0, 0)

/-- What is read off the last state. -/
def power (c : R) (s : R × R) : R := s.1 * s.1 + s.2 * s.2 - c * s.1 * s.2

/-- The transform at one frequency, by its definition: `x₀ + x₁ w + x₂ w² + ...`. -/
def dft (w : R) : List R → R
  | [] => 0
  | x :: xs => x + w * dft w xs

/-- The same sum taken from the first sample on, everything so far turned by `z` at each new one. -/
def horner (z a : R) (xs : List R) : R := xs.foldl (fun a x => z * a + x) a

/-- `z` multiplied by itself, once for every element of a list. -/
def turned (z : R) : List R → R
  | [] => 1
  | _ :: xs => z * turned z xs

theorem state_is_horner {z w : R} (h : z * w = 1) (xs : List R) (s : R × R) :
    (xs.foldl (step (z + w)) s).1 - w * (xs.foldl (step (z + w)) s).2 =
      horner z (s.1 - w * s.2) xs := by
  induction xs generalizing s with
  | nil => rfl
  | cons x xs ih =>
    have e : (step (z + w) s x).1 - w * (step (z + w) s x).2 = z * (s.1 - w * s.2) + x := by
      unfold step; grind
    simp only [List.foldl_cons, horner] at *
    rw [ih, e]

theorem horner_turned {z w : R} (h : z * w = 1) (xs : List R) (a : R) :
    horner z a xs * turned w xs = a + w * dft w xs := by
  induction xs generalizing a with
  | nil => simp only [horner, List.foldl_nil, turned, dft]; grind
  | cons x xs ih =>
    have e := ih (z * a + x)
    simp only [horner, List.foldl_cons, turned, dft] at *
    grind

theorem turned_mul {z w : R} (h : z * w = 1) (xs : List R) : turned z xs * turned w xs = 1 := by
  induction xs with
  | nil => simp only [turned]; grind
  | cons _ xs ih => simp only [turned]; grind

/-- What the recursion gives is the squared magnitude of the transform at its frequency. -/
theorem power_is_dft {z w : R} (h : z * w = 1) (xs : List R) :
    power (z + w) (run (z + w) xs) = dft w xs * dft z xs := by
  have h' : w * z = 1 := by grind
  have a := state_is_horner h xs (0, 0)
  have b := state_is_horner h' xs (0, 0)
  rw [show w + z = z + w by grind] at b
  have p := horner_turned h xs 0
  have q := horner_turned h' xs 0
  have t := turned_mul h xs
  rw [show (0 : R) - w * 0 = 0 by grind] at a
  rw [show (0 : R) - z * 0 = 0 by grind] at b
  unfold power run
  generalize (xs.foldl (step (z + w)) (0, 0)) = s at *
  have f : s.1 * s.1 + s.2 * s.2 - (z + w) * s.1 * s.2 = (s.1 - w * s.2) * (s.1 - z * s.2) := by
    grind
  rw [f, a, b]
  generalize horner z 0 xs = u at *
  generalize horner w 0 xs = v at *
  generalize turned w xs = tw at *
  generalize turned z xs = tz at *
  have : u * v = (u * tw) * (v * tz) := by grind
  rw [this, p, q]
  grind

/-! ## The reference cases -/

/-- What a case states: in every commutative ring with a tone `z`, `w` of this coefficient, the
transform of the samples at the tone, times its conjugate, is this power. -/
def Answers (samples : List Int) (coefficient power : Int) : Prop :=
  ∀ (R : Type) [CommRing R] (z w : R), z * w = 1 → z + w = (coefficient : R) →
    dft w (samples.map (fun x : Int => (x : R))) * dft z (samples.map (fun x : Int => (x : R))) = (power : R)

theorem cast_run (c : Int) (xs : List Int) (s : Int × Int) :
    (xs.map (fun x : Int => (x : R))).foldl (step (c : R)) ((s.1 : R), (s.2 : R)) =
      (((xs.foldl (step c) s).1 : R), ((xs.foldl (step c) s).2 : R)) := by
  induction xs generalizing s with
  | nil => rfl
  | cons x xs ih =>
    have e : step (c : R) ((s.1 : R), (s.2 : R)) (x : R) =
        (((step c s x).1 : R), ((step c s x).2 : R)) := by
      simp only [step, Ring.intCast_sub, Ring.intCast_add, Ring.intCast_mul]
    simp only [List.map_cons, List.foldl_cons]
    rw [e, ih]

theorem answers_of_run {samples : List Int} {coefficient p : Int}
    (h : power coefficient (run coefficient samples) = p) : Answers samples coefficient p := by
  intro R _ z w hzw hc
  rw [← power_is_dft hzw, hc, ← h]
  have e := cast_run (R := R) coefficient samples (0, 0)
  simp only [Ring.intCast_zero] at e
  unfold run
  rw [e]
  simp only [power, Ring.intCast_sub, Ring.intCast_add, Ring.intCast_mul]

example : Answers [1, 0, -1, 0, 1, 0, -1, 0] 0 16 := answers_of_run (by decide +kernel)

end Algoglyph.Goertzel
