/-!
# Orientation and segment intersection

Points on the integer grid, in Lean 4 core (no Mathlib), the orientation of three points as one
cross product, and the segment test of `algorithm.rhai` as the Boolean `intersects`: two segments
cross when each one's endpoints lie strictly on opposite sides of the other's line, and touch when
a zero test puts an endpoint inside the other segment's bounding box. A common point of segments
ab and cd is stated with no division (`Meet`): a scale D > 0 and steps 0 ≤ T, U ≤ D with
D·a + T·(b − a) = D·c + U·(d − c), coordinate by coordinate.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `orient_swap`, `orient_cycle`, `orient_translate`, `orient_self`: swapping two points negates
  the orientation, rotating the three keeps it, a common shift keeps it, and a repeated point
  makes it zero.
- `crossing_meets`: endpoints strictly on opposite sides, both ways, give a common point; its
  steps are the orientations themselves, T = o₃ / (o₃ − o₄), with no division.
- `on_segment_of_orient`: a point with orientation zero inside the bounding box lies on the
  segment.
- `intersects_sound`: whenever the test `intersects` says yes, the segments meet.
- `same_side_apart`, `same_side_apart'`: both endpoints of one segment strictly on one side of the
  other's line, and the two share no point.
- `beyond_apart`: on a common line, a segment that lies wholly past the other's end shares no
  point with it.
- `intersects_complete`: the test misses nothing: two segments, each with two distinct ends, that
  share a point are found by it. A common point T of D steps along ab and U of D along cd makes the
  orientations of each segment's ends cancel, so they are opposite or one is zero; a zero puts an
  endpoint in the box, and on a common line an endpoint of one always lies in the box of the other.
- `intersects_iff_meet`: hence the test is exact.
- `reference_exact`: on the reference request of `algorithm.rhai` (`fn example()`), a pair of
  segments meets exactly when it is one of the six pairs the package returns: the listed pairs by
  `intersects_sound`, every other pair by a separation lemma, chosen and checked by `decide`.
- The reference cases (`cases.lean`): `hits` lists exactly the pairs `cases.json` states.

Not proved:
- That `algorithm.rhai` computes `intersects`: the script is a separate program; this file
  states the same test, and `algorithms/ccw-intersection/tests/ccw-intersection-package.test.ts`
  holds the script to the kernel, to an oracle that solves for the meeting point, and to its own
  `fn check`.
- The counts the result reports (`pairs_tested`, `orientation_tests`).
-/

namespace CcwIntersection

/-- A point of the integer grid. -/
abbrev P := Int × Int

/-- (b − a) × (c − a): positive when a, b, c turn counter-clockwise, zero when collinear. -/
def orient (a b c : P) : Int := (b.1 - a.1) * (c.2 - a.2) - (b.2 - a.2) * (c.1 - a.1)

theorem orient_swap (a b c : P) : orient a c b = -orient a b c := by unfold orient; grind

theorem orient_cycle (a b c : P) : orient b c a = orient a b c := by unfold orient; grind

theorem orient_translate (a b c : P) (dx dy : Int) :
    orient (a.1 + dx, a.2 + dy) (b.1 + dx, b.2 + dy) (c.1 + dx, c.2 + dy) = orient a b c := by
  unfold orient; grind

theorem orient_self (a c : P) : orient a a c = 0 := by unfold orient; grind

/-- Segments ab and cd share a point, stated without division. -/
def Meet (a b c d : P) : Prop :=
  ∃ D T U : Int, 0 < D ∧ 0 ≤ T ∧ T ≤ D ∧ 0 ≤ U ∧ U ≤ D ∧
    D * a.1 + T * (b.1 - a.1) = D * c.1 + U * (d.1 - c.1) ∧
    D * a.2 + T * (b.2 - a.2) = D * c.2 + U * (d.2 - c.2)

theorem meet_symm {a b c d : P} (h : Meet a b c d) : Meet c d a b := by
  obtain ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩ := h
  exact ⟨D, U, T, h0, h3, h4, h1, h2, hx.symm, hy.symm⟩

/-- The point p lies on the segment ab. -/
def OnSeg (a b p : P) : Prop :=
  ∃ D T : Int, 0 < D ∧ 0 ≤ T ∧ T ≤ D ∧
    D * p.1 = D * a.1 + T * (b.1 - a.1) ∧ D * p.2 = D * a.2 + T * (b.2 - a.2)

theorem opposite_of_mul_neg {x y : Int} (h : x * y < 0) : (x < 0 ∧ 0 < y) ∨ (0 < x ∧ y < 0) := by
  rcases Int.lt_trichotomy x 0 with hx | hx | hx <;>
    rcases Int.lt_trichotomy y 0 with hy | hy | hy
  · exact absurd h (Int.not_lt.mpr (Int.le_of_lt (Int.mul_pos_of_neg_of_neg hx hy)))
  · subst hy; simp at h
  · exact Or.inl ⟨hx, hy⟩
  · subst hx; simp at h
  · subst hx; simp at h
  · subst hx; simp at h
  · exact Or.inr ⟨hx, hy⟩
  · subst hy; simp at h
  · exact absurd h (Int.not_lt.mpr (Int.le_of_lt (Int.mul_pos hx hy)))

theorem orient_diff (a b c d : P) :
    orient a b c - orient a b d = -(orient c d a - orient c d b) := by unfold orient; grind

theorem orient_meet_x (a b c d : P) :
    orient c d a * b.1 - orient c d b * a.1 = orient a b d * c.1 - orient a b c * d.1 := by
  unfold orient; grind

theorem orient_meet_y (a b c d : P) :
    orient c d a * b.2 - orient c d b * a.2 = orient a b d * c.2 - orient a b c * d.2 := by
  unfold orient; grind

theorem crossing_meets {a b c d : P} (h₁ : orient a b c * orient a b d < 0)
    (h₂ : orient c d a * orient c d b < 0) : Meet a b c d := by
  have e := orient_diff a b c d
  have ex := orient_meet_x a b c d
  have ey := orient_meet_y a b c d
  generalize orient a b c = o₁ at *
  generalize orient a b d = o₂ at *
  generalize orient c d a = o₃ at *
  generalize orient c d b = o₄ at *
  rcases opposite_of_mul_neg h₂ with ⟨h3, h4⟩ | ⟨h3, h4⟩
  · refine ⟨o₄ - o₃, -o₃, o₁, by omega, by omega, by omega, ?_, ?_, ?_, ?_⟩
    · rcases opposite_of_mul_neg h₁ with ⟨_, _⟩ | ⟨_, _⟩ <;> omega
    · rcases opposite_of_mul_neg h₁ with ⟨_, _⟩ | ⟨_, _⟩ <;> omega
    · grind
    · grind
  · refine ⟨o₃ - o₄, o₃, -o₁, by omega, by omega, by omega, ?_, ?_, ?_, ?_⟩
    · rcases opposite_of_mul_neg h₁ with ⟨_, _⟩ | ⟨_, _⟩ <;> omega
    · rcases opposite_of_mul_neg h₁ with ⟨_, _⟩ | ⟨_, _⟩ <;> omega
    · grind
    · grind

theorem on_segment_of_orient {a b p : P} (h : orient a b p = 0)
    (hx : min a.1 b.1 ≤ p.1 ∧ p.1 ≤ max a.1 b.1) (hy : min a.2 b.2 ≤ p.2 ∧ p.2 ≤ max a.2 b.2) :
    OnSeg a b p := by
  unfold orient at h
  rcases Int.lt_trichotomy a.1 b.1 with h1 | h1 | h1
  · refine ⟨b.1 - a.1, p.1 - a.1, by omega, by omega, by omega, by grind, by grind⟩
  · rcases Int.lt_trichotomy a.2 b.2 with h2 | h2 | h2
    · refine ⟨b.2 - a.2, p.2 - a.2, by omega, by omega, by omega, by grind, by grind⟩
    · refine ⟨1, 0, by omega, by omega, by omega, by omega, by omega⟩
    · refine ⟨a.2 - b.2, a.2 - p.2, by omega, by omega, by omega, by grind, by grind⟩
  · refine ⟨a.1 - b.1, a.1 - p.1, by omega, by omega, by omega, by grind, by grind⟩

/-- Whether the signs of two orientations are strictly opposite. -/
def opposite (x y : Int) : Bool := (x < 0 && 0 < y) || (0 < x && y < 0)

/-- Whether p lies in the bounding box of the segment ab. -/
def within (p a b : P) : Bool :=
  min a.1 b.1 ≤ p.1 && p.1 ≤ max a.1 b.1 && min a.2 b.2 ≤ p.2 && p.2 ≤ max a.2 b.2

/-- The test of `algorithm.rhai`: four orientation tests and, on a zero, a box. -/
def intersects (a b c d : P) : Bool :=
  (opposite (orient a b c) (orient a b d) && opposite (orient c d a) (orient c d b)) ||
    (orient a b c == 0 && within c a b) || (orient a b d == 0 && within d a b) ||
    (orient c d a == 0 && within a c d) || (orient c d b == 0 && within b c d)

theorem mul_neg_of_opposite {x y : Int} (h : opposite x y = true) : x * y < 0 := by
  simp only [opposite, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq] at h
  rcases h with ⟨hx, hy⟩ | ⟨hx, hy⟩
  · exact Int.mul_neg_of_neg_of_pos hx hy
  · exact Int.mul_neg_of_pos_of_neg hx hy

theorem within_iff {p a b : P} (h : within p a b = true) :
    (min a.1 b.1 ≤ p.1 ∧ p.1 ≤ max a.1 b.1) ∧ (min a.2 b.2 ≤ p.2 ∧ p.2 ≤ max a.2 b.2) := by
  simp only [within, Bool.and_eq_true, decide_eq_true_eq] at h
  exact ⟨⟨h.1.1.1, h.1.1.2⟩, ⟨h.1.2, h.2⟩⟩

/-- c on ab: the segments meet at c. -/
theorem meet_of_on_c {a b c d : P} (h : OnSeg a b c) : Meet a b c d := by
  obtain ⟨D, T, h0, h1, h2, hx, hy⟩ := h
  exact ⟨D, T, 0, h0, h1, h2, by omega, by omega, by grind, by grind⟩

/-- d on ab: the segments meet at d. -/
theorem meet_of_on_d {a b c d : P} (h : OnSeg a b d) : Meet a b c d := by
  obtain ⟨D, T, h0, h1, h2, hx, hy⟩ := h
  exact ⟨D, T, D, h0, h1, h2, by omega, by omega, by grind, by grind⟩

theorem intersects_sound {a b c d : P} (h : intersects a b c d = true) : Meet a b c d := by
  simp only [intersects, Bool.or_eq_true, Bool.and_eq_true, beq_iff_eq] at h
  rcases h with (((⟨h1, h2⟩ | ⟨h1, h2⟩) | ⟨h1, h2⟩) | ⟨h1, h2⟩) | ⟨h1, h2⟩
  · exact crossing_meets (mul_neg_of_opposite h1) (mul_neg_of_opposite h2)
  · exact meet_of_on_c (on_segment_of_orient h1 (within_iff h2).1 (within_iff h2).2)
  · exact meet_of_on_d (on_segment_of_orient h1 (within_iff h2).1 (within_iff h2).2)
  · exact meet_symm (meet_of_on_c (on_segment_of_orient h1 (within_iff h2).1 (within_iff h2).2))
  · exact meet_symm (meet_of_on_d (on_segment_of_orient h1 (within_iff h2).1 (within_iff h2).2))

/-- Moving along cd by U of D steps moves the orientation from line ab by the same share. -/
theorem orient_along (a b c d : P) (D U : Int) :
    (b.1 - a.1) * (D * c.2 + U * (d.2 - c.2) - D * a.2) -
        (b.2 - a.2) * (D * c.1 + U * (d.1 - c.1) - D * a.1) =
      (D - U) * orient a b c + U * orient a b d := by
  unfold orient; grind

theorem same_side_apart {a b c d : P}
    (h : (0 < orient a b c ∧ 0 < orient a b d) ∨ (orient a b c < 0 ∧ orient a b d < 0)) :
    ¬ Meet a b c d := by
  rintro ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩
  have e := orient_along a b c d D U
  have z : (b.1 - a.1) * (D * c.2 + U * (d.2 - c.2) - D * a.2) -
      (b.2 - a.2) * (D * c.1 + U * (d.1 - c.1) - D * a.1) = 0 := by grind
  rw [z] at e
  generalize orient a b c = o₁ at *
  generalize orient a b d = o₂ at *
  rcases h with ⟨p1, p2⟩ | ⟨p1, p2⟩
  · by_cases hu : U = 0
    · subst hu
      have := Int.mul_pos h0 p1
      simp at e
      omega
    · have q1 : 0 ≤ (D - U) * o₁ := Int.mul_nonneg (by omega) (by omega)
      have q2 := Int.mul_pos (show 0 < U by omega) p2
      omega
  · by_cases hu : U = 0
    · subst hu
      have := Int.mul_neg_of_pos_of_neg h0 p1
      simp at e
      omega
    · have q1 : (D - U) * o₁ ≤ 0 := Int.mul_nonpos_of_nonneg_of_nonpos (by omega) (by omega)
      have q2 := Int.mul_neg_of_pos_of_neg (show 0 < U by omega) p2
      omega

theorem same_side_apart' {a b c d : P}
    (h : (0 < orient c d a ∧ 0 < orient c d b) ∨ (orient c d a < 0 ∧ orient c d b < 0)) :
    ¬ Meet a b c d :=
  fun m => same_side_apart h (meet_symm m)

/-- How far p lies along ab, scaled by |b − a|²: (b − a) · (p − a). -/
def along (a b p : P) : Int := (b.1 - a.1) * (p.1 - a.1) + (b.2 - a.2) * (p.2 - a.2)

theorem sq_nonneg (x : Int) : 0 ≤ x * x := by
  rcases Int.le_total 0 x with h | h
  · exact Int.mul_nonneg h h
  · have := Int.mul_nonneg (Int.neg_nonneg_of_nonpos h) (Int.neg_nonneg_of_nonpos h)
    rwa [Int.neg_mul_neg] at this

theorem along_meet (a b c d : P) (D U : Int) :
    (b.1 - a.1) * (D * c.1 + U * (d.1 - c.1) - D * a.1) +
        (b.2 - a.2) * (D * c.2 + U * (d.2 - c.2) - D * a.2) =
      (D - U) * along a b c + U * along a b d := by
  unfold along; grind

theorem beyond_apart {a b c d : P}
    (h : (along a b b < along a b c ∧ along a b b < along a b d) ∨
      (along a b c < 0 ∧ along a b d < 0)) : ¬ Meet a b c d := by
  rintro ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩
  have e := along_meet a b c d D U
  have z : (b.1 - a.1) * (D * c.1 + U * (d.1 - c.1) - D * a.1) +
      (b.2 - a.2) * (D * c.2 + U * (d.2 - c.2) - D * a.2) = T * along a b b := by
    have hx' : D * c.1 + U * (d.1 - c.1) - D * a.1 = T * (b.1 - a.1) := by grind
    have hy' : D * c.2 + U * (d.2 - c.2) - D * a.2 = T * (b.2 - a.2) := by grind
    rw [hx', hy']
    unfold along; grind
  rw [z] at e
  have rr : 0 ≤ along a b b := by
    unfold along
    have := sq_nonneg (b.1 - a.1)
    have := sq_nonneg (b.2 - a.2)
    grind
  generalize along a b b = r at *
  generalize along a b c = e₁ at *
  generalize along a b d = e₂ at *
  have t1 : T * r ≤ D * r := Int.mul_le_mul_of_nonneg_right h2 rr
  have t2 : 0 ≤ T * r := Int.mul_nonneg h1 rr
  rcases h with ⟨p1, p2⟩ | ⟨p1, p2⟩
  · have q1 : 0 ≤ (D - U) * (e₁ - r) := Int.mul_nonneg (by omega) (by omega)
    have q2 : 0 ≤ U * (e₂ - r) := Int.mul_nonneg h3 (by omega)
    by_cases hu : U = 0
    · subst hu
      have := Int.mul_pos h0 (show 0 < e₁ - r by omega)
      grind
    · have := Int.mul_pos (show 0 < U by omega) (show 0 < e₂ - r by omega)
      grind
  · have q1 : (D - U) * e₁ ≤ 0 := Int.mul_nonpos_of_nonneg_of_nonpos (by omega) (by omega)
    by_cases hu : U = 0
    · subst hu
      have := Int.mul_neg_of_pos_of_neg h0 p1
      simp at e
      omega
    · have := Int.mul_neg_of_pos_of_neg (show 0 < U by omega) p2
      omega

/-- On the line ab, the step from a to p is `along` parts of ab out of `along a b b`. -/
theorem on_line {a b p : P} (h : orient a b p = 0) :
    along a b b * (p.1 - a.1) = along a b p * (b.1 - a.1) ∧
      along a b b * (p.2 - a.2) = along a b p * (b.2 - a.2) := by
  unfold orient at h; unfold along
  constructor <;> grind

/-- The orientation of c, d, a out of those of c and d against the line ab. -/
theorem orient_of_line (a b c d : P) : along a b b * orient c d a =
    along a b c * orient a b d - along a b d * orient a b c := by
  unfold along orient; grind

theorem along_pos {a b : P} (h : a ≠ b) : 0 < along a b b := by
  have h1 := sq_nonneg (b.1 - a.1)
  have h2 := sq_nonneg (b.2 - a.2)
  rcases Int.lt_or_eq_of_le (show 0 ≤ along a b b by unfold along; omega) with g | g
  · exact g
  · exfalso
    apply h
    unfold along at g
    have z1 : (b.1 - a.1) * (b.1 - a.1) = 0 := by omega
    have z2 : (b.2 - a.2) * (b.2 - a.2) = 0 := by omega
    have w1 : b.1 - a.1 = 0 := by rcases Int.mul_eq_zero.mp z1 with w | w <;> exact w
    have w2 : b.2 - a.2 = 0 := by rcases Int.mul_eq_zero.mp z2 with w | w <;> exact w
    exact Prod.ext (by omega) (by omega)

/-- A share A of R steps from x to y ends between x and y. -/
theorem between {R A x y p : Int} (hR : 0 < R) (h0 : 0 ≤ A) (h1 : A ≤ R)
    (h : R * (p - x) = A * (y - x)) : min x y ≤ p ∧ p ≤ max x y := by
  have lo : 0 ≤ (R - A) := by omega
  have e : R * (y - p) = (R - A) * (y - x) := by grind
  rcases Int.le_total x y with g | g
  · have a1 : 0 ≤ R * (p - x) := h ▸ Int.mul_nonneg h0 (by omega)
    have a2 : 0 ≤ R * (y - p) := e ▸ Int.mul_nonneg lo (by omega)
    have b1 := Int.nonneg_of_mul_nonneg_right a1 hR
    have b2 := Int.nonneg_of_mul_nonneg_right a2 hR
    omega
  · have a1 : 0 ≤ R * (x - p) := by
      have := Int.mul_nonneg h0 (show 0 ≤ x - y by omega); grind
    have a2 : 0 ≤ R * (p - y) := by
      have := Int.mul_nonneg lo (show 0 ≤ x - y by omega); grind
    have b1 := Int.nonneg_of_mul_nonneg_right a1 hR
    have b2 := Int.nonneg_of_mul_nonneg_right a2 hR
    omega

theorem within_of {p a b : P} (h : (min a.1 b.1 ≤ p.1 ∧ p.1 ≤ max a.1 b.1) ∧
    (min a.2 b.2 ≤ p.2 ∧ p.2 ≤ max a.2 b.2)) : within p a b = true := by
  simp only [within, Bool.and_eq_true, decide_eq_true_eq]
  exact ⟨⟨⟨h.1.1, h.1.2⟩, h.2.1⟩, h.2.2⟩

/-- A point of the line ab no farther than its ends lies in the box of ab. -/
theorem within_of_along {a b p : P} (hab : a ≠ b) (h : orient a b p = 0) (h0 : 0 ≤ along a b p)
    (h1 : along a b p ≤ along a b b) : within p a b = true :=
  within_of ⟨between (along_pos hab) h0 h1 (on_line h).1, between (along_pos hab) h0 h1 (on_line h).2⟩

/-- A point that is T of D steps along ab lies in the box of ab. -/
theorem within_of_step {a b p : P} {D T : Int} (h0 : 0 < D) (h1 : 0 ≤ T) (h2 : T ≤ D)
    (hx : D * p.1 = D * a.1 + T * (b.1 - a.1)) (hy : D * p.2 = D * a.2 + T * (b.2 - a.2)) :
    within p a b = true :=
  within_of ⟨between h0 h1 h2 (by grind), between h0 h1 h2 (by grind)⟩

/-- On a common line, two segments that meet have an endpoint of one in the box of the other. -/
theorem collinear_box {a b c d : P} (hab : a ≠ b) (hc : orient a b c = 0)
    (hd : orient a b d = 0) (m : Meet a b c d) :
    within c a b = true ∨ within d a b = true ∨ (orient c d a = 0 ∧ within a c d = true) := by
  have R := along_pos hab
  by_cases c1 : 0 ≤ along a b c ∧ along a b c ≤ along a b b
  · exact Or.inl (within_of_along hab hc c1.1 c1.2)
  by_cases d1 : 0 ≤ along a b d ∧ along a b d ≤ along a b b
  · exact Or.inr (Or.inl (within_of_along hab hd d1.1 d1.2))
  have far : ¬ ((along a b b < along a b c ∧ along a b b < along a b d) ∨
      (along a b c < 0 ∧ along a b d < 0)) := fun h => beyond_apart h m
  obtain ⟨cx, cy⟩ := on_line hc
  obtain ⟨dx, dy⟩ := on_line hd
  have oa : along a b b * orient c d a = 0 := by rw [orient_of_line, hc, hd]; omega
  have oz : orient c d a = 0 := by
    rcases Int.mul_eq_zero.mp oa with h | h
    · omega
    · exact h
  refine Or.inr (Or.inr ⟨oz, ?_⟩)
  have ex : (along a b d - along a b c) * (a.1 - c.1) = -along a b c * (d.1 - c.1) := by
    have : along a b b * ((along a b d - along a b c) * (a.1 - c.1)) =
        along a b b * (-along a b c * (d.1 - c.1)) := by grind
    exact Int.eq_of_mul_eq_mul_left (by omega) this
  have ey : (along a b d - along a b c) * (a.2 - c.2) = -along a b c * (d.2 - c.2) := by
    have : along a b b * ((along a b d - along a b c) * (a.2 - c.2)) =
        along a b b * (-along a b c * (d.2 - c.2)) := by grind
    exact Int.eq_of_mul_eq_mul_left (by omega) this
  by_cases s : along a b c < 0
  · exact within_of ⟨between (R := along a b d - along a b c) (A := -along a b c) (by omega) (by omega) (by omega) ex,
      between (R := along a b d - along a b c) (A := -along a b c) (by omega) (by omega) (by omega) ey⟩
  · exact within_of ⟨between (R := along a b c - along a b d) (A := along a b c) (by omega) (by omega) (by omega) (by grind),
      between (R := along a b c - along a b d) (A := along a b c) (by omega) (by omega) (by omega) (by grind)⟩

theorem opposite_of {x y : Int} (h : ¬ ((0 < x ∧ 0 < y) ∨ (x < 0 ∧ y < 0))) (hx : x ≠ 0) (hy : y ≠ 0) :
    opposite x y = true := by
  simp only [opposite, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq]
  omega

/-- The test misses nothing: two segments, each with two distinct ends, that share a point are
found by it. With `intersects_sound` the test is exact. -/
theorem intersects_complete {a b c d : P} (hab : a ≠ b) (hcd : c ≠ d) (m : Meet a b c d) :
    intersects a b c d = true := by
  have s1 : ¬ _ := fun h => same_side_apart (a := a) (b := b) (c := c) (d := d) h m
  have s2 : ¬ _ := fun h => same_side_apart' (a := a) (b := b) (c := c) (d := d) h m
  simp only [intersects, Bool.or_eq_true, Bool.and_eq_true, beq_iff_eq]
  obtain ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩ := id m
  have e : (D - U) * orient a b c + U * orient a b d = 0 := by
    have := orient_along a b c d D U; grind
  have f : (D - T) * orient c d a + T * orient c d b = 0 := by
    have := orient_along c d a b D T; grind
  by_cases o1 : orient a b c = 0
  · by_cases o2 : orient a b d = 0
    · rcases collinear_box hab o1 o2 m with h | h | h
      · exact Or.inl (Or.inl (Or.inl (Or.inr ⟨o1, h⟩)))
      · exact Or.inl (Or.inl (Or.inr ⟨o2, h⟩))
      · exact Or.inl (Or.inr h)
    · have u : U = 0 := by
        rw [o1] at e
        rcases Int.mul_eq_zero.mp (show U * orient a b d = 0 by omega) with h | h
        · exact h
        · exact absurd h o2
      subst u
      exact Or.inl (Or.inl (Or.inl (Or.inr ⟨o1, within_of_step h0 h1 h2 (by grind) (by grind)⟩)))
  by_cases o2 : orient a b d = 0
  · have u : D - U = 0 := by
      rw [o2] at e
      rcases Int.mul_eq_zero.mp (show (D - U) * orient a b c = 0 by omega) with h | h
      · exact h
      · exact absurd h o1
    have u' : U = D := by omega
    subst u'
    exact Or.inl (Or.inl (Or.inr ⟨o2, within_of_step h0 h1 h2 (by grind) (by grind)⟩))
  by_cases o3 : orient c d a = 0
  · by_cases o4 : orient c d b = 0
    · exfalso
      have R := along_pos hcd
      have z : along c d d * orient a b c = 0 := by
        rw [orient_of_line, o3, o4]; omega
      rcases Int.mul_eq_zero.mp z with h | h
      · omega
      · exact o1 h
    · have t : T = 0 := by
        rw [o3] at f
        rcases Int.mul_eq_zero.mp (show T * orient c d b = 0 by omega) with h | h
        · exact h
        · exact absurd h o4
      subst t
      exact Or.inl (Or.inr ⟨o3, within_of_step h0 h3 h4 (by grind) (by grind)⟩)
  by_cases o4 : orient c d b = 0
  · have t : D - T = 0 := by
      rw [o4] at f
      rcases Int.mul_eq_zero.mp (show (D - T) * orient c d a = 0 by omega) with h | h
      · exact h
      · exact absurd h o3
    have t' : T = D := by omega
    subst t'
    exact Or.inr ⟨o4, within_of_step h0 h3 h4 (by grind) (by grind)⟩
  exact Or.inl (Or.inl (Or.inl (Or.inl ⟨opposite_of s1 o1 o2, opposite_of s2 o3 o4⟩)))

/-- The test decides exactly whether two segments with distinct ends share a point. -/
theorem intersects_iff_meet {a b c d : P} (hab : a ≠ b) (hcd : c ≠ d) :
    intersects a b c d = true ↔ Meet a b c d :=
  ⟨intersects_sound, intersects_complete hab hcd⟩

/-- A certificate that two segments share no point: one segment strictly on one side of the
other's line, or wholly past an end of it along a common line. -/
def separated (a b c d : P) : Bool :=
  (0 < orient a b c && 0 < orient a b d) || (orient a b c < 0 && orient a b d < 0) ||
    (0 < orient c d a && 0 < orient c d b) || (orient c d a < 0 && orient c d b < 0) ||
    (along a b b < along a b c && along a b b < along a b d) ||
    (along a b c < 0 && along a b d < 0)

theorem separated_sound {a b c d : P} (h : separated a b c d = true) : ¬ Meet a b c d := by
  simp only [separated, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq] at h
  rcases h with ((((h | h) | h) | h) | h) | h
  · exact same_side_apart (Or.inl h)
  · exact same_side_apart (Or.inr h)
  · exact same_side_apart' (Or.inl h)
  · exact same_side_apart' (Or.inr h)
  · exact beyond_apart (Or.inl h)
  · exact beyond_apart (Or.inr h)

/-- The reference request of `algorithm.rhai`, `fn example()`: segments (a, b). -/
def reference : List (P × P) :=
  [((0, 0), (4, 4)), ((0, 4), (4, 0)), ((4, 4), (6, 2)), ((2, 2), (3, 3)), ((5, 5), (7, 7)),
    ((1, -1), (1, 5))]

/-- Segment i of the reference request. -/
def seg (i : Nat) : P × P := reference.getD i ((0, 0), (0, 0))

/-- The pairs the package returns on it, `pairs`. -/
def referencePairs : List (Nat × Nat) := [(0, 1), (0, 2), (0, 3), (0, 5), (1, 3), (1, 5)]

theorem reference_certified : ∀ i, i < 6 → ∀ j, j < 6 → i < j →
    if (i, j) ∈ referencePairs then intersects (seg i).1 (seg i).2 (seg j).1 (seg j).2 = true
    else separated (seg i).1 (seg i).2 (seg j).1 (seg j).2 = true := by
  decide

theorem reference_exact (i j : Nat) (hi : i < j) (hj : j < 6) :
    Meet (seg i).1 (seg i).2 (seg j).1 (seg j).2 ↔ (i, j) ∈ referencePairs := by
  have c := reference_certified i (by omega) j hj hi
  split at c
  · next m => exact ⟨fun _ => m, fun _ => intersects_sound c⟩
  · next m => exact ⟨fun h => absurd h (separated_sound c), fun h => absurd h m⟩

/-! ## The reference cases, as cases.json writes them -/

/-- A segment as cases.json writes it, `[x1, y1, x2, y2]`. -/
def seg4 (s : List Int) : P × P := ((s.getD 0 0, s.getD 1 0), (s.getD 2 0, s.getD 3 0))

/-- Every pair `[i, j]`, `i < j`, of segments that meet, in the order the script lists them. -/
def hits (l : List (List Int)) : List (List Nat) :=
  let s := l.map seg4
  s.zipIdx.flatMap fun (a, i) => (s.zipIdx.filter fun (b, j) => i < j && intersects a.1 a.2 b.1 b.2).map fun (_, j) => [i, j]

end CcwIntersection
