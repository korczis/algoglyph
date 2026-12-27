/-!
# The bilinear transform, in Lean 4

What `algorithm.rhai` does, in exact numbers, in Lean 4 core (no Mathlib). A filter of an analog circuit is one
polynomial in `s` over another. `s` becomes `(1 - q) / (pull · (1 + q))`, where `q` stands for a delay of one
sample. Polynomials are lists of coefficients, the constant first. The model takes the powers in turn, from the
highest down, as the script does: `turn` is one turn of its loop, `held` what the loop holds, `run` and `steps` what
it returns. The numbers are those of any ordered field, so the theorems hold for the fractions and for the reals.
`Cx` is the plane over that field.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `widen_places`: the multiplication by `1 + c · q` gives at every place what the script's `widen` gives.
- `every_turn`: after every turn both polynomials are the part taken so far with `s` replaced, cleared of one common
  factor. A polynomial above the line that is shorter than the one below is filled up with zeros by the loop.
- `first_positive`: for a pull above zero and coefficients below the line that are not negative and not all zero,
  the number the script divides by is above zero.
- `same_value`: so at every `q` of the plane but -1 the two polynomials returned are the analog ones at the `s`
  that belongs to `q`, times one number that is not zero and is the same above and below.
- `transfer_preserved`: the fraction of the two is then the same number, for real `q`.
- `tones_meet`: the tone with the half angle's tangent `t` lies on the unit circle and belongs to the analog tone
  `t / pull`. So the tone with `t = pull` goes to the `s` of size one, and this is how all others are squeezed.
- `stays_stable`: when every pole of the analog filter lies to the left of the axis, every pole of the digital filter
  lies inside the unit circle. The pull and the last coefficient below the line must be above zero.
- `one_degree`: both lists returned are as long as the polynomial below the line.
- The reference cases (`cases.lean`): what `run` returns, exactly.

Not proved:
- That `pull` is the tangent of the wanted frequency's angle: `t` and `pull` are plain numbers here.
- Anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.BilinearTransform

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

/-! ## Polynomials, the constant coefficient first -/

section poly
variable {R : Type} [CommRing R]

/-- The value of a polynomial at `q`. -/
def value : List R → R → R
  | [], _ => 0
  | a :: as, q => a + q * value as q

def scale (c : R) (p : List R) : List R := p.map (c * ·)

/-- The sum of polynomials; the longer one keeps its tail. -/
def add : List R → List R → List R
  | [], b => b
  | a, [] => a
  | a :: as, b :: bs => (a + b) :: add as bs

/-- A polynomial times `1 + c · q`: every place takes `c` times the place before it. -/
def widen (c : R) (p : List R) : List R := add p (0 :: scale c p)

theorem value_scale (c : R) (p : List R) (q : R) : value (scale c p) q = c * value p q := by
  induction p with
  | nil => simp only [scale, List.map_nil, value]; grind
  | cons a as ih => simp only [scale, List.map_cons, value] at *; grind

theorem value_add (a b : List R) (q : R) : value (add a b) q = value a q + value b q := by
  induction a generalizing b with
  | nil => simp only [add, value]; grind
  | cons a as ih =>
    cases b with
    | nil => simp only [add, value]; grind
    | cons b bs => simp only [add, value, ih]; grind

theorem value_widen (c : R) (p : List R) (q : R) : value (widen c p) q = (1 + c * q) * value p q := by
  simp only [widen, value_add, value, value_scale]; grind

theorem add_length (a b : List R) (h : a.length ≤ b.length) : (add a b).length = b.length := by
  induction a generalizing b with
  | nil => simp only [add]
  | cons a as ih =>
    cases b with
    | nil => simp only [List.length_cons, List.length_nil] at h; omega
    | cons b bs => simp only [List.length_cons] at h; simp only [add, List.length_cons, ih bs (by omega)]

theorem widen_length (c : R) (p : List R) : (widen c p).length = p.length + 1 := by
  simp only [widen]
  rw [add_length] <;> simp only [scale, List.length_cons, List.length_map]; omega

theorem add_places (a b : List R) (i : Nat) : (add a b).getD i 0 = a.getD i 0 + b.getD i 0 := by
  induction a generalizing b i with
  | nil => simp only [add, List.getD_nil]; grind
  | cons a as ih =>
    cases b with
    | nil => simp only [add, List.getD_nil]; grind
    | cons b bs => cases i with
      | zero => simp only [add, List.getD_cons_zero]
      | succ i => simp only [add, List.getD_cons_succ, ih]

/-- Every place takes what the script gives it: its own number and `c` times the one before. -/
theorem widen_places (c : R) (p : List R) (i : Nat) :
    (widen c p).getD i 0 = p.getD i 0 + c * (if i > 0 then p.getD (i - 1) 0 else 0) := by
  have s (p : List R) (i : Nat) : (scale c p).getD i 0 = c * p.getD i 0 := by
    induction p generalizing i with
    | nil => simp only [scale, List.map_nil, List.getD_nil]; grind
    | cons a p ih => cases i with
      | zero => rfl
      | succ i => simpa only [scale, List.map_cons, List.getD_cons_succ] using ih i
  rw [widen, add_places]
  cases i with
  | zero => simp only [List.getD_cons_zero, Nat.lt_irrefl, gt_iff_lt, ite_false]; grind
  | succ i => simp only [List.getD_cons_succ, s, Nat.succ_pos, gt_iff_lt, ite_true, Nat.add_sub_cancel]

/-! ## The script's loop -/

/-- What the loop holds: `(pull · (1 + q))` to the count of powers done, and both polynomials so far. -/
structure Held (R : Type) where
  factor : List R
  top : List R
  low : List R

/-- One turn of the loop. `done` powers are taken; the next is the highest one left. A polynomial above the line
that is too short has 0 there, as in the script. -/
def turn (pull : R) (above below : List R) (degree done : Nat) (h : Held R) : Held R :=
  let power := degree - done
  let a := above.getD power 0
  let b := below.getD power 0
  if done = 0 then ⟨h.factor, [a], [b]⟩
  else
    let factor := scale pull (widen 1 h.factor)
    ⟨factor, add (widen (-1) h.top) (scale a factor), add (widen (-1) h.low) (scale b factor)⟩

/-- What the loop holds before turn number `done`. -/
def held (pull : R) (above below : List R) (degree : Nat) : Nat → Held R
  | 0 => ⟨[1], [], []⟩
  | done + 1 => turn pull above below degree done (held pull above below degree done)

/-- `f 0 + f 1 s + … + f n s ^ n`. -/
def horner (f : Nat → R) (s : R) : Nat → R
  | 0 => f 0
  | n + 1 => f 0 + s * horner (fun i => f (i + 1)) s n

theorem value_is_horner (p : List R) (s : R) (n : Nat) (h : p.length ≤ n + 1) :
    value p s = horner (fun i => p.getD i 0) s n := by
  induction n generalizing p with
  | zero =>
    match p with
    | [] => rfl
    | [a] => simp only [value, horner, List.getD_cons_zero]; grind
    | _ :: _ :: _ => simp only [List.length_cons] at h; omega
  | succ n ih =>
    match p with
    | [] => have := ih [] (by simp); simp only [value, horner, List.getD_nil] at *; rw [← this]; grind
    | a :: p =>
      simp only [value, horner, List.getD_cons_zero, List.getD_cons_succ]
      rw [ih p (by simpa using h)]

theorem factor_value (pull : R) (above below : List R) (degree done : Nat) (q : R) :
    value (held pull above below degree (done + 1)).factor q = (pull * (1 + q)) ^ done := by
  induction done with
  | zero => simp only [held, turn, ite_true, value]; grind
  | succ d ih =>
    rw [held]; simp only [turn, Nat.succ_ne_zero, ite_false, value_scale, value_widen, ih]; grind

/-- After every turn both polynomials are the part taken so far with `s` replaced, cleared of one factor. `s` is
the number that belongs to `q`. -/
theorem every_turn (pull q s : R) (above below : List R) (degree done : Nat) (hs : s * (pull * (1 + q)) = 1 - q)
    (within : done ≤ degree) :
    value (held pull above below degree (done + 1)).top q
        = horner (fun i => above.getD (degree - done + i) 0) s done * (pull * (1 + q)) ^ done
    ∧ value (held pull above below degree (done + 1)).low q
        = horner (fun i => below.getD (degree - done + i) 0) s done * (pull * (1 + q)) ^ done := by
  induction done with
  | zero => constructor <;> simp only [held, turn, ite_true, value, horner, Nat.add_zero] <;> grind
  | succ d ih =>
    have ⟨t, l⟩ := ih (by omega)
    have f := factor_value pull above below degree d q
    have shift : ∀ p : List R, (fun i => p.getD (degree - (d + 1) + (i + 1)) 0) = fun i => p.getD (degree - d + i) 0 := by
      intro p; funext i; congr 1; omega
    have e : (1 : R) + -1 * q = s * (pull * (1 + q)) := by grind
    have one (p : List R) (g : List R) (v : R) (hv : value p q = v * (pull * (1 + q)) ^ d)
        (hg : value g q = (pull * (1 + q)) ^ d) (a : R) :
        value (add (widen (-1) p) (scale a (scale pull (widen 1 g)))) q = (a + s * v) * (pull * (1 + q)) ^ (d + 1) := by
      simp only [value_add, value_widen, value_scale, hv, hg, e, Semiring.pow_succ]
      generalize (pull * (1 + q)) ^ d = u
      grind
    constructor <;> rw [held] <;> simp only [turn, Nat.succ_ne_zero, ite_false, horner, shift, Nat.add_zero]
    · exact one _ _ _ t f _
    · exact one _ _ _ l f _

theorem held_length (pull : R) (above below : List R) (degree done : Nat) :
    (held pull above below degree (done + 1)).factor.length = done + 1
    ∧ (held pull above below degree (done + 1)).top.length = done + 1
    ∧ (held pull above below degree (done + 1)).low.length = done + 1 := by
  induction done with
  | zero => exact ⟨rfl, rfl, rfl⟩
  | succ d ih =>
    have ⟨f, t, l⟩ := ih
    rw [held]; simp only [turn, Nat.succ_ne_zero, ite_false]
    refine ⟨?_, ?_, ?_⟩
    · simp only [scale, List.length_map, widen_length, f]
    · rw [add_length] <;> simp only [scale, List.length_map, widen_length, f, t]; omega
    · rw [add_length] <;> simp only [scale, List.length_map, widen_length, f, l]; omega

/-- Both polynomials once every power is taken. -/
def raw (pull : R) (above below : List R) : List R × List R :=
  let h := held pull above below (below.length - 1) (below.length - 1 + 1)
  (h.top, h.low)

theorem raw_value (pull q s : R) (above below : List R) (hs : s * (pull * (1 + q)) = 1 - q)
    (short : above.length ≤ below.length) :
    value (raw pull above below).1 q = value above s * (pull * (1 + q)) ^ (below.length - 1)
    ∧ value (raw pull above below).2 q = value below s * (pull * (1 + q)) ^ (below.length - 1) := by
  have r := every_turn pull q s above below (below.length - 1) (below.length - 1) hs (Nat.le_refl _)
  simp only [Nat.sub_self, Nat.zero_add] at r
  rw [value_is_horner above s (below.length - 1) (by omega), value_is_horner below s (below.length - 1) (by omega)]
  exact r

end poly

/-! ## The filter: all over the first coefficient below the line -/

section filter
variable {F : Type} [Field F]

/-- All over the first coefficient of `low`. -/
def over (p low : List F) : List F := p.map (· / low.headD 1)

/-- What the script returns in `top` and `low`. -/
def run (pull : F) (above below : List F) : List F × List F :=
  let r := raw pull above below
  (over r.1 r.2, over r.2 r.2)

/-- What the script returns in `steps`: the power, the place and both coefficients there, after every turn. -/
def steps (pull : F) (above below : List F) : List (Nat × Nat × F × F) :=
  (List.range below.length).flatMap fun done =>
    let h := held pull above below (below.length - 1) (done + 1)
    (List.range (done + 1)).map fun i => (below.length - 1 - done, i, h.top.getD i 0, h.low.getD i 0)

theorem value_over (p low : List F) (q : F) : value (over p low) q = value p q / low.headD 1 := by
  have e : over p low = scale (low.headD 1)⁻¹ p := by
    unfold over scale; congr 1; funext x; rw [Field.div_eq_mul_inv]; grind
  rw [e, value_scale]; grind

/-- As many coefficients come out as went in below the line, above it too. -/
theorem one_degree (pull : F) (above below : List F) (some : below ≠ []) :
    (run pull above below).1.length = below.length ∧ (run pull above below).2.length = below.length := by
  have ⟨_, t, l⟩ := held_length pull above below (below.length - 1) (below.length - 1)
  have : 0 < below.length := List.length_pos_iff.mpr some
  simp only [run, raw, over, List.length_map]; omega

theorem head_is_value (p : List F) (some : p ≠ []) : p.headD 1 = value p 0 := by
  cases p with
  | nil => exact absurd rfl some
  | cons a p => simp only [List.headD_cons, value]; grind

theorem raw_some (pull : F) (above below : List F) : (raw pull above below).2 ≠ [] := by
  intro h
  have ⟨_, _, l⟩ := held_length pull above below (below.length - 1) (below.length - 1)
  simp only [raw] at h; rw [h] at l; simp at l

/-- The number the script divides by is the analog polynomial below the line at one over the pull, scaled. -/
theorem first_is (pull : F) (above below : List F) (some : pull ≠ 0) :
    (raw pull above below).2.headD 1 = value below pull⁻¹ * pull ^ (below.length - 1) := by
  -- the upper polynomial plays no part here: every short one gives the same
  have low : ∀ d, (held pull above below (below.length - 1) d).low = (held pull [] below (below.length - 1) d).low
      ∧ (held pull above below (below.length - 1) d).factor = (held pull [] below (below.length - 1) d).factor := by
    intro d
    induction d with
    | zero => exact ⟨rfl, rfl⟩
    | succ d ih => rw [held, held]; simp only [turn]; split <;> simp only [ih, and_self]
  rw [head_is_value _ (raw_some pull above below)]
  have e : (raw pull above below).2 = (raw pull [] below).2 := (low _).1
  have r := (raw_value pull 0 pull⁻¹ [] below (by grind) (by simp)).2
  rw [e, r, show pull * (1 + 0) = pull by grind]

/-- The digital filter at `q` is the analog one at the `s` that belongs to it. Both sides are fractions as the
filters are used: what is above the line over what is below. -/
theorem transfer_preserved (pull q : F) (above below : List F) (short : above.length ≤ below.length)
    (hp : pull ≠ 0) (hq : 1 + q ≠ 0) (hf : (raw pull above below).2.headD 1 ≠ 0) :
    value (run pull above below).1 q / value (run pull above below).2 q
      = value above ((1 - q) / (pull * (1 + q))) / value below ((1 - q) / (pull * (1 + q))) := by
  have ⟨t, l⟩ := raw_value pull q ((1 - q) / (pull * (1 + q))) above below (by grind) short
  simp only [run, value_over, t, l]
  have nz : (pull * (1 + q)) ^ (below.length - 1) ≠ 0 := by
    have : pull * (1 + q) ≠ 0 := by grind
    generalize below.length - 1 = n
    induction n with
    | zero => grind
    | succ n ih => grind
  generalize (pull * (1 + q)) ^ (below.length - 1) = u at *
  generalize value above _ = a
  generalize value below _ = b
  generalize List.headD _ _ = f at *
  by_cases hb : b = 0
  · subst hb; grind
  · grind

end filter

/-! ## The filter in the plane is the filter of the reals -/

section lift
variable {F : Type} [CommRing F]
open Cx

theorem getD_real (p : List F) (i : Nat) : (p.map real).getD i 0 = real (p.getD i 0) := by
  induction p generalizing i with
  | nil => rfl
  | cons a p ih => cases i with
    | zero => rfl
    | succ i => simpa only [List.map_cons, List.getD_cons_succ] using ih i

theorem scale_real (c : F) (p : List F) : (scale c p).map real = scale (real c) (p.map real) := by
  simp only [scale, List.map_map]; congr 1; funext x; exact real_mul c x

theorem add_real (a b : List F) : (add a b).map real = add (a.map real) (b.map real) := by
  induction a generalizing b with
  | nil => rfl
  | cons a as ih => cases b with
    | nil => rfl
    | cons b bs => simp only [add, List.map_cons, ih, real_add]

theorem widen_real (c : F) (p : List F) : (widen c p).map real = widen (real c) (p.map real) := by
  simp only [widen, add_real, List.map_cons, scale_real]; rfl

theorem one_real : real (1 : F) = 1 := rfl
theorem minus_real : real (-1 : F) = -1 := by parts

theorem held_real (pull : F) (above below : List F) (degree done : Nat) :
    held (real pull) (above.map real) (below.map real) degree done
      = let h := held pull above below degree done
        ⟨h.factor.map real, h.top.map real, h.low.map real⟩ := by
  induction done with
  | zero => rfl
  | succ d ih =>
    rw [held, ih, held]; simp only [turn, getD_real]
    split
    · rfl
    · simp only [add_real, scale_real, widen_real, one_real, minus_real]

end lift

/-! ## Nothing is divided by zero -/

section ordered
variable {F : Type} [Field F] [LE F] [LT F] [Std.LawfulOrderLT F] [Std.IsLinearOrder F] [OrderedRing F]

theorem value_positive (p : List F) (s : F) (hs : 0 < s) (least : ∀ a ∈ p, 0 ≤ a) (some : ∃ a ∈ p, 0 < a) :
    0 < value p s := by
  have low (p : List F) (least : ∀ a ∈ p, 0 ≤ a) : 0 ≤ value p s := by
    induction p with
    | nil => simp only [value]; grind
    | cons a p ih =>
      simp only [List.mem_cons, forall_eq_or_imp] at least
      have := OrderedRing.mul_nonneg (Std.le_of_lt hs) (ih least.2)
      simp only [value]; grind
  induction p with
  | nil => obtain ⟨_, h, _⟩ := some; simp at h
  | cons a p ih =>
    simp only [List.mem_cons, forall_eq_or_imp] at least
    simp only [List.mem_cons, exists_eq_or_imp] at some
    simp only [value]
    rcases some with h | h
    · have := OrderedRing.mul_nonneg (Std.le_of_lt hs) (low p least.2); grind
    · have := OrderedRing.mul_pos hs (ih least.2 h); grind

/-- What the script asks of its input is enough: the number it divides by is above zero. -/
theorem first_positive (pull : F) (above below : List F) (hp : 0 < pull) (least : ∀ b ∈ below, 0 ≤ b)
    (some : ∃ b ∈ below, 0 < b) : 0 < (raw pull above below).2.headD 1 := by
  rw [first_is pull above below (by grind)]
  exact OrderedRing.mul_pos (value_positive below _ (inverse_pos pull hp) least some) (power_pos pull _ hp)

/-! ## The whole plane: the tones and the poles -/

open Cx

/-- `s` belongs to `q` when `s · pull · (1 + q)` is `1 - q`. Both polynomials of the filter, run over the reals,
have at such a place of the plane the values of the analog ones, times one number that is not zero. -/
theorem same_value (pull : F) (above below : List F) (short : above.length ≤ below.length) (hp : 0 < pull)
    (least : ∀ b ∈ below, 0 ≤ b) (some : ∃ b ∈ below, 0 < b) (q s : Cx F)
    (hs : s * (real pull * (1 + q)) = 1 - q) :
    ∃ m : Cx F, (q ≠ -1 → m ≠ 0)
      ∧ value ((run pull above below).1.map real) q = value (above.map real) s * m
      ∧ value ((run pull above below).2.map real) q = value (below.map real) s * m := by
  have r := raw_value (real pull) q s (above.map real) (below.map real) hs (by simpa using short)
  have f := first_positive pull above below hp least some
  have o (p low : List F) : (over p low).map real = scale (real (low.headD 1)⁻¹) (p.map real) := by
    rw [← scale_real]; congr 1; unfold over scale; congr 1; funext x; rw [Field.div_eq_mul_inv]; grind
  have e : raw (real pull) (above.map real) (below.map real)
      = ((raw pull above below).1.map real, (raw pull above below).2.map real) := by
    simp only [raw, List.length_map, held_real]
  simp only [e, List.length_map] at r
  refine ⟨real ((raw pull above below).2.headD 1)⁻¹ * (real pull * (1 + q)) ^ (below.length - 1), ?_, ?_, ?_⟩
  · intro hq z
    rcases no_product _ _ z with h | h
    · have h := congrArg Cx.re h; simp only [real_re, zero_re] at h; grind
    · revert h; apply no_power; intro h
      rcases no_product _ _ h with h | h
      · have h := congrArg Cx.re h; simp only [real_re, zero_re] at h; grind
      · apply hq; grind
  · simp only [run, o, value_scale, r.1]; grind
  · simp only [run, o, value_scale, r.2]; grind

/-- The place of a tone: `t` is the tangent of half its angle between samples, and `q` one sample's delay of it.
It lies on the unit circle and belongs to the analog tone `t / pull`, straight up from zero. So the tone whose
`t` is the pull goes to the `s` of size one. -/
theorem tones_meet (pull t : F) (hp : pull ≠ 0) :
    let q : Cx F := ⟨(1 - t ^ 2) / (1 + t ^ 2), -(2 * t) / (1 + t ^ 2)⟩
    far q = 1 ∧ (⟨0, t / pull⟩ : Cx F) * (real pull * (1 + q)) = 1 - q := by
  have n : 1 + t ^ 2 ≠ 0 := by
    have := square_nonneg t; have := OrderedRing.zero_lt_one (R := F); grind
  constructor
  · simp only [far]; grind
  · ext <;> simp only [mul_re, mul_im, add_re, add_im, sub_re, sub_im, one_re, one_im, real_re, real_im] <;> grind

/-- A place `q` within the unit circle or on it belongs to an `s` that is not to the left of the axis. -/
theorem inside_is_right (pull : F) (hp : 0 < pull) (q : Cx F) (hq : q ≠ -1) (inside : far q ≤ 1) :
    ∃ s : Cx F, s * (real pull * (1 + q)) = 1 - q ∧ 0 ≤ s.re := by
  have d : 0 < (1 + q.re) ^ 2 + q.im ^ 2 := by
    have a := square_nonneg (1 + q.re)
    have b := square_nonneg q.im
    by_cases z : (1 + q.re) ^ 2 + q.im ^ 2 = 0
    · exfalso; apply hq
      have : (1 + q).far = 0 := by simp only [far, add_re, add_im, one_re, one_im]; grind
      have := far_zero _ this; grind
    · grind
  have m : 0 < pull * ((1 + q.re) ^ 2 + q.im ^ 2) := OrderedRing.mul_pos hp d
  refine ⟨⟨(1 - q.re ^ 2 - q.im ^ 2) / (pull * ((1 + q.re) ^ 2 + q.im ^ 2)),
    -(2 * q.im) / (pull * ((1 + q.re) ^ 2 + q.im ^ 2))⟩, ?_, ?_⟩
  · ext <;> simp only [mul_re, mul_im, add_re, add_im, sub_re, sub_im, one_re, one_im, real_re, real_im] <;> grind
  · simp only [far] at inside
    show 0 ≤ (1 - q.re ^ 2 - q.im ^ 2) / (pull * ((1 + q.re) ^ 2 + q.im ^ 2))
    generalize pull * ((1 + q.re) ^ 2 + q.im ^ 2) = w at *
    rw [Field.div_eq_mul_inv]
    exact OrderedRing.mul_nonneg (by grind) (Std.le_of_lt (inverse_pos w m))

/-- The last coefficient below the line decides at half the rate, `q = -1`: nothing cancels there. -/
theorem half_the_rate (pull : F) (above below : List F) 
    (hf : (raw pull above below).2.headD 1 ≠ 0) :
    (raw pull above below).2.headD 1 * value (run pull above below).2 (-1)
      = below.getD (below.length - 1) 0 * 2 ^ (below.length - 1) := by
  have v : ∀ d, value (held pull above below (below.length - 1) (d + 1)).low (-1)
      = below.getD (below.length - 1) 0 * 2 ^ d := by
    intro d
    induction d with
    | zero => simp only [held, turn, ite_true, value, Nat.sub_zero]; grind
    | succ d ih =>
      have f := factor_value pull above below (below.length - 1) d (-1)
      rw [held]; simp only [turn, Nat.succ_ne_zero, ite_false, value_add, value_widen, value_scale, ih, f]
      rw [Semiring.pow_succ]; grind
  simp only [raw] at hf
  simp only [run, value_over, raw, v]; grind

/-- A pole of the digital filter is a `q` where the polynomial below the line is zero; its place among the samples
is one over `q`. When every pole of the analog filter lies to the left of the axis, every such `q` lies
outside the unit circle, so every pole lies inside. -/
theorem stays_stable (pull : F) (above below : List F) (short : above.length ≤ below.length) (hp : 0 < pull)
    (least : ∀ b ∈ below, 0 ≤ b) (last : 0 < below.getD (below.length - 1) 0)
    (left : ∀ s : Cx F, value (below.map real) s = 0 → s.re < 0)
    (q : Cx F) (pole : value ((run pull above below).2.map real) q = 0) : 1 < far q := by
  have full : below ≠ [] := by intro h; subst h; simp only [List.getD_nil] at last; grind
  have some : ∃ b ∈ below, 0 < b := by
    have i : below.length - 1 < below.length := by have := List.length_pos_iff.mpr full; omega
    refine ⟨below[below.length - 1], List.getElem_mem i, ?_⟩
    simpa only [List.getD_eq_getElem?_getD, List.getElem?_eq_getElem i, Option.getD_some] using last
  have not_half : q ≠ -1 := by
    intro h; subst h
    have r := half_the_rate pull above below (by have := first_positive pull above below hp least some; grind)
    have e (p : List F) : value (p.map real) (-1) = real (value p (-1)) := by
      induction p with
      | nil => rfl
      | cons a p ih => simp only [List.map_cons, value, ih]; parts
    rw [e] at pole
    have pole : value (run pull above below).2 (-1) = 0 := congrArg Cx.re pole
    have two := power_pos (2 : F) (below.length - 1) (by have := OrderedRing.zero_lt_one (R := F); grind)
    have := OrderedRing.mul_pos last two
    rw [pole] at r; grind
  by_cases inside : far q ≤ 1
  · obtain ⟨s, hs, right⟩ := inside_is_right pull hp q not_half inside
    obtain ⟨m, hm, _, l⟩ := same_value pull above below short hp least some q s hs
    have hm := hm not_half
    rw [pole] at l
    have := left s ((no_product _ _ l.symm).resolve_right hm)
    grind
  · grind

end ordered

/-! ## The reference cases -/

def whole (v : List Int) : List Rat := v.map fun (n : Int) => (n : Rat)

/-- What a case states: the pull as a fraction, both polynomials as whole coefficients with the constant first,
and the coefficients of the digital filter as fractions over one number each. -/
def Answers (pull above below top topDen low lowDen : List Int) : Prop :=
  (pull.length = 2 ∧ (∀ v ∈ pull, 0 < v) ∧ top.length = below.length ∧ low.length = below.length ∧
    topDen.length = top.length ∧ lowDen.length = low.length ∧ (∀ d ∈ topDen, 0 < d) ∧ ∀ d ∈ lowDen, 0 < d) ∧
  let g := ((pull.getD 0 0 : Int) : Rat) / ((pull.getD 1 1 : Int) : Rat)
  run g (whole above) (whole below)
    = (List.zipWith (· / ·) (whole top) (whole topDen), List.zipWith (· / ·) (whole low) (whole lowDen))

-- a polynomial above the line that is too short is filled up by the loop, not by the case
example : Answers [1, 1] [1] [1, 1] [1, 1] [2, 2] [1, 0] [1, 1] := by unfold Answers; decide +kernel

-- the coefficients after every turn, for one resistor and one capacitor
example : steps (1 : Rat) [1] [1, 1] = [(1, 0, 0, 1), (0, 0, 1, 2), (0, 1, 1, 0)] := by decide +kernel

end Algoglyph.BilinearTransform
