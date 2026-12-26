/-!
# The Moog ladder filter, in Lean 4

What `algorithm.rhai` rests on, over fractions, in Lean 4 core (no Mathlib). Four equal stages in a row, each
summing by the rule of the trapezium; `g` is how hard they are pulled and `r` how much of what leaves the last is
taken off what enters the first.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `loop_closed`: what enters the ladder is the sample less `r` times what leaves it in the same instant, so the
  loop has no delay in it.
- `stage_follows`: each stage moves by `g` times how far its input is ahead of it, half of it before and half now.
- `only_answer`: nothing else satisfies these five equations, for every `g` and `r` not below zero.
- `superposed`: a weighed sum of sounds, from weighed sums of what is held, gives that sum of answers.
- `constant_stays`: a constant that has settled leaves every stage as `x / (1 + r)`, and goes on doing so.
- `at_the_cutoff` and `sings_only_at_four`: the squared size of `(1 + i w)⁴ + r` is `(4 - r)²` at the cut-off,
  `w = 1`, and it is zero only there and only for `r = 4`: no other tone keeps itself alive.
- The reference cases (`cases.lean`): what enters and what leaves every stage, for every sample, exactly.

Not proved:
- That the gain at `w` is one over that size, that a click dies away below four, what happens when `g` moves,
  that `g` is the tangent of the wanted cut-off, anything about rounding, or that `algorithm.rhai` computes this
  model.
-/

namespace Algoglyph.MoogLadderFilter

/-- What the four stages hold. -/
structure Held where
  a : Rat
  b : Rat
  c : Rat
  d : Rat

/-- What enters the ladder and what leaves each stage. -/
@[ext] structure Parts where
  fed : Rat
  first : Rat
  second : Rat
  third : Rat
  value : Rat

/-- What leaves one stage: a share of what enters and the rest from what it holds. -/
def stage (g held into : Rat) : Rat := (g * into + held) / (1 + g)

/-- What the ladder would give if nothing entered. -/
def brings (g : Rat) (s : Held) : Rat := stage g s.d (stage g s.c (stage g s.b (stage g s.a 0)))

/-- The loop solved for one sample. -/
def parts (g r : Rat) (s : Held) (x : Rat) : Parts :=
  let share := g / (1 + g)
  let fed := (x - r * brings g s) / (1 + r * (share * share * (share * share)))
  let first := stage g s.a fed
  let second := stage g s.b first
  let third := stage g s.c second
  { fed := fed, first := first, second := second, third := third, value := stage g s.d third }

/-- What the stages hold after it. -/
def after (g r : Rat) (s : Held) (x : Rat) : Held :=
  let p := parts g r s x
  ⟨p.first + g * (p.fed - p.first), p.second + g * (p.first - p.second), p.third + g * (p.second - p.third),
    p.value + g * (p.third - p.value)⟩

theorem square_nonneg (v : Rat) : 0 ≤ v * v := by
  by_cases h : 0 ≤ v
  · exact Rat.mul_nonneg h h
  · have := Rat.mul_nonneg (show 0 ≤ -v by grind) (show 0 ≤ -v by grind)
    grind

/-- A stage's output is the one number the trapezium rule allows. -/
theorem stage_eq (g held into y : Rat) (hg : 0 ≤ g) : y = stage g held into ↔ y = held + g * (into - y) := by
  have q : stage g held into * (1 + g) = g * into + held := Rat.div_mul_cancel (by grind)
  constructor
  · intro h; rw [← h] at q; grind
  · intro h
    have e : (y - stage g held into) * (1 + g) = 0 := by grind
    rcases Rat.mul_eq_zero.mp e with e | e <;> grind

theorem stage_follows (g r : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) :
    let p := parts g r s x
    p.first = s.a + g * (p.fed - p.first) ∧ p.second = s.b + g * (p.first - p.second)
      ∧ p.third = s.c + g * (p.second - p.third) ∧ p.value = s.d + g * (p.third - p.value) :=
  ⟨(stage_eq _ _ _ _ hg).mp rfl, (stage_eq _ _ _ _ hg).mp rfl, (stage_eq _ _ _ _ hg).mp rfl,
    (stage_eq _ _ _ _ hg).mp rfl⟩

/-- A stage is a share of what enters and what it would give by itself. -/
theorem stage_split (g held u v : Rat) : stage g held (u + v) = g / (1 + g) * u + stage g held v := by
  unfold stage; grind

theorem value_split (g : Rat) (s : Held) (u : Rat) :
    stage g s.d (stage g s.c (stage g s.b (stage g s.a u)))
      = g / (1 + g) * (g / (1 + g)) * (g / (1 + g) * (g / (1 + g))) * u + brings g s := by
  unfold brings
  rw [show stage g s.a u = g / (1 + g) * u + stage g s.a 0 by rw [← stage_split]; congr 1; grind,
    stage_split, stage_split, stage_split]
  grind

theorem divisor_positive (r q : Rat) (hr : 0 ≤ r) : 0 < 1 + r * (q * q * (q * q)) := by
  have := Rat.mul_nonneg hr (square_nonneg (q * q))
  grind

theorem loop_closed (g r : Rat) (s : Held) (x : Rat) (hr : 0 ≤ r) :
    (parts g r s x).fed = x - r * (parts g r s x).value := by
  have v : (parts g r s x).value = _ := value_split g s (parts g r s x).fed
  have h := divisor_positive r (g / (1 + g)) hr
  have q : (parts g r s x).fed * (1 + r * (g / (1 + g) * (g / (1 + g)) * (g / (1 + g) * (g / (1 + g)))))
      = x - r * brings g s := Rat.div_mul_cancel (by grind)
  rw [v]
  generalize g / (1 + g) = p at *
  grind

theorem only_answer (g r : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) (hr : 0 ≤ r) (p : Parts)
    (h0 : p.fed = x - r * p.value) (h1 : p.first = s.a + g * (p.fed - p.first))
    (h2 : p.second = s.b + g * (p.first - p.second)) (h3 : p.third = s.c + g * (p.second - p.third))
    (h4 : p.value = s.d + g * (p.third - p.value)) : p = parts g r s x := by
  have e1 := (stage_eq _ _ _ _ hg).mpr h1
  have e2 := (stage_eq _ _ _ _ hg).mpr h2
  have e3 := (stage_eq _ _ _ _ hg).mpr h3
  have e4 := (stage_eq _ _ _ _ hg).mpr h4
  have v := value_split g s p.fed
  rw [← e1, ← e2, ← e3, ← e4] at v
  have h := divisor_positive r (g / (1 + g)) hr
  have q : (parts g r s x).fed * (1 + r * (g / (1 + g) * (g / (1 + g)) * (g / (1 + g) * (g / (1 + g)))))
      = x - r * brings g s := Rat.div_mul_cancel (by grind)
  have same : p.fed = (parts g r s x).fed := by
    have e : (p.fed - (parts g r s x).fed)
        * (1 + r * (g / (1 + g) * (g / (1 + g)) * (g / (1 + g) * (g / (1 + g))))) = 0 := by
      rw [v] at h0
      generalize g / (1 + g) = k at *
      grind
    rcases Rat.mul_eq_zero.mp e with e | e <;> grind
  have s1 : p.first = (parts g r s x).first := by rw [e1, same]; rfl
  have s2 : p.second = (parts g r s x).second := by rw [e2, s1]; rfl
  have s3 : p.third = (parts g r s x).third := by rw [e3, s2]; rfl
  have s4 : p.value = (parts g r s x).value := by rw [e4, s3]; rfl
  exact Parts.ext same s1 s2 s3 s4

/-- Two states weighed by `c` and `d`. -/
def weigh (c d : Rat) (s t : Held) : Held :=
  ⟨c * s.a + d * t.a, c * s.b + d * t.b, c * s.c + d * t.c, c * s.d + d * t.d⟩

theorem superposed (g r c d : Rat) (s t : Held) (x z : Rat) (hg : 0 ≤ g) (hr : 0 ≤ r) :
    let p := parts g r s x
    let q := parts g r t z
    parts g r (weigh c d s t) (c * x + d * z) = ⟨c * p.fed + d * q.fed, c * p.first + d * q.first,
      c * p.second + d * q.second, c * p.third + d * q.third, c * p.value + d * q.value⟩ := by
  intro p q
  have hp := stage_follows g r s x hg
  have hq := stage_follows g r t z hg
  have lp := loop_closed g r s x hr
  have lq := loop_closed g r t z hr
  obtain ⟨p1, p2, p3, p4⟩ := hp
  obtain ⟨q1, q2, q3, q4⟩ := hq
  -- each equation is c times that of the one and d times that of the other
  have both : ∀ {a a' b b' : Rat}, a = a' → b = b' → c * a + d * b = c * a' + d * b' := by
    intro a a' b b' h k; rw [h, k]
  have w0 := both lp lq
  have w1 := both p1 q1
  have w2 := both p2 q2
  have w3 := both p3 q3
  have w4 := both p4 q4
  clear p1 p2 p3 p4 q1 q2 q3 q4 lp lq both
  refine (only_answer g r _ _ hg hr _ ?_ ?_ ?_ ?_ ?_).symm <;> simp only [weigh, p, q] at *
  · rw [w0]; grind
  · rw [w1]; grind
  · rw [w2]; grind
  · rw [w3]; grind
  · rw [w4]; grind

theorem constant_stays (g r x : Rat) (hg : 0 ≤ g) (hr : 0 ≤ r) :
    let y := x / (1 + r)
    parts g r ⟨y, y, y, y⟩ x = ⟨y, y, y, y, y⟩ ∧ after g r ⟨y, y, y, y⟩ x = ⟨y, y, y, y⟩ := by
  intro y
  have e : y * (1 + r) = x := Rat.div_mul_cancel (by grind)
  have p : parts g r ⟨y, y, y, y⟩ x = ⟨y, y, y, y, y⟩ := by
    refine (only_answer g r _ _ hg hr _ ?_ ?_ ?_ ?_ ?_).symm <;> simp only <;> grind
  refine ⟨p, ?_⟩
  simp only [after, p, Held.mk.injEq]
  grind

/-- The squared size of `(1 + i w) ^ 4 + r`: its real part and its imaginary part. -/
def size (r w : Rat) : Rat :=
  (1 - 6 * (w * w) + w * w * (w * w) + r) * (1 - 6 * (w * w) + w * w * (w * w) + r)
    + 4 * w * (1 - w * w) * (4 * w * (1 - w * w))

theorem at_the_cutoff (r : Rat) : size r 1 = (4 - r) * (4 - r) := by unfold size; grind

theorem sings_only_at_four (r w : Rat) (hr : 0 ≤ r) (h : size r w = 0) : w * w = 1 ∧ r = 4 := by
  unfold size at h
  have p := square_nonneg (1 - 6 * (w * w) + w * w * (w * w) + r)
  have q := square_nonneg (4 * w * (1 - w * w))
  have im : 4 * w * (1 - w * w) = 0 := by
    have : 4 * w * (1 - w * w) * (4 * w * (1 - w * w)) = 0 := by grind
    rcases Rat.mul_eq_zero.mp this with e | e <;> exact e
  have re : 1 - 6 * (w * w) + w * w * (w * w) + r = 0 := by
    have : (1 - 6 * (w * w) + w * w * (w * w) + r) * (1 - 6 * (w * w) + w * w * (w * w) + r) = 0 := by grind
    rcases Rat.mul_eq_zero.mp this with e | e <;> exact e
  clear h p q
  rcases Rat.mul_eq_zero.mp im with e | e
  · have z : w = 0 := by grind
    subst z; grind
  · have o : w * w = 1 := by grind
    rw [o] at re
    exact ⟨o, by grind⟩

/-! ## The reference cases -/

def run (r : Rat) : Held → List (Rat × Rat) → List Rat
  | _, [] => []
  | s, (g, x) :: rest =>
    let p := parts g r s x
    p.fed :: p.first :: p.second :: p.third :: p.value :: run r (after g r s x) rest

/-- `nums` over `dens`. -/
def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: the resonance as a fraction, a pull for each sample as fractions, whole samples, and what
entered and what left each stage, for every sample in turn, as fractions. -/
def Answers (resonance pullNums pullDens samples nums dens : List Int) : Prop :=
  run (((resonance.getD 0 0 : Int) : Rat) / ((resonance.getD 1 1 : Int) : Rat)) ⟨0, 0, 0, 0⟩
    ((fractions pullNums pullDens).zip (samples.map fun (v : Int) => (v : Rat))) = fractions nums dens

end Algoglyph.MoogLadderFilter
