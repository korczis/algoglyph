/-!
# The matched filter, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `kept` is its loop over the places, turn by
turn, and `run` the whole of it with its refusals. A signal and a pulse are lists. The score of a place is the sum of
the products of the pulse with what stands there; the energy of a list is its score against itself.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `kept_first`: after every place the loop holds the first of the places so far whose score is largest in size.
- `run_right`: so does every step of `run`, and its answer is the first of all places; and the pulse taken off the
  signal there, at the strength of `run`, leaves no more than at any other place and any other strength.
- `least_left`: at one place every other strength leaves more, by the square of how far it is off times the energy of
  the pulse; `nothing_in_common`: at the best one the rest has nothing in common with the pulse.
- `none_better`: for every filter `h` as long as the pulse the squared answer to the pulse is at most the energy of
  `h` times the energy of the pulse, and `only_itself`: it reaches that bound only as the pulse itself, louder or
  softer, turned over or not (or as nothing at all).
- `adds_up`: the score of a pulse in noise is the score of the pulse plus the score of the noise.
- `run_none`: `run` refuses just when the pulse is longer than the signal or has no energy.
- The reference cases (`cases.lean`): every score, every best place so far, the place, the strength and what is left.

Not proved:
- That the power of noise behind a filter is in proportion to the energy of the filter, and that a pulse is found in
  noise, which are probability; anything about a pulse that is changed on its way, about the limits the script sets
  its input, about rounding, or that `algorithm.rhai` computes this model.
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

theorem nothing_in_common (b : Rat) (x p : List Rat) (h : x.length = p.length) (hb : b * energy p = dot x p) :
    dot (less b x p) p = 0 := by
  have e : ∀ (x p : List Rat), x.length = p.length → dot (less b x p) p = dot x p - b * energy p := by
    intro x p h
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
  rw [e x p h, hb]; grind

theorem less_nothing (b : Rat) (x p : List Rat) (h : x.length = p.length) (z : energy (less b x p) = 0) :
    x = louder b p := by
  simp only [energy] at z
  induction x generalizing p with
  | nil => cases p with
    | nil => rfl
    | cons _ _ => simp at h
  | cons x xs ih => cases p with
    | nil => simp at h
    | cons p ps =>
      simp only [List.length_cons, Nat.add_right_cancel_iff] at h
      simp only [less, dot] at z
      have a := square_nonneg (x - b * p)
      have r : 0 ≤ dot (less b xs ps) (less b xs ps) := energy_nonneg (less b xs ps)
      have first : (x - b * p) * (x - b * p) = 0 := by grind
      have rest := ih ps h (by grind)
      have e : x = b * p := by rcases Rat.mul_eq_zero.mp first with e | e <;> grind
      simp only [louder, List.map_cons] at *
      rw [← e, ← rest]

theorem only_itself (h p : List Rat) (len : h.length = p.length) (some : 0 < energy p) :
    dot h p * dot h p = energy h * energy p ↔ ∃ c, h = louder c p := by
  constructor
  · intro same
    have hb : dot h p / energy p * energy p = dot h p := Rat.div_mul_cancel (by grind)
    refine ⟨dot h p / energy p, less_nothing _ h p len ?_⟩
    generalize dot h p / energy p = b at hb
    have e := left_over b h p len
    have z : energy (less b h p) * energy p = 0 := by rw [e, ← hb]; rw [← hb] at same; grind
    rcases Rat.mul_eq_zero.mp z with z | z
    · exact z
    · grind
  · rintro ⟨c, rfl⟩; exact itself_reaches c p

/-! ## The loop over the places -/

/-- What `abs` gives. -/
def size (a : Rat) : Rat := if a < 0 then -a else a

theorem size_lt (a b : Rat) : size a < size b ↔ a * a < b * b := by
  have pa : 0 ≤ size a := by unfold size; split <;> grind
  have pb : 0 ≤ size b := by unfold size; split <;> grind
  have ea : a * a = size a * size a := by unfold size; split <;> grind
  have eb : b * b = size b * size b := by unfold size; split <;> grind
  rw [ea, eb]
  generalize size a = u at *
  generalize size b = v at *
  constructor
  · intro h
    have := Rat.mul_pos (show 0 < v - u by grind) (show 0 < v + u by grind)
    grind
  · intro h
    by_cases l : u < v
    · exact l
    · have := Rat.mul_nonneg (show 0 ≤ u - v by grind) (show 0 ≤ u + v by grind)
      grind

/-- The best place and its score after the first `n` places. -/
def kept (f : Nat → Rat) : Nat → Nat × Rat
  | 0 => (0, 0)
  | n + 1 => if size (kept f n).2 < size (f n) then (n, f n) else kept f n

/-- `j` is the first of the places up to `n` whose score is largest in size. -/
def First (f : Nat → Rat) (n j : Nat) : Prop :=
  j ≤ n ∧ (∀ i, i ≤ n → f i * f i ≤ f j * f j) ∧ ∀ i, i < j → f i * f i < f j * f j

theorem kept_first (f : Nat → Rat) (n : Nat) :
    (kept f (n + 1)).2 = f (kept f (n + 1)).1 ∧ First f n (kept f (n + 1)).1 := by
  induction n with
  | zero =>
    have p := square_nonneg (f 0)
    have only : ∀ i, i ≤ 0 → f i * f i ≤ f 0 * f 0 := by
      intro i hi
      have e : i = 0 := by omega
      rw [e]; exact Rat.le_refl
    by_cases h : size 0 < size (f 0)
    · simp only [kept, h, ite_true]
      exact ⟨trivial, by omega, only, fun i hi => by omega⟩
    · simp only [kept, h, ite_false]
      rw [size_lt] at h
      have z : f 0 = 0 := by
        have : f 0 * f 0 = 0 := by grind
        rcases Rat.mul_eq_zero.mp this with e | e <;> exact e
      exact ⟨z.symm, by omega, only, fun i hi => by omega⟩
  | succ n ih =>
    rw [kept]
    generalize kept f (n + 1) = b at ih
    obtain ⟨v, low, all, before⟩ := ih
    by_cases h : size b.2 < size (f (n + 1))
    · simp only [h, ite_true]
      rw [size_lt, v] at h
      refine ⟨trivial, Nat.le_refl _, fun i hi => ?_, fun i hi => ?_⟩
      · by_cases e : i = n + 1
        · subst e; exact Rat.le_refl
        · have := all i (by omega); grind
      · have := all i (by omega); grind
    · simp only [h, ite_false]
      rw [size_lt, v] at h
      refine ⟨v, by omega, fun i hi => ?_, before⟩
      by_cases e : i = n + 1
      · subst e; grind
      · exact all i (by omega)

/-! ## The whole run -/

/-- The score of a place. -/
def score (x p : List Rat) (n : Nat) : Rat := dot (x.drop n) p

/-- What the script answers: the place, the strength, the energy of the pulse, what is left, and for every place its
score and the best place so far. -/
structure Found where
  place : Nat
  strength : Rat
  power : Rat
  left : Rat
  scores : List Rat
  bests : List Nat
  deriving DecidableEq

def run (x p : List Rat) : Option Found :=
  if x.length < p.length ∨ energy p = 0 then none
  else
    let places := x.length - p.length + 1
    let best := kept (score x p) places
    some {
      place := best.1
      strength := best.2 / energy p
      power := energy p
      left := energy (less (best.2 / energy p) (x.drop best.1) p)
      scores := (List.range places).map (score x p)
      bests := (List.range places).map fun n => (kept (score x p) (n + 1)).1 }

/-- The whole signal with the pulse taken off at place `n`, at strength `a`. -/
def off (a : Rat) : Nat → List Rat → List Rat → List Rat
  | 0, x :: xs, p :: ps => (x - a * p) :: off a 0 xs ps
  | 0, xs, _ => xs
  | n + 1, x :: xs, ps => x :: off a n xs ps
  | _ + 1, [], _ => []

theorem off_over (a : Rat) (n : Nat) (x p : List Rat) (h : n + p.length ≤ x.length) :
    energy (off a n x p) = energy x - 2 * a * score x p n + a * a * energy p := by
  simp only [energy, score]
  induction x generalizing n p with
  | nil =>
    simp only [List.length_nil, Nat.le_zero_eq, Nat.add_eq_zero_iff, List.length_eq_zero_iff] at h
    obtain ⟨rfl, rfl⟩ := h
    simp only [off, List.drop_nil, dot]; grind
  | cons x xs ih => cases n with
    | zero => cases p with
      | nil => simp only [off, List.drop_zero, dot]; grind
      | cons p ps =>
        have := ih 0 ps (by simp at h; omega)
        simp only [off, List.drop_zero, dot] at *
        rw [this]; grind
    | succ n =>
      have := ih n p (by simp at h; omega)
      simp only [off, List.drop_succ_cons, dot] at *
      rw [this]; grind

theorem run_none (x p : List Rat) : run x p = none ↔ x.length < p.length ∨ energy p = 0 := by
  unfold run; split <;> simp [*]

theorem run_right (x p : List Rat) (r : Found) (h : run x p = some r) :
    r.bests.length = x.length - p.length + 1
      ∧ (∀ n, (inside : n < r.bests.length) → First (score x p) n r.bests[n])
      ∧ First (score x p) (x.length - p.length) r.place
      ∧ r.strength * energy p = score x p r.place
      ∧ ∀ a n, n + p.length ≤ x.length → energy (off r.strength r.place x p) ≤ energy (off a n x p) := by
  unfold run at h
  split at h
  · simp at h
  · rename_i fine
    have short : p.length ≤ x.length := by omega
    have some : energy p ≠ 0 := fun e => fine (Or.inr e)
    have pos : 0 < energy p := by have := energy_nonneg p; grind
    injection h with h
    subst h
    have k := kept_first (score x p) (x.length - p.length)
    simp only
    generalize kept (score x p) (x.length - p.length + 1) = b at k
    have q : b.2 / energy p * energy p = score x p b.1 := by rw [← k.1]; exact Rat.div_mul_cancel some
    refine ⟨by simp, fun n inside => ?_, k.2, q, fun a n hn => ?_⟩
    · simp only [List.getElem_map, List.getElem_range]
      exact (kept_first (score x p) n).2
    · have low := k.2.1
      rw [off_over _ _ x p (by omega), off_over _ _ x p hn, ← q]
      have most := k.2.2.1 n (by omega)
      rw [← q] at most
      generalize b.2 / energy p = c at *
      generalize score x p n = s at *
      generalize energy p = e at *
      have sq := square_nonneg (a * e - s)
      by_cases d : 0 ≤ a * a * e - 2 * a * s + c * c * e
      · grind
      · have := Rat.mul_pos (show 0 < -(a * a * e - 2 * a * s + c * c * e) by grind) pos
        grind

/-! ## The reference cases -/

def whole (v : List Int) : List Rat := v.map fun (n : Int) => (n : Rat)

/-- What a case states: that `run` answers with the energy of the pulse, the score of every place, the best place so
far at each, the place found, and the strength and what is left there as fractions. -/
def Answers (samples pulse : List Int) (sum : Int) (all : List Int) (bests : List Nat) (place : Nat)
    (strength left : List Int) : Prop :=
  (0 < strength.getD 1 0 ∧ 0 < left.getD 1 0) ∧
  run (whole samples) (whole pulse) = some {
    place := place
    strength := ((strength.getD 0 0 : Int) : Rat) / ((strength.getD 1 0 : Int) : Rat)
    power := (sum : Rat)
    left := ((left.getD 0 0 : Int) : Rat) / ((left.getD 1 0 : Int) : Rat)
    scores := whole all
    bests := bests }

example : Answers [0, 1, 1, 0] [1, 1] 2 [1, 2, 1] [0, 1, 1] 1 [1, 1] [0, 1] := by unfold Answers; decide +kernel

end Algoglyph.MatchedFilter
