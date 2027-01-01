/-!
# The Butterworth filter, in Lean 4

What `algorithm.rhai` does, in exact numbers, in Lean 4 core (no Mathlib): `design` makes the sections as the script
makes them, one of first order for an odd order and then the pairs from the most damped on, and `run` sends the
samples through them as its loop does. The numbers are those of any ordered field, so the theorems hold for the
fractions and for the reals. `Cx` is the plane over that field.

The sines come in as a parameter with the property they need. `Quarter n u` says that `u` has size one, points up,
that its powers below the `n`-th lean to the right and that the `n`-th stands straight up. The cosine and the sine of
a quarter turn over `n` are such a `u`, and the parts of `u ^ j` are then those of `j` such angles.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `designed_power`: for every order `n`, low-pass and high-pass, the designed chain divides the square of a tone's
  strength by `1 + w ^ (2 n)`. Here `w` is the tangent of the tone's half angle over the cut-off `k`, or for a
  high-pass that turned over. `strength` is the squared size of what is above the line over what is below it, at the
  tone's place on the unit circle, for one section after another.
- `half_at_the_cutoff`: so at the cut-off half the power is left, for every order.
- `designed_stable`: every pole of every section of the design lies inside the unit circle, for every order.
- `tone_answered`: a tone times the number a section's two polynomials give for it satisfies the section's equation.
- `steady`: a constant that comes out of a low-pass section as a constant comes out unchanged.
- `run_is_chain`: the script's loop, sample by sample through all sections in the transposed form, gives what each
  section's equation gives over the whole signal, one after another.
- `forms_agree`, `only_answer`, `superposed`: the transposed form gives what the equation gives, only the output
  satisfies the equation, and a weighted sum of signals gives that sum of outputs.
- The reference cases (`cases.lean`): every output of the designed filters of order one and three, exactly.

Not proved:
- That a sine and a cosine with the property named exist in the reals, and that `k` is the tangent of the cut-off's angle.
- That the output of a tone that starts at the first sample comes ever closer to the steady one.
- Anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.ButterworthFilter

open Lean.Grind

/-! ## Numbers in the plane -/

section plane
attribute [local instance] Semiring.natCast Ring.intCast

/-- A number with a real and an imaginary part, over any field `F`. -/
@[ext] structure Cx (F : Type) where
  re : F
  im : F

namespace Cx
variable {F : Type}

section ring
variable [CommRing F]

/-- A real number in the plane. -/
def real (a : F) : Cx F := ⟨a, 0⟩

/-- The squared distance from zero. -/
def far (z : Cx F) : F := z.re ^ 2 + z.im ^ 2

def pow (a : Cx F) : Nat → Cx F
  | 0 => ⟨1, 0⟩
  | n + 1 => ⟨(pow a n).re * a.re - (pow a n).im * a.im, (pow a n).re * a.im + (pow a n).im * a.re⟩

instance : Add (Cx F) := ⟨fun a b => ⟨a.re + b.re, a.im + b.im⟩⟩
instance : Mul (Cx F) := ⟨fun a b => ⟨a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re⟩⟩
instance : Neg (Cx F) := ⟨fun a => ⟨-a.re, -a.im⟩⟩
instance : Sub (Cx F) := ⟨fun a b => ⟨a.re - b.re, a.im - b.im⟩⟩
instance : NatCast (Cx F) := ⟨fun n => ⟨(n : F), 0⟩⟩
instance : IntCast (Cx F) := ⟨fun n => ⟨(n : F), 0⟩⟩
instance (n : Nat) : OfNat (Cx F) n := ⟨⟨OfNat.ofNat n, 0⟩⟩
instance : HPow (Cx F) Nat (Cx F) := ⟨pow⟩
instance : SMul Nat (Cx F) := ⟨fun n a => (n : Cx F) * a⟩
instance : SMul Int (Cx F) := ⟨fun n a => (n : Cx F) * a⟩

theorem add_re (a b : Cx F) : (a + b).re = a.re + b.re := rfl
theorem add_im (a b : Cx F) : (a + b).im = a.im + b.im := rfl
theorem mul_re (a b : Cx F) : (a * b).re = a.re * b.re - a.im * b.im := rfl
theorem mul_im (a b : Cx F) : (a * b).im = a.re * b.im + a.im * b.re := rfl
theorem neg_re (a : Cx F) : (-a).re = -a.re := rfl
theorem neg_im (a : Cx F) : (-a).im = -a.im := rfl
theorem sub_re (a b : Cx F) : (a - b).re = a.re - b.re := rfl
theorem sub_im (a b : Cx F) : (a - b).im = a.im - b.im := rfl
theorem zero_re : (0 : Cx F).re = 0 := rfl
theorem zero_im : (0 : Cx F).im = 0 := rfl
theorem one_re : (1 : Cx F).re = 1 := rfl
theorem one_im : (1 : Cx F).im = 0 := rfl
theorem two_re : (2 : Cx F).re = 2 := rfl
theorem two_im : (2 : Cx F).im = 0 := rfl
theorem real_re (a : F) : (real a).re = a := rfl
theorem real_im (a : F) : (real a).im = 0 := rfl

/-- An equation in the plane is two equations. -/
macro "parts" : tactic =>
  `(tactic| (ext <;> simp only [add_re, add_im, mul_re, mul_im, neg_re, neg_im, sub_re, sub_im, zero_re, zero_im,
    one_re, one_im, two_re, two_im, real_re, real_im] <;> grind))

instance : CommRing (Cx F) :=
  have comm (a b : Cx F) : a * b = b * a := by parts
  have dist (a b c : Cx F) : a * (b + c) = a * b + a * c := by parts
  have zero (a : Cx F) : 0 * a = 0 := by parts
  have one (a : Cx F) : a * 1 = a := by parts
  { add_zero := fun a => by parts
    add_comm := fun a b => by parts
    add_assoc := fun a b c => by parts
    mul_assoc := fun a b c => by parts
    mul_comm := comm
    mul_one := one
    one_mul := fun a => by rw [comm, one]
    left_distrib := dist
    right_distrib := fun a b c => by rw [comm, dist, comm c, comm c]
    zero_mul := zero
    mul_zero := fun a => by rw [comm, zero]
    pow_zero := fun a => rfl
    pow_succ := fun a n => rfl
    ofNat_succ := fun n => Cx.ext (Semiring.ofNat_succ n) (Semiring.add_zero (0 : F)).symm
    ofNat_eq_natCast := fun n => Cx.ext (Semiring.ofNat_eq_natCast n) rfl
    nsmul_eq_natCast_mul := fun n a => rfl
    neg_add_cancel := fun a => by parts
    sub_eq_add_neg := fun a b => by parts
    neg_zsmul := fun n a => by
      have c : ((-n : Int) : F) = -(n : F) := Ring.intCast_neg n
      have e : ((-n : Int) : Cx F) = -(n : Cx F) :=
        Cx.ext c (by show (0 : F) = -0; grind)
      show ((-n : Int) : Cx F) * a = -((n : Cx F) * a)
      rw [e]; parts
    zsmul_natCast_eq_nsmul := fun n a =>
      congrArg (· * a) (Cx.ext (Ring.intCast_natCast n) rfl : (((n : Nat) : Int) : Cx F) = ((n : Nat) : Cx F))
    intCast_ofNat := fun n => Cx.ext (Ring.intCast_ofNat n) rfl
    intCast_neg := fun n => Cx.ext (Ring.intCast_neg n) (by show (0 : F) = -0; grind) }

theorem real_add (a b : F) : real (a + b) = real a + real b := by parts
theorem real_mul (a b : F) : real (a * b) = real a * real b := by parts
theorem far_mul (a b : Cx F) : far (a * b) = far a * far b := by simp only [far, mul_re, mul_im]; grind
end ring
end Cx
end plane

/-! ## Facts of an ordered field -/

section order
variable {F : Type} [Field F] [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]

theorem square_pos (a : F) (h : a ≠ 0) : 0 < a ^ 2 := by
  rcases Std.IsLinearPreorder.le_total 0 a with s | s
  · have p : 0 < a := by grind
    have := OrderedRing.mul_pos p p; grind
  · have p : 0 < -a := by grind
    have := OrderedRing.mul_pos p p; grind

theorem square_nonneg (a : F) : 0 ≤ a ^ 2 := by
  by_cases h : a = 0
  · subst h; grind
  · exact Std.le_of_lt (square_pos a h)

theorem squares_zero (a b : F) (h : a ^ 2 + b ^ 2 = 0) : a = 0 := by
  by_cases z : a = 0
  · exact z
  · have := square_pos a z; have := square_nonneg b; grind

theorem inverse_pos (a : F) (h : 0 < a) : 0 < a⁻¹ := by
  rcases Std.IsLinearPreorder.le_total 0 a⁻¹ with s | s
  · grind
  · have h' : 0 ≤ -a⁻¹ := by grind
    have := OrderedRing.mul_nonneg (Std.le_of_lt h) h'
    have := OrderedRing.zero_lt_one (R := F)
    grind

omit [Std.LawfulOrderLT F] in
theorem power_pos (a : F) (n : Nat) (h : 0 < a) : 0 < a ^ n := by
  induction n with
  | zero => rw [Semiring.pow_zero]; exact OrderedRing.zero_lt_one
  | succ n ih => rw [Semiring.pow_succ]; exact OrderedRing.mul_pos ih h

/-- Only zero lies at the distance zero. -/
theorem Cx.far_zero (a : Cx F) (h : a.far = 0) : a = 0 := by
  simp only [Cx.far] at h
  exact Cx.ext (squares_zero _ _ h) (squares_zero _ a.re (by grind))

/-- A product in the plane is zero only when one of the two is. -/
theorem Cx.no_product (a b : Cx F) (h : a * b = 0) : a = 0 ∨ b = 0 := by
  have f := congrArg Cx.far h
  have z : Cx.far (0 : Cx F) = 0 := by simp only [Cx.far, Cx.zero_re, Cx.zero_im]; grind
  rw [Cx.far_mul, z] at f
  have : a.far = 0 ∨ b.far = 0 := by grind
  exact this.imp (Cx.far_zero a) (Cx.far_zero b)

theorem Cx.no_power (a : Cx F) (n : Nat) (h : a ≠ 0) : a ^ n ≠ 0 := by
  induction n with
  | zero =>
    rw [Semiring.pow_zero]; intro z
    have := congrArg Cx.re z; simp only [Cx.one_re, Cx.zero_re] at this
    exact Field.zero_ne_one this.symm
  | succ n ih => rw [Semiring.pow_succ]; intro z; exact (Cx.no_product _ _ z).elim ih h

end order

/-! ## A polynomial with all its zeros known is the product over them -/

section poly
variable {K : Type} [CommRing K]

/-- `f` is a polynomial of degree at most `d` with the coefficient `a` at the power `d`. -/
inductive Poly : Nat → K → (K → K) → Prop
  | const (a : K) : Poly 0 a (fun _ => a)
  | more {d : Nat} {a : K} {f : K → K} (c : K) (p : Poly d a f) : Poly (d + 1) a (fun x => x * f x + c)

namespace Poly

theorem same {d : Nat} {a b : K} {f g : K → K} (p : Poly d a f) (l : a = b) (e : ∀ x, f x = g x) : Poly d b g := by
  have : f = g := funext e
  subst this; subst l; exact p

theorem scaled {d : Nat} {a : K} {f : K → K} (p : Poly d a f) (c : K) : Poly d (c * a) (fun x => c * f x) := by
  induction p with
  | const a => exact const (c * a)
  | more e p ih => exact (more (c * e) ih).same rfl fun x => by grind

theorem sum {d : Nat} {a b : K} {f g : K → K} (p : Poly d a f) (q : Poly d b g) :
    Poly d (a + b) (fun x => f x + g x) := by
  induction p generalizing b g with
  | const a => cases q with
    | const b => exact const (a + b)
  | more c p ih => cases q with
    | more e q => exact (more (c + e) (ih q)).same rfl fun x => by grind

theorem wider {d : Nat} {a : K} {f : K → K} (p : Poly d a f) : Poly (d + 1) 0 f := by
  induction p with
  | const a => exact (more a (const 0)).same rfl fun x => by grind
  | more c p ih => exact more c ih

theorem widest {d : Nat} {a : K} {f : K → K} (p : Poly d a f) (e : Nat) : Poly (d + 1 + e) 0 f := by
  induction e with
  | zero => exact p.wider
  | succ e ih => exact ih.wider

theorem lifted {d : Nat} {a : K} {f : K → K} (p : Poly (d + 1) a f) (c : K) : Poly (d + 1) a (fun x => f x + c) := by
  cases p with
  | more e p => exact (more (e + c) p).same rfl fun x => by grind

theorem times {d e : Nat} {a b : K} {f g : K → K} (p : Poly d a f) (q : Poly e b g) :
    Poly (d + e) (a * b) (fun x => f x * g x) := by
  induction p with
  | const a => rw [Nat.zero_add]; exact q.scaled a
  | @more d a f c p ih =>
    have one := more 0 ih
    have two := (q.scaled c).widest d
    rw [show e + 1 + d = d + e + 1 by omega] at two
    rw [show d + 1 + e = d + e + 1 by omega]
    exact (one.sum two).same (by grind) fun x => by grind

theorem power (n : Nat) : Poly n (1 : K) (fun x => x ^ n) := by
  induction n with
  | zero => exact (const 1).same rfl fun x => (Semiring.pow_zero x).symm
  | succ n ih => exact (more 0 ih).same rfl fun x => by rw [Semiring.pow_succ]; grind

/-- Divided by `x - r`, a polynomial leaves its own value at `r`. -/
theorem divided {d : Nat} {a : K} {f : K → K} (p : Poly (d + 1) a f) (r : K) :
    ∃ g, Poly d a g ∧ ∀ x, f x = (x - r) * g x + f r := by
  induction d generalizing f with
  | zero => cases p with
    | more c p => cases p with
      | const => exact ⟨_, const a, fun x => by grind⟩
  | succ d ih => cases p with
    | more c p =>
      rename_i h
      obtain ⟨g, q, e⟩ := ih p
      exact ⟨_, more (h r) q, fun x => by have := e x; grind⟩

/-- The product of `x - r` over the list. -/
def over (rs : List K) (x : K) : K := rs.foldr (fun r v => (x - r) * v) 1

theorem over_append (rs qs : List K) (x : K) : over (rs ++ qs) x = over rs x * over qs x := by
  induction rs with
  | nil => simp only [List.nil_append, over, List.foldr_nil]; grind
  | cons r rs ih => simp only [over, List.cons_append, List.foldr_cons] at *; rw [ih]; grind

/-- As many different zeros as the degree: the polynomial is its first coefficient times the product. -/
theorem factored (whole : ∀ a b : K, a * b = 0 → a = 0 ∨ b = 0) (rs : List K) {d : Nat} {a : K} {f : K → K}
    (p : Poly d a f) (count : rs.length = d) (apart : rs.Pairwise (· ≠ ·)) (zeros : ∀ r ∈ rs, f r = 0) (x : K) :
    f x = a * over rs x := by
  induction rs generalizing d f with
  | nil =>
    subst count; cases p with
    | const => simp only [over, List.foldr_nil]; grind
  | cons r rs ih =>
    subst count
    obtain ⟨g, q, e⟩ := divided (d := rs.length) p r
    have z := zeros r (by simp)
    have rest : ∀ s ∈ rs, g s = 0 := by
      intro s hs
      have h := e s
      rw [zeros s (by simp [hs]), z] at h
      rcases whole (s - r) (g s) (by grind) with h | h
      · exact absurd (by grind) ((List.pairwise_cons.mp apart).1 s hs)
      · exact h
    have := ih q rfl (List.pairwise_cons.mp apart).2 rest
    rw [e x, z, this]; simp only [over, List.foldr_cons]; grind

end Poly
end poly

/-! ## A chain of sections, as the script runs it -/

section chain
variable {R : Type} [CommRing R]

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

/-- One sample `v` through all sections: the numbers kept afterwards, and what comes out of the last one. -/
def through : List (Section R) → List (R × R) → R → List (R × R) × R
  | s :: ss, (p, q) :: ks, v =>
    let y := s.b0 * v + p
    let rest := through ss ks y
    ((s.b1 * v - s.a1 * y + q, s.b2 * v - s.a2 * y) :: rest.1, rest.2)
  | _, ks, v => (ks, v)

/-- The script's loop over the samples. -/
def play (ss : List (Section R)) : List (R × R) → List R → List R
  | _, [] => []
  | ks, v :: vs => (through ss ks v).2 :: play ss (through ss ks v).1 vs

def run (ss : List (Section R)) (samples : List R) : List R := play ss (ss.map fun _ => (0, 0)) samples

/-- One section after another, each over the whole signal. -/
def chain : List (Section R) → (Nat → R) → Nat → R
  | [], x => x
  | s :: ss, x => chain ss (output s x)

/-- The numbers every section keeps before sample `n`. -/
def keeps : List (Section R) → (Nat → R) → Nat → List (R × R)
  | [], _, _ => []
  | s :: ss, x, n => kept s x n :: keeps ss (output s x) n

theorem through_keeps (ss : List (Section R)) (x : Nat → R) (n : Nat) :
    through ss (keeps ss x n) (x n) = (keeps ss x (n + 1), chain ss x n) := by
  induction ss generalizing x with
  | nil => rfl
  | cons s ss ih =>
    have y : s.b0 * x n + (kept s x n).1 = output s x n := forms_agree s x n
    simp only [keeps, through, chain, y, ih, kept]

/-- Sample by sample through all sections, as the script goes, gives what every section in turn gives over the
whole signal by its own equation. -/
theorem run_is_chain (ss : List (Section R)) (samples : List R) (x : Nat → R)
    (hx : ∀ n (h : n < samples.length), x n = samples[n]) :
    run ss samples = (List.range samples.length).map (chain ss x) := by
  have go : ∀ (vs : List R) (n : Nat), (∀ i (h : i < vs.length), x (n + i) = vs[i]) →
      play ss (keeps ss x n) vs = (List.range vs.length).map fun i => chain ss x (n + i) := by
    intro vs
    induction vs with
    | nil => intros; rfl
    | cons v vs ih =>
      intro n h
      have h0 : x n = v := h 0 (by simp)
      have r := through_keeps ss x n
      rw [h0] at r
      simp only [play, r, List.length_cons, List.range_succ_eq_map, List.map_cons, List.map_map, Nat.add_zero]
      congr 1
      rw [ih (n + 1) fun i hi => by have := h (i + 1) (by simpa using hi); simpa [Nat.add_assoc, Nat.add_comm 1 i] using this]
      congr 1; funext i; simp only [Function.comp, Nat.succ_eq_add_one]; congr 1; omega
  have start : ∀ (ss : List (Section R)) (x : Nat → R), (ss.map fun _ => ((0, 0) : R × R)) = keeps ss x 0 := by
    intro ss
    induction ss with
    | nil => intro x; rfl
    | cons s ss ih => intro x; simp only [List.map_cons, keeps, kept, ← ih (output s x)]
  rw [run, start ss x, go samples 0 (by simpa using hx)]; simp only [Nat.zero_add]

end chain

/-! ## What a section does to a tone -/

section rule
variable {F : Type} [CommRing F]
open Cx

/-- The polynomial above the line of a section, where `q` is the delay of one sample. -/
def Section.above (s : Section F) (q : Cx F) : Cx F := real s.b0 + real s.b1 * q + real s.b2 * q ^ 2

/-- And the one below it. -/
def Section.below (s : Section F) (q : Cx F) : Cx F := 1 + real s.a1 * q + real s.a2 * q ^ 2

/-- A tone turns by the same `z` from sample to sample. When `h` is what the section makes of it, the real signal
`h z ^ n` satisfies the section's equation for the tone `z ^ n`, at every sample that has two before it. -/
theorem tone_answered (s : Section F) (z q h : Cx F) (hz : z * q = 1) (hh : h * s.below q = s.above q) (n : Nat) :
    let x := fun n : Nat => (z ^ n).re
    let y := fun n : Nat => (h * z ^ n).re
    y (n + 2) = s.b0 * x (n + 2) + s.b1 * x (n + 1) + s.b2 * x n - s.a1 * y (n + 1) - s.a2 * y n := by
  have e : h * z ^ (n + 2) = real s.b0 * z ^ (n + 2) + real s.b1 * z ^ (n + 1) + real s.b2 * z ^ n
      - real s.a1 * (h * z ^ (n + 1)) - real s.a2 * (h * z ^ n) := by
    simp only [Section.above, Section.below] at hh
    have two : z ^ (n + 2) = z ^ n * z ^ 2 := Semiring.pow_add ..
    have one : z ^ (n + 1) = z ^ n * z := Semiring.pow_succ ..
    rw [two, one]
    generalize z ^ n = u
    have k : h * (z ^ 2 + real s.a1 * z + real s.a2) = real s.b0 * z ^ 2 + real s.b1 * z + real s.b2 := by
      have a : z ^ 2 * (h * (1 + real s.a1 * q + real s.a2 * q ^ 2))
          = h * (z ^ 2 + real s.a1 * z * (z * q) + real s.a2 * (z * q) ^ 2) := by grind
      have b : z ^ 2 * (real s.b0 + real s.b1 * q + real s.b2 * q ^ 2)
          = real s.b0 * z ^ 2 + real s.b1 * z * (z * q) + real s.b2 * (z * q) ^ 2 := by grind
      rw [hh, b, hz] at a; grind
    grind
  have r := congrArg Cx.re e
  simp only [add_re, sub_re, mul_re, real_re, real_im] at r
  simp only [mul_re]; grind

end rule

section tones
variable {F : Type} [Field F] [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]
open Cx

/-- One sample's delay of the tone whose half angle between samples has the tangent `t`. -/
def tone (t : F) : Cx F := ⟨(1 - t ^ 2) / (1 + t ^ 2), -(2 * t) / (1 + t ^ 2)⟩

theorem one_more (t : F) : 0 < 1 + t ^ 2 := by
  have := square_nonneg t; have := OrderedRing.zero_lt_one (R := F); grind

theorem tone_far (t : F) : far (tone t) = 1 := by
  have := one_more t
  simp only [far, tone]; grind

/-- By how much a chain changes the square of a tone's strength. -/
def strength (ss : List (Section F)) (t : F) : F :=
  ss.foldr (fun s v => far (s.above (tone t)) / far (s.below (tone t)) * v) 1

/-- A section by what it is made of: `S`, `D` and `L` stand at the powers 2, 1 and 0 of `s` below the line, `N` and
`L` at 2 and 0 above it, and `s` is `(1 - q) / (1 + q)` or, for a high-pass, that turned over. -/
def pair (high : Bool) (S D L N : F) : Section F :=
  let a0 := S + D + L
  let turn : F := if high then -2 else 2
  ⟨(L + N) / a0, turn * (L - N) / a0, (L + N) / a0, turn * (L - S) / a0, (S - D + L) / a0⟩

/-- And a section of first order, for a pole at `-v`. -/
def lone (high : Bool) (k v : F) : Section F :=
  if high then ⟨v / (v + k), -v / (v + k), 0, (k - v) / (v + k), 0⟩
  else ⟨v * k / (1 + v * k), v * k / (1 + v * k), 0, (v * k - 1) / (1 + v * k), 0⟩

/-- Two fractions are one when both parts are the same multiple. -/
theorem same_part (a b c d m : F) (hm : m ≠ 0) (ha : a = m * c) (hb : b = m * d) : a / b = c / d := by
  subst ha; subst hb
  by_cases h : d = 0
  · subst h; grind
  · grind

theorem pair_strength (high : Bool) (S D L N t : F) (h : S + D + L ≠ 0) :
    far ((pair high S D L N).above (tone t)) / far ((pair high S D L N).below (tone t))
      = if high then (N - L * t ^ 2) ^ 2 / ((S - L * t ^ 2) ^ 2 + (D * t) ^ 2)
        else (L - N * t ^ 2) ^ 2 / ((L - S * t ^ 2) ^ 2 + (D * t) ^ 2) := by
  have o := one_more t
  have m : 16 * ((1 + t ^ 2)⁻¹ ^ 2 * (S + D + L)⁻¹ ^ 2) ≠ 0 := by
    have := inverse_pos _ o
    have : (S + D + L)⁻¹ ≠ 0 := by grind
    have := OrderedRing.zero_lt_one (R := F)
    grind
  have i : (1 + t ^ 2) * (1 + t ^ 2)⁻¹ = 1 := by grind
  have j : (S + D + L) * (S + D + L)⁻¹ = 1 := by grind
  cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false] <;> apply same_part _ _ _ _ _ m <;>
    simp only [far, Section.above, Section.below, pair, tone, Semiring.pow_two, Bool.false_eq_true, ite_true, ite_false,
      add_re, add_im, mul_re, mul_im, one_re, one_im, real_re, real_im, Field.div_eq_mul_inv] at i j ⊢ <;>
    generalize (1 + t * t)⁻¹ = T at * <;> generalize (S + D + L)⁻¹ = A at * <;> grind

theorem lone_strength (high : Bool) (k v t : F) (hk : 0 < k) (hv : 0 < v) :
    far ((lone high k v).above (tone t)) / far ((lone high k v).below (tone t))
      = if high then (v * t) ^ 2 / ((v * t) ^ 2 + k ^ 2) else (v * k) ^ 2 / ((v * k) ^ 2 + t ^ 2) := by
  have o := one_more t
  have vk := OrderedRing.mul_pos hv hk
  have := OrderedRing.zero_lt_one (R := F)
  have i : (1 + t ^ 2) * (1 + t ^ 2)⁻¹ = 1 := by grind
  have ip := inverse_pos _ o
  cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false]
  · have ap := inverse_pos (1 + v * k) (by grind)
    have j : (1 + v * k) * (1 + v * k)⁻¹ = 1 := by grind
    apply same_part _ _ _ _ (4 * ((1 + t ^ 2)⁻¹ * (1 + v * k)⁻¹ ^ 2)) (by grind) <;>
    simp only [far, Section.above, Section.below, lone, tone, Semiring.pow_two, Bool.false_eq_true, ite_false,
      add_re, add_im, mul_re, mul_im, one_re, one_im, real_re, real_im, Field.div_eq_mul_inv] at i j ⊢ <;>
    generalize (1 + t * t)⁻¹ = T at * <;> generalize (1 + v * k)⁻¹ = A at * <;> grind
  · have ap := inverse_pos (v + k) (by grind)
    have j : (v + k) * (v + k)⁻¹ = 1 := by grind
    apply same_part _ _ _ _ (4 * ((1 + t ^ 2)⁻¹ * (v + k)⁻¹ ^ 2)) (by grind) <;>
    simp only [far, Section.above, Section.below, lone, tone, Semiring.pow_two, ite_true,
      add_re, add_im, mul_re, mul_im, one_re, one_im, real_re, real_im, Field.div_eq_mul_inv] at i j ⊢ <;>
    generalize (1 + t * t)⁻¹ = T at * <;> generalize (v + k)⁻¹ = A at * <;> grind

/-- A place within the unit circle or on it, other than -1, is `(1 - s) / (1 + s)` for an `s` that is not to the left. -/
theorem inside_is_right (q : Cx F) (hq : q ≠ -1) (inside : far q ≤ 1) :
    ∃ s : Cx F, s * (1 + q) = 1 - q ∧ 0 ≤ s.re := by
  have d : 0 < (1 + q.re) ^ 2 + q.im ^ 2 := by
    have a := square_nonneg (1 + q.re)
    have b := square_nonneg q.im
    by_cases z : (1 + q.re) ^ 2 + q.im ^ 2 = 0
    · exfalso; apply hq
      have : (1 + q).far = 0 := by simp only [far, add_re, add_im, one_re, one_im]; grind
      have := far_zero _ this; grind
    · grind
  refine ⟨⟨(1 - q.re ^ 2 - q.im ^ 2) / ((1 + q.re) ^ 2 + q.im ^ 2), -(2 * q.im) / ((1 + q.re) ^ 2 + q.im ^ 2)⟩, ?_, ?_⟩
  · ext <;> simp only [mul_re, mul_im, add_re, add_im, sub_re, sub_im, one_re, one_im] <;> grind
  · simp only [far] at inside
    show 0 ≤ (1 - q.re ^ 2 - q.im ^ 2) / ((1 + q.re) ^ 2 + q.im ^ 2)
    generalize (1 + q.re) ^ 2 + q.im ^ 2 = w at *
    rw [Field.div_eq_mul_inv]
    exact OrderedRing.mul_nonneg (by grind) (Std.le_of_lt (inverse_pos w d))

/-- With all three numbers below the line above zero, `S s² + D s + L` is not zero for an `s` that is not to the left. -/
theorem no_zero_right (S D L : F) (hS : 0 ≤ S) (hD : 0 < D) (hL : 0 < L) (s : Cx F) (right : 0 ≤ s.re)
    (z : real S * s ^ 2 + real D * s + real L = 0) : False := by
  have re := congrArg Cx.re z
  have im := congrArg Cx.im z
  simp only [Semiring.pow_two, add_re, add_im, mul_re, mul_im, real_re, real_im, zero_re, zero_im] at re im
  have a := OrderedRing.mul_nonneg hS right
  have b := OrderedRing.mul_nonneg a right
  have c := OrderedRing.mul_nonneg (Std.le_of_lt hD) right
  have : s.im * (2 * (S * s.re) + D) = 0 := by grind
  have : s.im = 0 := by
    have : 2 * (S * s.re) + D ≠ 0 := by grind
    grind
  clear z im
  rw [this] at re
  grind

/-- Every pole of such a section lies inside the unit circle: a zero `q` of the polynomial below the line lies
outside, and the pole is one over it. -/
theorem pair_stable (high : Bool) (S D L N : F) (hS : 0 < S) (hD : 0 < D) (hL : 0 < L) (q : Cx F)
    (pole : (pair high S D L N).below q = 0) : 1 < far q := by
  have a0 : S + D + L ≠ 0 := by grind
  have all : real S * (if high then 1 + q else 1 - q) ^ 2 + real D * (1 - q ^ 2)
      + real L * (if high then 1 - q else 1 + q) ^ 2 = 0 := by
    have e : real (S + D + L) * (pair high S D L N).below q = real S * (if high then 1 + q else 1 - q) ^ 2
        + real D * (1 - q ^ 2) + real L * (if high then 1 - q else 1 + q) ^ 2 := by
      have j : real (S + D + L) * real (S + D + L)⁻¹ = 1 := by
        rw [← real_mul]; exact Cx.ext (by show (S + D + L) * _ = 1; grind) rfl
      have g (x : F) : real (x / (S + D + L)) = real x * real (S + D + L)⁻¹ := by
        rw [Field.div_eq_mul_inv, real_mul]
      have two : real (2 : F) = 2 := rfl
      have min : real (-2 : F) = -2 := by parts
      have sub (a b : F) : real (a - b) = real a - real b := by parts
      cases high <;> simp only [Section.below, pair, g, Bool.false_eq_true, ite_true, ite_false, real_mul, real_add, sub, two, min]
        at j ⊢ <;> generalize real (S + D + L)⁻¹ = A at * <;> grind
    rw [← e, pole]; grind
  by_cases inside : far q ≤ 1
  · exfalso
    by_cases half : q = -1
    · subst half
      cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false] at all
      · have : real S * 4 = 0 := by grind
        have := congrArg Cx.re this
        have : S * 4 - 0 * 0 = 0 := this
        grind
      · have : real L * 4 = 0 := by grind
        have := congrArg Cx.re this
        have : L * 4 - 0 * 0 = 0 := this
        grind
    · obtain ⟨s, hs, right⟩ := inside_is_right q half inside
      have u : (1 + q) ^ 2 ≠ 0 := no_power _ 2 (by intro h; apply half; grind)
      cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false] at all
      · have : (real S * s ^ 2 + real D * s + real L) * (1 + q) ^ 2 = 0 := by rw [← hs] at all; grind
        exact no_zero_right S D L (Std.le_of_lt hS) hD hL s right ((no_product _ _ this).resolve_right u)
      · have : (real L * s ^ 2 + real D * s + real S) * (1 + q) ^ 2 = 0 := by rw [← hs] at all; grind
        exact no_zero_right L D S (Std.le_of_lt hL) hD hS s right ((no_product _ _ this).resolve_right u)
  · grind

theorem lone_stable (high : Bool) (k v : F) (hk : 0 < k) (hv : 0 < v) (q : Cx F)
    (pole : (lone high k v).below q = 0) : 1 < far q := by
  have vk := OrderedRing.mul_pos hv hk
  have := OrderedRing.zero_lt_one (R := F)
  have re := congrArg Cx.re pole
  have im := congrArg Cx.im pole
  -- the only zero is real, and it is `(1 + v k) / (1 - v k)` or `(v + k) / (v - k)`
  have key (a b : F) (ha : 0 < a) (hb : 0 < b) (h1 : 1 + (b - a) / (a + b) * q.re = 0)
      (h2 : (b - a) / (a + b) * q.im = 0) : 1 < far q := by
    have ab : 0 < a + b := by grind
    have p := inverse_pos _ ab
    have e : (a - b) * q.re = a + b := by grind
    have i : q.im = 0 := by
      have : (b - a) / (a + b) ≠ 0 := by grind
      grind
    have f : (a - b) ^ 2 * far q = (a + b) ^ 2 := by simp only [far, i]; grind
    have g : (a - b) ^ 2 * (far q - 1) = 4 * (a * b) := by grind
    have m := OrderedRing.mul_pos ha hb
    have s := square_nonneg (a - b)
    by_cases inside : far q ≤ 1
    · have := OrderedRing.mul_nonneg s (show 0 ≤ 1 - far q by grind); grind
    · grind
  cases high <;> simp only [Section.below, lone, Semiring.pow_two, Bool.false_eq_true, ite_true, ite_false, add_re, add_im,
    mul_re, mul_im, one_re, one_im, real_re, real_im, zero_re, zero_im] at re im
  · exact key 1 (v * k) this vk (by grind) (by grind)
  · exact key v k hv hk (by grind) (by grind)

end tones

/-! ## A quarter turn in equal parts -/

section turns
variable {F : Type} [Field F] [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]
open Cx

/-- `u` is the cosine and the sine of a quarter turn over `n`: a turn of size one, upwards, whose `n`-th power stands
straight up and no earlier one leans over. Then the parts of `u ^ j` are the cosine and the sine of `j` such angles. -/
structure Quarter (n : Nat) (u : Cx F) : Prop where
  size : far u = 1
  up : 0 < u.im
  right : ∀ j, j < n → 0 < (u ^ j).re
  straight : (u ^ n).re = 0

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem turned_far (u : Cx F) (h : far u = 1) (j : Nat) : far (u ^ j) = 1 := by
  induction j with
  | zero => rw [Semiring.pow_zero]; simp only [far, one_re, one_im]; grind
  | succ j ih => rw [Semiring.pow_succ, far_mul, ih, h]; grind

variable {n : Nat} {u : Cx F}

theorem rises (hu : Quarter n u) (j : Nat) (hj : j < n) : 0 < (u ^ (j + 1)).im := by
  induction j with
  | zero => rw [Semiring.pow_succ, Semiring.pow_zero]; simp only [mul_im, one_re, one_im]; have := hu.up; grind
  | succ j ih =>
    have a := OrderedRing.mul_pos (hu.right (j + 1) hj) hu.up
    have c : 0 < u.re := by have := hu.right 1 (by omega); rwa [Semiring.pow_one] at this
    have b := OrderedRing.mul_pos (ih (by omega)) c
    rw [Semiring.pow_succ, mul_im]; grind

/-- The cosines go down, so no two are the same. -/
theorem falls (hu : Quarter n u) (j m : Nat) (h : j + (m + 1) ≤ n) : (u ^ (j + (m + 1))).re < (u ^ j).re := by
  have a := hu.right j (by omega)
  have b := rises hu m (by omega)
  have c : 0 ≤ (u ^ j).im := by
    cases j with
    | zero => rw [Semiring.pow_zero]; simp only [one_im]; grind
    | succ j => exact Std.le_of_lt (rises hu j (by omega))
  have d := turned_far u hu.size (m + 1)
  have e : (u ^ (m + 1)).re < 1 := by
    simp only [far] at d
    have s := square_pos (u ^ (m + 1)).im (by grind)
    generalize (u ^ (m + 1)).re = x at *
    by_cases g : 1 ≤ x
    · have := OrderedRing.mul_nonneg (show 0 ≤ x - 1 by grind) (show 0 ≤ x + 1 by have := OrderedRing.zero_lt_one (R := F); grind)
      grind
    · grind
  have f := OrderedRing.mul_pos a (show 0 < 1 - (u ^ (m + 1)).re by grind)
  have g := OrderedRing.mul_nonneg c (Std.le_of_lt b)
  rw [Semiring.pow_add, mul_re]; grind

theorem top (hu : Quarter n u) (some : 0 < n) : u ^ n = ⟨0, 1⟩ := by
  obtain ⟨m, rfl⟩ : ∃ m, n = m + 1 := ⟨n - 1, by omega⟩
  have a := rises hu m (by omega)
  have b := turned_far u hu.size (m + 1)
  have c := hu.straight
  simp only [far, c] at b
  have := OrderedRing.zero_lt_one (R := F)
  have : (u ^ (m + 1)).im = 1 := by
    generalize (u ^ (m + 1)).im = y at *
    have p : (y - 1) * (y + 1) = 0 := by grind
    have q : y + 1 ≠ 0 := by grind
    grind
  exact Cx.ext c this

/-- The odd multiples of the angle that the script takes for its pairs, in its order: the pair farthest from the axis
first. -/
def odds (n : Nat) : List Nat := (List.range (n / 2)).map fun back => 2 * (n / 2 - 1 - back) + 1

theorem odds_within (j : Nat) (h : j ∈ odds n) : j < n ∧ ∃ i, j = 2 * i + 1 := by
  simp only [odds, List.mem_map, List.mem_range] at h
  obtain ⟨back, hb, rfl⟩ := h
  exact ⟨by omega, _, rfl⟩

/-- The four places `± V cos j, ± v sin j`. -/
def four (V v : F) (u : Cx F) (j : Nat) : List (Cx F) :=
  [⟨V * (u ^ j).re, v * (u ^ j).im⟩, ⟨V * (u ^ j).re, -(v * (u ^ j).im)⟩,
    ⟨-(V * (u ^ j).re), v * (u ^ j).im⟩, ⟨-(V * (u ^ j).re), -(v * (u ^ j).im)⟩]

/-- All places: the four of every pair, and for an odd order the two on the axis. -/
def places (n : Nat) (V v : F) (u : Cx F) : List (Cx F) :=
  (if n % 2 = 1 then [⟨0, v⟩, ⟨0, -v⟩] else []) ++ (odds n).flatMap (four V v u)

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem places_count (V v : F) (u : Cx F) : (places n V v u).length = 2 * n := by
  have all (js : List Nat) : (js.flatMap (four V v u)).length = 4 * js.length := by
    induction js with
    | nil => rfl
    | cons j js ih => simp only [List.flatMap_cons, List.length_append, ih, four, List.length_cons, List.length_nil]; omega
  simp only [places, List.length_append, all, odds, List.length_map, List.length_range]
  split <;> simp only [List.length_cons, List.length_nil] <;> omega

theorem places_apart (hu : Quarter n u) (V v : F) (hV : 0 < V) (hv : 0 < v) : (places n V v u).Pairwise (· ≠ ·) := by
  have re {a b : Cx F} (h : a.re ≠ b.re) : a ≠ b := fun e => h (congrArg Cx.re e)
  have im {a b : Cx F} (h : a.im ≠ b.im) : a ≠ b := fun e => h (congrArg Cx.im e)
  have inner : ∀ j ∈ odds n, 0 < V * (u ^ j).re ∧ 0 < v * (u ^ j).im := by
    intro j hj
    obtain ⟨l, i, rfl⟩ := odds_within j hj
    exact ⟨OrderedRing.mul_pos hV (hu.right _ l), OrderedRing.mul_pos hv (rises hu _ (by omega))⟩
  have lean : ∀ j k, j < k → k < n → V * (u ^ k).re < V * (u ^ j).re := by
    intro j k h l
    have := falls hu j (k - j - 1) (by omega)
    rw [show j + (k - j - 1 + 1) = k by omega] at this
    exact OrderedRing.mul_lt_mul_of_pos_left this hV
  have between : ∀ j ∈ odds n, ∀ k ∈ odds n, j ≠ k → ∀ a ∈ four V v u j, ∀ b ∈ four V v u k, a ≠ b := by
    intro j hj k hk ne a ha b hb
    have pj := (inner j hj).1
    have pk := (inner k hk).1
    have d : V * (u ^ j).re ≠ V * (u ^ k).re := by
      rcases Nat.lt_or_gt_of_ne ne with h | h
      · have := lean j k h (odds_within k hk).1; grind
      · have := lean k j h (odds_within j hj).1; grind
    simp only [four, List.mem_cons, List.not_mem_nil, or_false] at ha hb
    generalize V * (u ^ j).re = x at *
    generalize V * (u ^ k).re = y at *
    apply re
    rcases ha with rfl | rfl | rfl | rfl <;> rcases hb with rfl | rfl | rfl | rfl <;> dsimp only <;> grind
  have order : (odds n).Pairwise (· ≠ ·) := by
    simp only [odds, List.pairwise_map]
    exact List.pairwise_lt_range.imp_of_mem fun ha hb h => by
      simp only [List.mem_range] at ha hb; omega
  simp only [places, List.pairwise_append, List.pairwise_flatMap]
  refine ⟨?_, ⟨?_, ?_⟩, ?_⟩
  · split
    · simp only [List.pairwise_cons, List.mem_cons, List.not_mem_nil, or_false, forall_eq, false_implies, implies_true,
        List.Pairwise.nil, and_true]
      apply im; dsimp only; grind
    · exact List.Pairwise.nil
  · intro j hj
    have ⟨p, q⟩ := inner j hj
    simp only [four]
    generalize V * (u ^ j).re = x at *
    generalize v * (u ^ j).im = y at *
    simp only [List.pairwise_cons, List.mem_cons, List.not_mem_nil, or_false, forall_eq_or_imp, forall_eq, false_implies,
      implies_true, List.Pairwise.nil, and_true]
    refine ⟨⟨im ?_, re ?_, re ?_⟩, ⟨re ?_, re ?_⟩, im ?_⟩ <;> dsimp only <;> grind
  · exact order.imp_of_mem fun ha hb h => between _ ha _ hb h
  · intro a ha b hb
    obtain ⟨j, hj, hb⟩ := List.mem_flatMap.mp hb
    have p := (inner j hj).1
    split at ha
    · simp only [List.mem_cons, List.not_mem_nil, or_false] at ha
      simp only [four, List.mem_cons, List.not_mem_nil, or_false] at hb
      generalize V * (u ^ j).re = x at *
      apply re
      rcases ha with rfl | rfl <;> rcases hb with rfl | rfl | rfl | rfl <;> dsimp only <;> grind
    · simp at ha

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem pow_pow (a : Cx F) (m k : Nat) : (a ^ m) ^ k = a ^ (m * k) := by
  induction k with
  | zero => simp only [Nat.mul_zero, Semiring.pow_zero]
  | succ k ih => rw [Semiring.pow_succ, ih, ← Semiring.pow_add, Nat.mul_succ]

/-- What every place is: `p` of size one with its mirror image, whose `n`-th powers stand straight up and down. -/
theorem places_are (hu : Quarter n u) (some : 0 < n) (V v : F) (x : Cx F) (hx : x ∈ places n V v u) :
    ∃ p : Cx F, x = ⟨V * p.re, v * p.im⟩ ∧ p * ⟨p.re, -p.im⟩ = 1 ∧ p ^ n + (⟨p.re, -p.im⟩ : Cx F) ^ n = 0 := by
  have top := top hu some
  -- the mirror image of a power is the power of the mirror image
  have mirror (a : Cx F) (m : Nat) : (⟨a.re, -a.im⟩ : Cx F) ^ m = ⟨(a ^ m).re, -(a ^ m).im⟩ := by
    induction m with
    | zero => rw [Semiring.pow_zero, Semiring.pow_zero]; ext <;> simp only [one_re, one_im]; grind
    | succ m ih => rw [Semiring.pow_succ, Semiring.pow_succ, ih]; ext <;> simp only [mul_re, mul_im] <;> grind
  -- the quarter turn to an odd power has no real part
  have odd (i : Nat) : ((⟨0, 1⟩ : Cx F) ^ (2 * i + 1)).re = 0 := by
    have : ((⟨0, 1⟩ : Cx F) ^ (2 * i + 1)).re = 0 ∧ ((⟨0, 1⟩ : Cx F) ^ (2 * i)).im = 0 := by
      induction i with
      | zero =>
        constructor
        · rw [Semiring.pow_succ, Semiring.pow_zero]; simp only [mul_re, one_re, one_im]; grind
        · rw [Semiring.pow_zero]; rfl
      | succ i ih =>
        have e : (⟨0, 1⟩ : Cx F) ^ (2 * (i + 1)) = (⟨0, 1⟩ : Cx F) ^ (2 * i + 1) * ⟨0, 1⟩ := by
          rw [← Semiring.pow_succ]; rfl
        have r : ((⟨0, 1⟩ : Cx F) ^ (2 * (i + 1))).im = 0 := by rw [e]; simp only [mul_im, ih.1]; grind
        refine ⟨?_, r⟩
        rw [Semiring.pow_succ, mul_re, r]; grind
    exact this.1
  have straight (j : Nat) (h : ∃ i, j = 2 * i + 1) : ((u ^ j) ^ n).re = 0 := by
    obtain ⟨i, rfl⟩ := h
    rw [pow_pow, Nat.mul_comm, ← pow_pow, top]; exact odd i
  -- the four signs
  have signs (j : Nat) (h : ∃ i, j = 2 * i + 1) (p : Cx F)
      (hp : p = u ^ j ∨ p = ⟨(u ^ j).re, -(u ^ j).im⟩ ∨ p = -⟨(u ^ j).re, -(u ^ j).im⟩ ∨ p = -(u ^ j)) :
      p * ⟨p.re, -p.im⟩ = 1 ∧ p ^ n + (⟨p.re, -p.im⟩ : Cx F) ^ n = 0 := by
    have size : (u ^ j).re ^ 2 + (u ^ j).im ^ 2 = 1 := turned_far u hu.size j
    have s := straight j h
    have half : (p ^ n).re = 0 := by
      have neg (a : Cx F) : -a = (-1) * a := by grind
      have one (m : Nat) : ((-1 : Cx F) ^ m).im = 0 := by
        induction m with
        | zero => rfl
        | succ m ih => rw [Semiring.pow_succ, mul_im, ih, neg_im, neg_re, one_im]; grind
      rcases hp with rfl | rfl | rfl | rfl
      · exact s
      · rw [mirror]; exact s
      · rw [neg, CommSemiring.mul_pow, mirror, mul_re, one]; dsimp only; rw [s]; grind
      · rw [neg, CommSemiring.mul_pow, mul_re, one, s]; grind
    constructor
    · rcases hp with rfl | rfl | rfl | rfl <;> ext <;> simp only [mul_re, mul_im, neg_re, neg_im, one_re, one_im] <;> grind
    · rw [mirror]; ext <;> simp only [add_re, add_im, zero_re, zero_im, half] <;> grind
  simp only [places, List.mem_append, List.mem_flatMap] at hx
  rcases hx with hx | ⟨j, hj, hx⟩
  · split at hx
    · next odd =>
      have o : ∃ i, n = 2 * i + 1 := ⟨n / 2, by omega⟩
      simp only [List.mem_cons, List.not_mem_nil, or_false] at hx
      rcases hx with rfl | rfl
      · refine ⟨u ^ n, ?_, signs n o _ (.inl rfl)⟩
        rw [top]; ext <;> dsimp only <;> grind
      · refine ⟨-(u ^ n), ?_, signs n o _ (.inr (.inr (.inr rfl)))⟩
        rw [top]; ext <;> simp only [neg_re, neg_im] <;> grind
    · simp at hx
  · have o := (odds_within j hj).2
    simp only [four, List.mem_cons, List.not_mem_nil, or_false] at hx
    rcases hx with rfl | rfl | rfl | rfl
    · exact ⟨u ^ j, rfl, signs j o _ (.inl rfl)⟩
    · refine ⟨⟨(u ^ j).re, -(u ^ j).im⟩, ?_, signs j o _ (.inr (.inl rfl))⟩
      ext <;> dsimp only <;> grind
    · refine ⟨-⟨(u ^ j).re, -(u ^ j).im⟩, ?_, signs j o _ (.inr (.inr (.inl rfl)))⟩
      ext <;> simp only [neg_re, neg_im] <;> grind
    · refine ⟨-(u ^ j), ?_, signs j o _ (.inr (.inr (.inr rfl)))⟩
      ext <;> simp only [neg_re, neg_im] <;> grind

/-- The squared size of `s² + 2 B s + A² + B²` at `s = i w`: a pair of poles at `-B ± i A`. -/
def size (A B w : F) : F := (A ^ 2 + B ^ 2 - w ^ 2) ^ 2 + (2 * B * w) ^ 2

/-- The squared sizes of all that is below the line, at the analog frequency `w`. -/
def sizes (n : Nat) (V v : F) (u : Cx F) (w : F) : F :=
  (if n % 2 = 1 then v ^ 2 + w ^ 2 else 1)
    * (odds n).foldr (fun j p => size (V * (u ^ j).re) (v * (u ^ j).im) w * p) 1

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem over_places (V v : F) (u : Cx F) (w : F) :
    Poly.over (places n V v u) (real w) = real (sizes n V v u w) := by
  have all (js : List Nat) : Poly.over (js.flatMap (four V v u)) (real w)
      = real (js.foldr (fun j p => size (V * (u ^ j).re) (v * (u ^ j).im) w * p) 1) := by
    induction js with
    | nil => rfl
    | cons j js ih =>
      rw [List.flatMap_cons, Poly.over_append, ih, List.foldr_cons, real_mul]; congr 1
      simp only [Poly.over, four, List.foldr_cons, List.foldr_nil, size, Semiring.pow_two]
      ext <;> simp only [mul_re, mul_im, sub_re, sub_im, one_re, one_im, real_re, real_im] <;> grind
  rw [places, Poly.over_append, all, sizes, real_mul]; congr 1
  split
  · simp only [Poly.over, List.foldr_cons, List.foldr_nil, Semiring.pow_two]
    ext <;> simp only [mul_re, mul_im, sub_re, sub_im, one_re, one_im, real_re, real_im] <;> grind
  · rfl

/-- A polynomial of the degree `2 n` that is zero at all places is a number times the sizes. So the sizes at zero over
the sizes at `w` are its value at zero over its value at `w`. -/
theorem sizes_follow (hu : Quarter n u) (V v : F) (hV : 0 < V) (hv : 0 < v) (f : Cx F → Cx F) (g : F → F) (b : F)
    (hb : b ≠ 0) (p : Poly (2 * n) (real b) f) (zeros : ∀ x ∈ places n V v u, f x = 0) (on : ∀ w, f (real w) = real (g w))
    (w : F) : sizes n V v u 0 / sizes n V v u w = g 0 / g w := by
  have each (w : F) : g w = b * sizes n V v u w := by
    have := Poly.factored no_product (places n V v u) p (places_count V v u) (places_apart hu V v hV hv) zeros (real w)
    rw [on, over_places, ← real_mul] at this
    exact congrArg Cx.re this
  rw [each 0, each w]
  exact (same_part _ _ _ _ b hb rfl rfl).symm

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem strength_append (a b : List (Section F)) (t : F) : strength (a ++ b) t = strength a t * strength b t := by
  induction a with
  | nil => simp only [List.nil_append, strength, List.foldr_nil]; grind
  | cons s a ih => simp only [strength, List.cons_append, List.foldr_cons] at *; rw [ih]; grind

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
theorem two_fractions (a b c d : F) : a / b * (c / d) = a * c / (b * d) := by
  rw [Field.div_eq_mul_inv, Field.div_eq_mul_inv, Field.div_eq_mul_inv, Field.inv_mul]; grind

omit [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F] in
/-- When every section changes the tone as its poles say, the chain changes it by the sizes at zero over those at `w`. -/
theorem chain_of_sizes (V v : F) (u : Cx F) (t w : F) (one : Section F) (two : Nat → Section F)
    (h1 : n % 2 = 1 → strength [one] t = v ^ 2 / (v ^ 2 + w ^ 2))
    (h2 : ∀ j ∈ odds n, strength [two j] t
      = size (V * (u ^ j).re) (v * (u ^ j).im) 0 / size (V * (u ^ j).re) (v * (u ^ j).im) w) :
    strength ((if n % 2 = 1 then [one] else []) ++ (odds n).map two) t = sizes n V v u 0 / sizes n V v u w := by
  have all (js : List Nat) (h : ∀ j ∈ js, j ∈ odds n) : strength (js.map two) t
      = js.foldr (fun j p => size (V * (u ^ j).re) (v * (u ^ j).im) 0 * p) 1
        / js.foldr (fun j p => size (V * (u ^ j).re) (v * (u ^ j).im) w * p) 1 := by
    induction js with
    | nil => simp only [List.map_nil, strength, List.foldr_nil]; grind
    | cons j js ih =>
      have a : strength ((j :: js).map two) t = strength [two j] t * strength (js.map two) t := strength_append [two j] _ t
      rw [a, ih fun k hk => h k (by simp [hk]), h2 j (h j (by simp)), two_fractions]; rfl
  rw [strength_append, all _ fun _ h => h, sizes, sizes, ← two_fractions]; congr 1
  split
  · next o => rw [h1 o]; congr 1; grind
  · simp only [strength, List.foldr_nil]; grind

end turns

/-! ## The script's design -/

section design
variable {F : Type} [Field F]

/-- The section of first order. -/
def first (high : Bool) (k : F) : Section F :=
  let a0 := 1 + k
  let b := if high then 1 else k
  ⟨b / a0, (if high then -b else b) / a0, 0, (k - 1) / a0, 0⟩

/-- A section of second order with the damping `d`. -/
def second (high : Bool) (k d : F) : Section F :=
  let a0 := 1 + d * k + k * k
  let b := if high then 1 else k * k
  ⟨b / a0, (if high then -2 else 2) * b / a0, b / a0, 2 * (k * k - 1) / a0, (1 - d * k + k * k) / a0⟩

/-- All sections: `n` is the order, `k` the cut-off, and `sin j` the sine of `j` times a quarter turn over `n`. -/
def design (n : Nat) (high : Bool) (k : F) (sin : Nat → F) : List (Section F) :=
  (if n % 2 = 1 then [first high k] else []) ++ (odds n).map fun j => second high k (2 * sin j)

theorem first_is (high : Bool) (k : F) : first high k = lone high k 1 := by
  cases high <;> simp only [first, lone, Bool.false_eq_true, ite_true, ite_false] <;> congr 1 <;> grind

theorem second_is (high : Bool) (k d : F) :
    second high k d = if high then pair true (k * k) (d * k) 1 0 else pair false 1 (d * k) (k * k) 0 := by
  have e : 1 + d * k + k * k = k * k + d * k + 1 := by grind
  cases high <;> simp only [second, pair, Bool.false_eq_true, ite_true, ite_false, e] <;> congr 1 <;> grind

end design

section law
variable {F : Type} [Field F] [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]
open Cx

/-- The law, for every order: a tone goes through the designed chain with the square of its strength divided by
`1 + w ^ (2 n)`, where `w` is the tone over the cut-off, or for a high-pass the cut-off over the tone. -/
theorem designed_power (n : Nat) (some : 0 < n) (u : Cx F) (hu : Quarter n u) (high : Bool) (k t : F) (hk : 0 < k)
    (ht : high = true → t ≠ 0) :
    strength (design n high k fun j => (u ^ j).im) t = 1 / (1 + (if high then k / t else t / k) ^ (2 * n)) := by
  have one := OrderedRing.zero_lt_one (R := F)
  have sections : strength (design n high k fun j => (u ^ j).im) t
      = sizes n 1 1 u 0 / sizes n 1 1 u (if high then k / t else t / k) := by
    apply chain_of_sizes
    · intro _
      simp only [strength, List.foldr_cons, List.foldr_nil, Semiring.mul_one, first_is]
      rw [lone_strength high k 1 t hk one]
      cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false]
      · exact same_part _ _ _ _ (k ^ 2) (by have := square_pos k (by grind); grind) (by grind) (by grind)
      · have := ht rfl; exact same_part _ _ _ _ (t ^ 2) (by have := square_pos t this; grind) (by grind) (by grind)
    · intro j hj
      obtain ⟨l, i, rfl⟩ := odds_within j hj
      have c := turned_far u hu.size (2 * i + 1)
      have b := rises hu (2 * i) (by omega)
      simp only [far] at c
      show strength [second high k (2 * (u ^ (2 * i + 1)).im)] t = _
      generalize (u ^ (2 * i + 1)).re = x at *
      generalize (u ^ (2 * i + 1)).im = y at *
      have dk := OrderedRing.mul_pos b hk
      have kk := OrderedRing.mul_pos hk hk
      have c' : (1 * x) ^ 2 + (1 * y) ^ 2 = 1 := by grind
      simp only [strength, List.foldr_cons, List.foldr_nil, Semiring.mul_one, second_is, size, c']
      cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false]
      · rw [pair_strength _ _ _ _ _ _ (by grind)]; simp only [Bool.false_eq_true, ite_false]
        exact same_part _ _ _ _ (k ^ 4) (by have := power_pos k 4 hk; grind) (by grind) (by grind)
      · have := ht rfl
        rw [pair_strength _ _ _ _ _ _ (by grind)]; simp only [ite_true]
        exact same_part _ _ _ _ (t ^ 4) (by have := square_pos t this; have := power_pos _ 2 this; grind) (by grind) (by grind)
  rw [sections]
  have lift (a : F) (m : Nat) : real (a ^ m) = real a ^ m := by
    induction m with
    | zero => rw [Semiring.pow_zero, Semiring.pow_zero]; rfl
    | succ m ih => rw [Semiring.pow_succ, Semiring.pow_succ, real_mul, ih]
  have p : Poly (2 * n) (real (1 : F)) (fun x => x ^ (2 * n) + 1) := by
    obtain ⟨m, hm⟩ : ∃ m, 2 * n = m + 1 := ⟨2 * n - 1, by omega⟩
    rw [hm]; exact (Poly.power (m + 1)).lifted 1
  rw [sizes_follow hu 1 1 one one _ (fun w => w ^ (2 * n) + 1) 1 (by grind) p]
  · have z : (0 : F) ^ (2 * n) = 0 := by
      obtain ⟨m, hm⟩ : ∃ m, 2 * n = m + 1 := ⟨2 * n - 1, by omega⟩
      rw [hm, Semiring.pow_succ, Semiring.mul_zero]
    simp only [z]; congr 1 <;> grind
  · intro x hx
    obtain ⟨p, e, size, sum⟩ := places_are hu some 1 1 x hx
    have e : x = p := by rw [e]; ext <;> dsimp only <;> grind
    subst e
    have m : x ^ n * (⟨x.re, -x.im⟩ : Cx F) ^ n = 1 := by rw [← CommSemiring.mul_pow, size, Semiring.one_pow]
    have t : x ^ (2 * n) = x ^ n * x ^ n := by rw [← Semiring.pow_add]; congr 1; omega
    show x ^ (2 * n) + 1 = 0
    rw [t]; generalize x ^ n = a at *; grind
  · intro w; rw [real_add, lift]; rfl

/-- At the cut-off half the power is left, for every order. -/
theorem half_at_the_cutoff (n : Nat) (some : 0 < n) (u : Cx F) (hu : Quarter n u) (high : Bool) (k : F) (hk : 0 < k) :
    strength (design n high k fun j => (u ^ j).im) k = 1 / 2 := by
  rw [designed_power n some u hu high k k hk (by intro; grind)]
  have : (if high then k / k else k / k) = 1 := by split <;> grind
  rw [this, Semiring.one_pow]; congr 1; grind

/-- No section of the design rings on: every pole lies inside the unit circle. Below the line a section is zero only at
places `q` outside it, and a pole is one over such a place. -/
theorem designed_stable (n : Nat) (u : Cx F) (hu : Quarter n u) (high : Bool) (k : F) (hk : 0 < k) :
    ∀ s ∈ design n high k fun j => (u ^ j).im, ∀ q : Cx F, s.below q = 0 → 1 < far q := by
  have one := OrderedRing.zero_lt_one (R := F)
  have kk := OrderedRing.mul_pos hk hk
  intro s hs q pole
  simp only [design, List.mem_append, List.mem_map] at hs
  rcases hs with hs | ⟨j, hj, rfl⟩
  · split at hs
    · simp only [List.mem_cons, List.not_mem_nil, or_false] at hs
      subst hs; rw [first_is] at pole; exact lone_stable high k 1 hk one q pole
    · simp at hs
  · obtain ⟨l, i, rfl⟩ := odds_within j hj
    have dk := OrderedRing.mul_pos (rises hu (2 * i) (by omega)) hk
    have dk : 0 < 2 * (u ^ (2 * i + 1)).im * k := by grind
    rw [second_is] at pole
    cases high <;> simp only [Bool.false_eq_true, ite_true, ite_false] at pole
    · exact pair_stable _ _ _ _ _ one dk kk q pole
    · exact pair_stable _ _ _ _ _ kk dk one q pole

/-- A constant that comes out of a low-pass section as a constant comes out unchanged. -/
theorem steady (k d c e : F) (x : Nat → F) (n : Nat) (hk : 0 < k) (hd : 0 ≤ d)
    (hx : x n = c ∧ x (n + 1) = c ∧ x (n + 2) = c)
    (hy : output (second false k d) x n = e ∧ output (second false k d) x (n + 1) = e
      ∧ output (second false k d) x (n + 2) = e) : e = c := by
  have h : output (second false k d) x (n + 2) = (second false k d).b0 * x (n + 2) + (second false k d).b1 * x (n + 1)
      + (second false k d).b2 * x n - (second false k d).a1 * output (second false k d) x (n + 1)
      - (second false k d).a2 * output (second false k d) x n := by rw [output]
  rw [hy.1, hy.2.1, hy.2.2, hx.1, hx.2.1, hx.2.2] at h
  have dk := OrderedRing.mul_nonneg hd (Std.le_of_lt hk)
  have kk := OrderedRing.mul_pos hk hk
  have := OrderedRing.zero_lt_one (R := F)
  have a0 : 1 + d * k + k * k ≠ 0 := by grind
  simp only [second, Bool.false_eq_true, ite_false] at h
  have : 4 * (k * k) * (e - c) = 0 := by grind
  have : 4 * (k * k) ≠ 0 := by grind
  grind

end law

/-- The turn of the first order over the fractions: straight up at once. -/
example : Quarter 1 (⟨0, 1⟩ : Cx Rat) :=
  ⟨by decide +kernel, by decide +kernel, fun j h => by obtain rfl : j = 0 := (by omega); decide +kernel, by decide +kernel⟩

/-! ## The reference cases -/

/-- What a case states: with the cut-off `p / q` these whole samples come out as these fractions. The orders are one,
which has no pair, and three, whose one pair takes the sine of a third of a quarter turn, one half. -/
def Answers (order high : Nat) (p q : Int) (samples nums dens : List Int) : Prop :=
  (0 < p ∧ 0 < q ∧ high ≤ 1) ∧
  (samples.length = nums.length ∧ nums.length = dens.length ∧ ∀ d ∈ dens, 0 < d) ∧
  run (design order (high == 1) (p / q : Rat) fun _ => 1 / 2) (samples.map fun (x : Int) => (x : Rat))
    = List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

example : Answers 1 0 1 1 [1, 0, 0] [1, 1, 0] [2, 2, 1] := by unfold Answers; decide +kernel

end Algoglyph.ButterworthFilter
