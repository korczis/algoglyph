/-!
# The Moog ladder filter, in Lean 4

A model of `algorithm.rhai` over fractions, in Lean 4 core (no Mathlib): `turn` is its loop body, statement by
statement, and `run` the whole of it. Four equal stages stand in a row, each summing by the rule of the trapezium; `g`
is how hard they are pulled and `r` how much of what leaves the last is taken off what enters the first. The pull is
given; the script takes it as a tangent.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `turn_is`: the script's shares and half steps give what `parts` and `after` say in one formula each.
- `loop_closed`: what enters the ladder is the sample less `r` times what leaves it in the same instant, so the
  loop has no delay in it.
- `stage_follows`: each stage moves by `g` times how far its input is ahead of it, half of it before and half now.
- `only_answer`: nothing else satisfies these five equations, for every `g` and `r` not below zero.
- `run_only`: for a whole signal, with a pull that may change at every sample, `run` is the one list that satisfies the
  equations between each sample and the one before it, which are those the script's own check asks for.
- `superposed`: a weighed sum of sounds, from weighed sums of what is held, gives that sum of answers.
- `constant_stays`: a constant that has settled leaves every stage as `x / (1 + r)`, and goes on doing so.
- `keeps_on`: with a steady pull above zero and nothing entering, some state goes on as a tone of `w` times the cut-off,
  neither louder nor softer, just when `size r w`, the squared size of `(1 + i w)⁴ + r`, is zero; and
  `sings_only_at_four`: that is so only at the cut-off, `w = 1` or `-1`, and only for `r = 4`.
- The reference cases (`cases.lean`): what enters and what leaves every stage, for every sample, exactly.

Here `w` is the ratio of the tangents of half a turn of the tone and of the cut-off, which is one just at the cut-off.

Not proved:
- That the gain at `w` is one over the root of `size` (it is, and for `r` below four it is highest a little below the
  cut-off), that a click dies away below four, that the pull is the tangent of the wanted cut-off, the limits the script
  sets its input, anything about rounding, or that `algorithm.rhai` computes this model.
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

/-! ## A tone that keeps itself alive -/

/-- The cosine of the angle a tone turns through in one sample, for the pull `g` and `w` times the cut-off. -/
def turned (g w : Rat) : Rat := (1 - g * w * (g * w)) / (1 + g * w * (g * w))

theorem turned_eq (g w : Rat) : turned g w * (1 + g * w * (g * w)) = 1 - g * w * (g * w) :=
  Rat.div_mul_cancel (by have := square_nonneg (g * w); grind)

/-- One coordinate of two turns: `a` and `b` are what a stage moves by, now and one sample later. -/
theorem one_stage (g c v u m n q mm : Rat) (hc : c * (1 + v) = 1 - v)
    (step : q - g * n = u + g * m) (wave : q + g * n = 2 * c * (u + g * m) - (u - g * m))
    (again : 2 * n = 2 * c * (m + g * mm) + 2 * g * mm) : g * g * mm = -(v * u) := by
  have e1 : 2 * g * n = 2 * c * (u + g * m) - 2 * u := by grind
  have e2 : g * (2 * c * (m + g * mm) + 2 * g * mm) = 2 * c * (u + g * m) - 2 * u := by rw [← again]; grind
  have e3 : (1 + c) * (g * g * mm) = (c - 1) * u := by grind
  have e4 : (1 + v) * ((1 + c) * (g * g * mm)) = (1 + v) * ((c - 1) * u) := by rw [e3]
  have f1 : (1 + c) * (1 + v) = 2 := by grind
  have f2 : (c - 1) * (1 + v) = -(2 * v) := by grind
  grind

/-- Four numbers that turn back on themselves with the square of `w` do so only where `size` is nought. -/
theorem ring_closes (r w a b c d : Rat) (hd : d ≠ 0)
    (h1 : -r * (c - d) - (-r * d - a) = -(w * w * a)) (h2 : -r * d - a - (a - b) = -(w * w * b))
    (h3 : a - b - (b - c) = -(w * w * c)) (h4 : b - c - (c - d) = -(w * w * d)) : size r w = 0 := by
  have eb : b = 2 * c - (1 + w * w) * d := by grind
  have ea : a = 2 * b - (1 + w * w) * c := by grind
  subst eb; subst ea
  have p : (4 - 4 * (w * w)) * c = (4 * (1 + w * w) - (1 + w * w) * (1 + w * w) - r) * d := by grind
  have q : (4 * (1 + w * w) - (1 + w * w) * (1 + w * w) - r) * c
      = (2 * ((1 + w * w) * (1 + w * w)) - 2 * r) * d := by grind
  have z : size r w * d = 0 := by
    have e : size r w = (4 * (1 + w * w) - (1 + w * w) * (1 + w * w) - r)
        * (4 * (1 + w * w) - (1 + w * w) * (1 + w * w) - r)
        - (4 - 4 * (w * w)) * (2 * ((1 + w * w) * (1 + w * w)) - 2 * r) := by unfold size; grind
    rw [e]
    generalize 4 * (1 + w * w) - (1 + w * w) * (1 + w * w) - r = m at *
    generalize 2 * ((1 + w * w) * (1 + w * w)) - 2 * r = n at *
    generalize 4 - 4 * (w * w) = k at *
    have : m * (m * d) = k * (n * d) := by rw [← p, ← q]; grind
    grind
  rcases Rat.mul_eq_zero.mp z with z | z
  · exact z
  · exact absurd z hd

theorem keeps_on (g r w : Rat) (hg : 0 < g) (hr : 0 ≤ r) :
    (∃ s, (parts g r s 0).value ≠ 0 ∧
      after g r (after g r s 0) 0 = weigh (2 * turned g w) (-1) (after g r s 0) s) ↔ size r w = 0 := by
  have hc := turned_eq g w
  have hv := square_nonneg (g * w)
  constructor
  · rintro ⟨s, some, wave⟩
    have lp := loop_closed g r s 0 hr
    have fp := stage_follows g r s 0 (Rat.le_of_lt hg)
    generalize e : after g r s 0 = t at wave
    have lq := loop_closed g r t 0 hr
    have fq := stage_follows g r t 0 (Rat.le_of_lt hg)
    have w1 := congrArg Held.a wave
    have w2 := congrArg Held.b wave
    have w3 := congrArg Held.c wave
    have w4 := congrArg Held.d wave
    have t1 := congrArg Held.a e
    have t2 := congrArg Held.b e
    have t3 := congrArg Held.c e
    have t4 := congrArg Held.d e
    clear wave e
    simp only [after, weigh] at fp fq w1 w2 w3 w4 t1 t2 t3 t4
    generalize parts g r t 0 = q at *
    generalize parts g r s 0 = p at *
    obtain ⟨p1, p2, p3, p4⟩ := fp
    obtain ⟨q1, q2, q3, q4⟩ := fq
    have back : ∀ {u mm : Rat}, g * g * mm = -(g * w * (g * w) * u) → mm = -(w * w * u) := by
      intro u mm e
      have z : g * (g * (mm + w * w * u)) = 0 := by grind
      rcases Rat.mul_eq_zero.mp z with z | z
      · grind
      · rcases Rat.mul_eq_zero.mp z with z | z <;> grind
    have twice : ∀ {y n u m s t : Rat}, y = t + g * n → y + g * n = 2 * turned g w * t + -1 * s → u + g * m = t →
        u = s + g * m → y = turned g w * (u + g * m) + g * m := by
      intro y n u m s t a b c d; rw [c]; grind
    have d1 := twice q1 w1 t1 p1
    have d2 := twice q2 w2 t2 p2
    have d3 := twice q3 w3 t3 p3
    have d4 := twice q4 w4 t4 p4
    have d0 : q.fed = turned g w * (p.fed + g * (-r * (p.third - p.value))) + g * (-r * (p.third - p.value)) := by
      rw [lq, lp, d4]; grind
    have s1 := one_stage g (turned g w) (g * w * (g * w)) p.first (p.fed - p.first) (q.fed - q.first) q.first
      (-r * (p.third - p.value) - (p.fed - p.first)) hc (by rw [t1]; grind) (by rw [w1, t1]; grind) (by rw [d0, d1]; grind)
    have s2 := one_stage g (turned g w) (g * w * (g * w)) p.second (p.first - p.second) (q.first - q.second) q.second
      (p.fed - p.first - (p.first - p.second)) hc (by rw [t2]; grind) (by rw [w2, t2]; grind) (by rw [d1, d2]; grind)
    have s3 := one_stage g (turned g w) (g * w * (g * w)) p.third (p.second - p.third) (q.second - q.third) q.third
      (p.first - p.second - (p.second - p.third)) hc (by rw [t3]; grind) (by rw [w3, t3]; grind) (by rw [d2, d3]; grind)
    have s4 := one_stage g (turned g w) (g * w * (g * w)) p.value (p.third - p.value) (q.third - q.value) q.value
      (p.second - p.third - (p.third - p.value)) hc (by rw [t4]; grind) (by rw [w4, t4]; grind) (by rw [d3, d4]; grind)
    have fed : p.fed = -r * p.value := by grind
    rw [fed] at s1 s2
    exact ring_closes r w p.first p.second p.third p.value some (back s1) (back s2) (back s3) (back s4)
  · intro h
    obtain ⟨one, four⟩ := sings_only_at_four r w hr h
    subst four
    have sq : g * w * (g * w) = g * g := by grind
    rw [sq] at hc
    generalize turned g w = c at *
    have now : parts g 4 ⟨-4, -2 + 2 * g, 2 * g, 1 + g⟩ 0 = ⟨-4, -4, -2, 0, 1⟩ :=
      (only_answer g 4 _ 0 (Rat.le_of_lt hg) hr _ (by grind) (by grind) (by grind) (by grind) (by grind)).symm
    have held : after g 4 ⟨-4, -2 + 2 * g, 2 * g, 1 + g⟩ 0 = ⟨-4, -2 - 2 * g, -(2 * g), 1 - g⟩ := by
      simp only [after, now, Held.mk.injEq]; exact ⟨by grind, by grind, by grind, by grind⟩
    have next : parts g 4 ⟨-4, -2 - 2 * g, -(2 * g), 1 - g⟩ 0
        = ⟨-4 * (c - g * (1 + c)), -4 * c, -2 * c - 2 * (g * (1 + c)), -2 * (g * (1 + c)), c - g * (1 + c)⟩ :=
      (only_answer g 4 _ 0 (Rat.le_of_lt hg) hr _ (by grind) (by grind) (by grind) (by grind) (by grind)).symm
    refine ⟨⟨-4, -2 + 2 * g, 2 * g, 1 + g⟩, by rw [now]; decide, ?_⟩
    rw [held]
    simp only [after, next, weigh, Held.mk.injEq]
    exact ⟨by grind, by grind, by grind, by grind⟩

/-! ## The script, statement by statement -/

/-- What the loop body does with one sample. -/
def turn (g r : Rat) (s : Held) (x : Rat) : Parts × Held :=
  let share := g / (1 + g)
  let brings := share * 0 + s.a / (1 + g)
  let brings := share * brings + s.b / (1 + g)
  let brings := share * brings + s.c / (1 + g)
  let brings := share * brings + s.d / (1 + g)
  let fed := (x - r * brings) / (1 + r * (share * share * (share * share)))
  let half := share * (fed - s.a)
  let first := s.a + half
  let a := first + half
  let half := share * (first - s.b)
  let second := s.b + half
  let b := second + half
  let half := share * (second - s.c)
  let third := s.c + half
  let c := third + half
  let half := share * (third - s.d)
  let value := s.d + half
  let d := value + half
  (⟨fed, first, second, third, value⟩, ⟨a, b, c, d⟩)

theorem share_form (g h u : Rat) (hg : 0 ≤ g) :
    g / (1 + g) * u + h / (1 + g) = stage g h u ∧ h + g / (1 + g) * (u - h) = stage g h u
      ∧ stage g h u + g / (1 + g) * (u - h) = stage g h u + g * (u - stage g h u) := by
  have one := Rat.mul_inv_cancel (1 + g) (by grind)
  have a : g / (1 + g) * u + h / (1 + g) = stage g h u := by unfold stage; simp only [Rat.div_def]; grind
  have b : h + g / (1 + g) * (u - h) = stage g h u := by unfold stage; simp only [Rat.div_def]; grind
  have c := (stage_eq g h u _ hg).mp rfl
  exact ⟨a, b, by grind⟩

theorem turn_is (g r : Rat) (s : Held) (x : Rat) (hg : 0 ≤ g) : turn g r s x = (parts g r s x, after g r s x) := by
  simp only [turn, (share_form g _ _ hg).1]
  have f : (x - r * stage g s.d (stage g s.c (stage g s.b (stage g s.a 0))))
      / (1 + r * (g / (1 + g) * (g / (1 + g)) * (g / (1 + g) * (g / (1 + g))))) = (parts g r s x).fed := rfl
  rw [f]
  simp only [(share_form g _ _ hg).2.1, (share_form g _ _ hg).2.2]
  rfl

/-! ## The whole run -/

/-- Every sample in turn, each with its pull. -/
def walk (r : Rat) : Held → List (Rat × Rat) → List Parts
  | _, [] => []
  | s, (g, x) :: rest => let t := turn g r s x; t.1 :: walk r t.2 rest

/-- What is held after the outputs `q` at the pull `k`. -/
def holds (k : Rat) (q : Parts) : Held :=
  ⟨q.first + k * (q.fed - q.first), q.second + k * (q.first - q.second), q.third + k * (q.second - q.third),
    q.value + k * (q.third - q.value)⟩

/-- The equations between every sample and the one before it, whose pull was `k` and whose outputs were `q`. -/
def Follows (r : Rat) : Rat → Parts → List (Rat × Rat) → List Parts → Prop
  | _, _, [], [] => True
  | k, q, (g, x) :: rest, p :: ps =>
    (p.fed + r * p.value = x
      ∧ p.first - q.first = g * (p.fed - p.first) + k * (q.fed - q.first)
      ∧ p.second - q.second = g * (p.first - p.second) + k * (q.first - q.second)
      ∧ p.third - q.third = g * (p.second - p.third) + k * (q.second - q.third)
      ∧ p.value - q.value = g * (p.third - p.value) + k * (q.third - q.value))
    ∧ Follows r g p rest ps
  | _, _, _, _ => False

theorem walk_only (r : Rat) (hr : 0 ≤ r) (k : Rat) (q : Parts) (sound : List (Rat × Rat))
    (hg : ∀ v ∈ sound, 0 ≤ v.1) (ps : List Parts) : Follows r k q sound ps ↔ ps = walk r (holds k q) sound := by
  induction sound generalizing k q ps with
  | nil => cases ps <;> simp [Follows, walk]
  | cons v rest ih =>
    obtain ⟨g, x⟩ := v
    have here : 0 ≤ g := hg (g, x) (by simp)
    have later := fun p ps => ih g p (fun v hv => hg v (by simp [hv])) ps
    cases ps with
    | nil => simp [Follows, walk]
    | cons p ps =>
      simp only [Follows, walk, turn_is g r _ x here, List.cons.injEq, later]
      have next : ∀ s, after g r s x = holds g (parts g r s x) := fun s => rfl
      rw [next]
      constructor
      · rintro ⟨⟨h0, h1, h2, h3, h4⟩, h5⟩
        have e := only_answer g r (holds k q) x here hr p (by grind) (by simp only [holds]; grind)
          (by simp only [holds]; grind) (by simp only [holds]; grind) (by simp only [holds]; grind)
        rw [← e]; exact ⟨rfl, h5⟩
      · rintro ⟨rfl, h5⟩
        refine ⟨?_, h5⟩
        have l := loop_closed g r (holds k q) x hr
        obtain ⟨a, b, c, d⟩ := stage_follows g r (holds k q) x here
        generalize parts g r (holds k q) x = p at *
        simp only [holds] at a b c d
        exact ⟨by grind, by grind, by grind, by grind, by grind⟩

/-- The samples, each with its pull: one pull for all of them, or one for each. -/
def paired (pulls samples : List Rat) : List (Rat × Rat) :=
  if pulls.length = 1 then samples.map fun x => (pulls.getD 0 0, x) else pulls.zip samples

def run (r : Rat) (pulls samples : List Rat) : Option (List Parts) :=
  if samples = [] ∨ (pulls.length ≠ 1 ∧ pulls.length ≠ samples.length) then none
  else some (walk r ⟨0, 0, 0, 0⟩ (paired pulls samples))

theorem run_only (r : Rat) (hr : 0 ≤ r) (pulls samples : List Rat) (hg : ∀ g ∈ pulls, 0 ≤ g) (some : samples ≠ [])
    (fit : pulls.length = 1 ∨ pulls.length = samples.length) (ps : List Parts) :
    run r pulls samples = Option.some ps ↔ Follows r 0 ⟨0, 0, 0, 0, 0⟩ (paired pulls samples) ps := by
  have g : ∀ v ∈ paired pulls samples, 0 ≤ v.1 := by
    intro v hv
    unfold paired at hv
    split at hv
    · match pulls, hg with
      | [], _ => simp at *
      | p :: _, hg =>
        simp only [List.mem_map, List.getD_cons_zero] at hv
        obtain ⟨_, _, rfl⟩ := hv
        exact hg p (by simp)
    · exact hg v.1 (List.of_mem_zip hv).1
  have still : holds 0 ⟨0, 0, 0, 0, 0⟩ = ⟨0, 0, 0, 0⟩ := by simp only [holds]; congr 1 <;> grind
  rw [walk_only r hr 0 _ _ g, still]
  unfold run
  rw [ite_eq_right (by rintro (h | h); exact some h; omega)]
  simp only [Option.some.injEq]
  exact eq_comm

/-! ## The reference cases -/

/-- `nums` over `dens`. -/
def fractions (nums dens : List Int) : List Rat := List.zipWith (fun (n d : Int) => (n : Rat) / (d : Rat)) nums dens

/-- What a case states: the resonance as a fraction, one pull or one for each sample as fractions, whole samples, and
what `run` says entered and left each stage, for every sample in turn, as fractions. -/
def Answers (resonance pullNums pullDens samples nums dens : List Int) : Prop :=
  (nums.length = dens.length ∧ pullNums.length = pullDens.length ∧ 0 < resonance.getD 1 0
      ∧ (∀ d ∈ dens, 0 < d) ∧ ∀ d ∈ pullDens, 0 < d) ∧
    (run (((resonance.getD 0 0 : Int) : Rat) / ((resonance.getD 1 0 : Int) : Rat)) (fractions pullNums pullDens)
        (samples.map fun (v : Int) => (v : Rat))).map
      (fun ps => ps.flatMap fun p => [p.fed, p.first, p.second, p.third, p.value]) = some (fractions nums dens)

example : Answers [0, 1] [1] [1] [16, 0] [16, 8, 4, 2, 1, 0, 8, 8, 6, 4] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] := by
  unfold Answers; decide +kernel

end Algoglyph.MoogLadderFilter
