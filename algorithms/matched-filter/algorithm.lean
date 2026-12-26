/-!
# The matched filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). A signal and a pulse are lists. The
score of a place is the sum of the products of the pulse with what stands there, `dot`; the energy of a list is
its score against itself.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `left_over`: what a pulse of strength `a` leaves of the signal has the energy of the signal, less twice `a` times
  the score, plus `a` squared times the energy of the pulse.
- `least_left`: so among all strengths the score over the energy of the pulse leaves least, and every other
  strength leaves more by the square of how far it is off.
- `none_better`: for every other filter `h` of the same length the squared answer to the pulse is at most the energy
  of `h` times the energy of the pulse. Noise that is alike in every sample comes out of `h` with a power in
  proportion to the energy of `h`, so this bounds what any filter makes of signal over noise.
- `itself_reaches`: the pulse itself, at any loudness, reaches that bound.
- `adds_up`: the score of a pulse in noise is the score of the pulse plus the score of the noise.
- The reference cases (`cases.lean`): every score, the place, the strength and what is left, exactly.

Not proved:
- That the power of the noise is in proportion to the energy of the filter, which is probability; anything about a
  pulse that is stretched or turned on its way; anything about rounding, or that `algorithm.rhai` computes this model.
-/

namespace Algoglyph.MatchedFilter

/-- The products of two lists added up. -/
def dot : List Rat → List Rat → Rat
  | a :: as, b :: bs => a * b + dot as bs
  | _, _ => 0

def energy (x : List Rat) : Rat := dot x x

/-- The signal less the pulse at strength `a`. -/
def less (a : Rat) : List Rat → List Rat → List Rat
  | x :: xs, p :: ps => (x - a * p) :: less a xs ps
  | _, _ => []

def louder (c : Rat) (p : List Rat) : List Rat := p.map (c * ·)

def plus : List Rat → List Rat → List Rat
  | a :: as, b :: bs => (a + b) :: plus as bs
  | _, _ => []

theorem left_over (a : Rat) (x p : List Rat) (h : x.length = p.length) :
    energy (less a x p) = energy x - 2 * a * dot x p + a * a * energy p := by
  simp only [energy]
  induction x generalizing p with
  | nil => cases p with
    | nil => simp only [less, dot]; grind
    | cons _ _ => simp at h
  | cons x xs ih => cases p with
    | nil => simp at h
    | cons p ps =>
      simp only [List.length_cons, Nat.add_right_cancel_iff] at h
      simp only [less, dot, ih ps h]; grind

theorem square_nonneg (a : Rat) : 0 ≤ a * a := by
  rcases Rat.le_total (a := 0) (b := a) with h | h
  · exact Rat.mul_nonneg h h
  · have : 0 ≤ (-a) * (-a) := Rat.mul_nonneg (by grind) (by grind)
    grind

theorem energy_nonneg (x : List Rat) : 0 ≤ energy x := by
  simp only [energy]
  induction x with
  | nil => simp only [dot]; exact Rat.le_refl
  | cons x xs ih => simp only [dot]; have := square_nonneg x; grind

/-- `b` is the score over the energy of the pulse, said without a division. -/
theorem least_left (a b : Rat) (x p : List Rat) (h : x.length = p.length) (hb : b * energy p = dot x p) :
    energy (less a x p) = energy (less b x p) + (a - b) * (a - b) * energy p := by
  rw [left_over a x p h, left_over b x p h, ← hb]; grind

theorem never_less (a b : Rat) (x p : List Rat) (h : x.length = p.length) (hb : b * energy p = dot x p) :
    energy (less b x p) ≤ energy (less a x p) := by
  have e := least_left a b x p h hb
  have := Rat.mul_nonneg (square_nonneg (a - b)) (energy_nonneg p)
  grind

theorem none_better (h p : List Rat) (len : h.length = p.length) (some : 0 < energy p) :
    dot h p * dot h p ≤ energy h * energy p := by
  have nz : energy p ≠ 0 := by grind
  have hb : dot h p / energy p * energy p = dot h p := Rat.div_mul_cancel nz
  generalize dot h p / energy p = b at hb
  have e := left_over b h p len
  have rest := Rat.mul_nonneg (energy_nonneg (less b h p)) (Rat.le_of_lt some)
  rw [e, ← hb] at rest
  rw [← hb]; grind

theorem dot_louder (c : Rat) (p q : List Rat) : dot (louder c p) q = c * dot p q := by
  induction p generalizing q with
  | nil => simp only [louder, List.map_nil, dot]; grind
  | cons p ps ih => cases q with
    | nil => simp only [louder, List.map_cons, dot]; grind
    | cons q qs => simp only [louder, List.map_cons, dot] at *; rw [ih]; grind

theorem dot_comm (p q : List Rat) : dot p q = dot q p := by
  induction p generalizing q with
  | nil => cases q <;> simp only [dot]
  | cons p ps ih => cases q with
    | nil => simp only [dot]
    | cons q qs => simp only [dot, ih qs]; grind

theorem itself_reaches (c : Rat) (p : List Rat) :
    dot (louder c p) p * dot (louder c p) p = energy (louder c p) * energy p := by
  simp only [energy]
  rw [dot_louder c p (louder c p), dot_comm p (louder c p), dot_louder c p p]; grind

theorem adds_up (x noise p : List Rat) (h : x.length = noise.length) :
    dot (plus x noise) p = dot x p + dot noise p := by
  induction x generalizing noise p with
  | nil => cases noise with
    | nil => simp only [plus, dot]; grind
    | cons _ _ => simp at h
  | cons x xs ih => cases noise with
    | nil => simp at h
    | cons n ns =>
      simp only [List.length_cons, Nat.add_right_cancel_iff] at h
      cases p with
      | nil => simp only [plus, dot]; grind
      | cons p ps => simp only [plus, dot, ih ns ps h]; grind

/-! ## The reference cases -/

def whole (v : List Int) : List Rat := v.map fun (n : Int) => (n : Rat)

/-- The score of every place the pulse fits in. -/
def scores (x p : List Rat) : List Rat := (List.range (x.length + 1 - p.length)).map fun n => dot (x.drop n) p

/-- What a case states: the energy of the pulse, the score of every place, the first place whose score is largest in
size, and the strength and what is left there, as fractions. -/
def Answers (samples pulse : List Int) (sum : Int) (all : List Int) (at_ : Nat) (strength left : List Int) : Prop :=
  let x := whole samples
  let p := whole pulse
  let s := scores x p
  let best := s.getD at_ 0
  let b := ((strength.getD 0 0 : Int) : Rat) / ((strength.getD 1 1 : Int) : Rat)
  energy p = (sum : Rat) ∧ s = whole all ∧ at_ < s.length
    ∧ (∀ i, i < s.length → s.getD i 0 * s.getD i 0 ≤ best * best)
    ∧ (∀ i, i < at_ → s.getD i 0 * s.getD i 0 < best * best)
    ∧ b * energy p = best
    ∧ energy (less b ((x.drop at_).take p.length) p) = ((left.getD 0 0 : Int) : Rat) / ((left.getD 1 1 : Int) : Rat)

example : Answers [0, 1, 1, 0] [1, 1] 2 [1, 2, 1] 1 [1, 1] [0, 1] := by unfold Answers; decide +kernel

end Algoglyph.MatchedFilter
