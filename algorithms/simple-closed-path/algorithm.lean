/-!
# Simple closed path

Points on the integer grid, in Lean 4 core (no Mathlib), and what `fn check` asserts of the path
`algorithm.rhai` returns: it visits every point once, two edges that are not neighbours share no
point, and two neighbours share only their common vertex. A common point of segments ab and cd
is stated with no division (`Meet`): a scale D > 0 and steps 0 ≤ T, U ≤ D with
D·a + T·(b − a) = D·c + U·(d − c), coordinate by coordinate.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `anchor_upper`: every point other than the lowest (the leftmost of the lowest) lies above it,
  or level with it and to its right: in the half-plane of angles [0, π) the sort relies on.
- `angle_trans`, `angle_asymm`: in that half-plane, "a comes before b" (orient o a b > 0) is
  transitive and asymmetric, so one orientation test per pair orders the points by angle.
- `same_side_apart`, `beyond_apart`, `separated_sound`: two segments share no point when one
  lies strictly on one side of the other's line, or wholly past an end of it on a common line.
- `neighbours_meet_at_vertex`: two edges ab and bc that make a real turn at b, or go straight on,
  share only b.
- `reference_perm`, `reference_apart`, `reference_neighbours`: the path the package returns on its
  reference request (`fn example()`) is a permutation of the points, every two edges that are not
  neighbours are separated, and every two neighbours meet only at their common vertex: the path is
  simple. The certificates are checked by `decide`.

Not proved:
- That `algorithm.rhai` builds the path it returns: the script sorts and reverses the last ray,
  and this file states only what its result satisfies.
  `algorithms/simple-closed-path/tests/simple-closed-path-package.test.ts` holds the script to the
  kernel, to an oracle that tests every pair of edges, and to its own `fn check`.
- That every input gives a simple path (that a polygon star-shaped from the anchor never crosses
  itself): `angle_trans` is the sort's premise, not that theorem; the distance tie-break on a
  common ray is not covered by it either.
- That the separation certificates decide every pair in general: `fn check` solves for the
  meeting point of each pair instead.
-/

namespace SimpleClosedPath

/-- A point of the integer grid. -/
abbrev P := Int × Int

/-- (b − a) × (c − a): positive when a, b, c turn counter-clockwise. -/
def orient (a b c : P) : Int := (b.1 - a.1) * (c.2 - a.2) - (b.2 - a.2) * (c.1 - a.1)

/-- p lies above o, or level with it and to its right: at an angle in [0, π) from o. -/
def Upper (o p : P) : Prop := o.2 < p.2 ∨ (o.2 = p.2 ∧ o.1 < p.1)

/-- o is the lowest point of the list, the leftmost of the lowest. -/
def Anchor (o : P) (l : List P) : Prop := ∀ p ∈ l, o.2 < p.2 ∨ (o.2 = p.2 ∧ o.1 ≤ p.1)

theorem anchor_upper {o p : P} {l : List P} (h : Anchor o l) (hp : p ∈ l) (ne : p ≠ o) :
    Upper o p := by
  rcases h p hp with h | ⟨h1, h2⟩
  · exact Or.inl h
  · refine Or.inr ⟨h1, ?_⟩
    rcases Int.lt_or_eq_of_le h2 with h2 | h2
    · exact h2
    · exact absurd (Prod.ext h2.symm h1.symm) ne

theorem angle_asymm {o a b : P} (h : 0 < orient o a b) : ¬ 0 < orient o b a := by
  have : orient o b a = -orient o a b := by unfold orient; grind
  omega

theorem pos_of_mul_pos {x y : Int} (hy : 0 < y) (h : 0 < x * y) : 0 < x := by
  rcases Int.lt_or_le 0 x with hx | hx
  · exact hx
  · have := Int.mul_nonpos_of_nonpos_of_nonneg hx (Int.le_of_lt hy)
    omega

theorem angle_trans {o a b c : P} (ha : Upper o a) (hb : Upper o b) (hc : Upper o c)
    (h₁ : 0 < orient o a b) (h₂ : 0 < orient o b c) : 0 < orient o a c := by
  have ha' : 0 < a.2 - o.2 ∨ (a.2 - o.2 = 0 ∧ 0 < a.1 - o.1) := by unfold Upper at ha; omega
  have hb' : 0 < b.2 - o.2 ∨ (b.2 - o.2 = 0 ∧ 0 < b.1 - o.1) := by unfold Upper at hb; omega
  have hc' : 0 < c.2 - o.2 ∨ (c.2 - o.2 = 0 ∧ 0 < c.1 - o.1) := by unfold Upper at hc; omega
  clear ha hb hc
  unfold orient at *
  generalize a.1 - o.1 = ax at *
  generalize a.2 - o.2 = ay at *
  generalize b.1 - o.1 = bx at *
  generalize b.2 - o.2 = by' at *
  generalize c.1 - o.1 = cx at *
  generalize c.2 - o.2 = cy at *
  have ay0 : 0 ≤ ay := by omega
  have cy0 : 0 ≤ cy := by omega
  -- b is strictly above o: on the ray of angle 0 nothing comes before it
  have by0 : 0 < by' := by
    rcases hb' with hb | ⟨hb1, hb2⟩
    · omega
    · have e : by' = 0 := by omega
      subst e
      have := Int.mul_nonneg ay0 (show 0 ≤ bx by omega)
      grind
  have key : (ax * by' - ay * bx) * cy + (bx * cy - by' * cx) * ay = (ax * cy - ay * cx) * by' := by
    grind
  have q1 := Int.mul_nonneg (Int.le_of_lt h₁) cy0
  have q2 := Int.mul_nonneg (Int.le_of_lt h₂) ay0
  by_cases hz : cy = 0 ∧ ay = 0
  · -- a and c both on the ray of angle 0: then c cannot come after b
    obtain ⟨e1, e2⟩ := hz
    subst e1 e2
    have hcx : 0 < cx := by omega
    have := Int.mul_pos by0 hcx
    grind
  · have pos : 0 < (ax * by' - ay * bx) * cy + (bx * cy - by' * cx) * ay := by
      rcases Classical.em (cy = 0) with e | e
      · have ay' : 0 < ay := by omega
        have := Int.mul_pos h₂ ay'
        omega
      · have := Int.mul_pos h₁ (show 0 < cy by omega)
        omega
    exact pos_of_mul_pos by0 (key ▸ pos)

/-- Segments ab and cd share a point, stated without division. -/
def Meet (a b c d : P) : Prop :=
  ∃ D T U : Int, 0 < D ∧ 0 ≤ T ∧ T ≤ D ∧ 0 ≤ U ∧ U ≤ D ∧
    D * a.1 + T * (b.1 - a.1) = D * c.1 + U * (d.1 - c.1) ∧
    D * a.2 + T * (b.2 - a.2) = D * c.2 + U * (d.2 - c.2)

theorem meet_symm {a b c d : P} (h : Meet a b c d) : Meet c d a b := by
  obtain ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩ := h
  exact ⟨D, U, T, h0, h3, h4, h1, h2, hx.symm, hy.symm⟩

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

theorem sq_nonneg (x : Int) : 0 ≤ x * x := by
  rcases Int.le_total 0 x with h | h
  · exact Int.mul_nonneg h h
  · have := Int.mul_nonneg (Int.neg_nonneg_of_nonpos h) (Int.neg_nonneg_of_nonpos h)
    rwa [Int.neg_mul_neg] at this

/-- How far p lies along ab, scaled by |b − a|²: (b − a) · (p − a). -/
def along (a b p : P) : Int := (b.1 - a.1) * (p.1 - a.1) + (b.2 - a.2) * (p.2 - a.2)

theorem along_self_nonneg (a b : P) : 0 ≤ along a b b := by
  unfold along
  have := sq_nonneg (b.1 - a.1)
  have := sq_nonneg (b.2 - a.2)
  omega

theorem along_meet (a b c d : P) (D U : Int) :
    (b.1 - a.1) * (D * c.1 + U * (d.1 - c.1) - D * a.1) +
        (b.2 - a.2) * (D * c.2 + U * (d.2 - c.2) - D * a.2) =
      (D - U) * along a b c + U * along a b d := by
  unfold along; grind

/-- On a meeting point of ab and cd, the step T along ab, measured along ab. -/
theorem along_at_meet {a b c d : P} {D T U : Int}
    (hx : D * a.1 + T * (b.1 - a.1) = D * c.1 + U * (d.1 - c.1))
    (hy : D * a.2 + T * (b.2 - a.2) = D * c.2 + U * (d.2 - c.2)) :
    (b.1 - a.1) * (D * c.1 + U * (d.1 - c.1) - D * a.1) +
      (b.2 - a.2) * (D * c.2 + U * (d.2 - c.2) - D * a.2) = T * along a b b := by
  have hx' : D * c.1 + U * (d.1 - c.1) - D * a.1 = T * (b.1 - a.1) := by grind
  have hy' : D * c.2 + U * (d.2 - c.2) - D * a.2 = T * (b.2 - a.2) := by grind
  rw [hx', hy']
  unfold along; grind

theorem beyond_apart {a b c d : P}
    (h : (along a b b < along a b c ∧ along a b b < along a b d) ∨
      (along a b c < 0 ∧ along a b d < 0)) : ¬ Meet a b c d := by
  rintro ⟨D, T, U, h0, h1, h2, h3, h4, hx, hy⟩
  have e := along_meet a b c d D U
  rw [along_at_meet hx hy] at e
  have rr := along_self_nonneg a b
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

/-- A certificate that segments ab and cd share no point. -/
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
  · exact fun m => same_side_apart (Or.inl h) (meet_symm m)
  · exact fun m => same_side_apart (Or.inr h) (meet_symm m)
  · exact beyond_apart (Or.inl h)
  · exact beyond_apart (Or.inr h)

/-- Two neighbouring edges ab and bc make a real turn at b, or go straight on past it. -/
def turnsOrGoesOn (a b c : P) : Bool :=
  orient a b c != 0 || 0 < (b.1 - a.1) * (c.1 - b.1) + (b.2 - a.2) * (c.2 - b.2)

theorem neighbours_meet_at_vertex {a b c : P} (h : turnsOrGoesOn a b c = true)
    {D T U : Int} (h2 : T ≤ D) (h3 : 0 ≤ U)
    (hx : D * a.1 + T * (b.1 - a.1) = D * b.1 + U * (c.1 - b.1))
    (hy : D * a.2 + T * (b.2 - a.2) = D * b.2 + U * (c.2 - b.2)) : U = 0 := by
  have hx' : U * (c.1 - b.1) = (T - D) * (b.1 - a.1) := by grind
  have hy' : U * (c.2 - b.2) = (T - D) * (b.2 - a.2) := by grind
  simp only [turnsOrGoesOn, Bool.or_eq_true, bne_iff_ne, ne_eq, decide_eq_true_eq] at h
  rcases h with h | h
  · have e : U * orient a b c = 0 := by
      have : U * orient a b c =
          (b.1 - a.1) * (U * (c.2 - b.2)) - (b.2 - a.2) * (U * (c.1 - b.1)) := by
        unfold orient; grind
      rw [this, hx', hy']; grind
    rcases Int.mul_eq_zero.mp e with e | e
    · exact e
    · exact absurd e h
  · generalize hf : (b.1 - a.1) * (c.1 - b.1) + (b.2 - a.2) * (c.2 - b.2) = f at h
    have e : U * f = (T - D) * along a b b := by
      have : U * f = (b.1 - a.1) * (U * (c.1 - b.1)) + (b.2 - a.2) * (U * (c.2 - b.2)) := by
        rw [← hf]; grind
      rw [this, hx', hy']
      unfold along; grind
    have rr := along_self_nonneg a b
    have := Int.mul_nonpos_of_nonpos_of_nonneg (show T - D ≤ 0 by omega) rr
    by_cases hu : U = 0
    · exact hu
    · have := Int.mul_pos (show 0 < U by omega) h
      omega

/-- A point as `cases.json` lists it, `[x, y]`. -/
def pointOf (v : List Int) : P := (v.getD 0 0, v.getD 1 0)

/-- The lowest point, the leftmost of those. -/
def lowest (pts : List P) : P :=
  pts.foldl (fun a b => if b.2 < a.2 || (b.2 == a.2 && b.1 < a.1) then b else a) (pts.getD 0 (0, 0))

/-- Put p into a list ordered by angle around o, nearer first on a common ray. -/
def place (o p : P) : List P → List P
  | [] => [p]
  | q :: t =>
    if 0 < orient o p q || (orient o p q == 0 && along o p p < along o p q) then p :: q :: t
    else q :: place o p t

/-- The path: the anchor, the others by angle, and the last ray farther first. -/
def closedPath (pts : List P) : List P :=
  let o := lowest pts
  let back := ((pts.filter (· != o)).foldr (place o) []).reverse
  let onLast := fun p => orient o (back.getD 0 o) p == 0
  o :: (back.dropWhile onLast).reverse ++ back.takeWhile onLast

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def referencePoints : List P := [(6, 3), (1, 1), (3, 4), (7, 0), (3, 0), (-1, 2), (3, 2), (5, 0), (1, 3)]

/-- The path the package returns on it, `path`. -/
def referencePath : List P := [(3, 0), (5, 0), (7, 0), (6, 3), (3, 2), (3, 4), (1, 3), (-1, 2), (1, 1)]

/-- Vertex i of the closed path, cyclically. -/
def v (i : Nat) : P := referencePath.getD (i % 9) (0, 0)

theorem reference_perm : referencePath.Perm referencePoints := by decide

theorem reference_anchor : Anchor (3, 0) referencePoints := by
  unfold Anchor; decide

theorem reference_certified : ∀ i, i < 9 → ∀ j, j < 9 → i + 1 < j → ¬ (i = 0 ∧ j = 8) →
    separated (v i) (v (i + 1)) (v j) (v (j + 1)) = true := by
  decide

theorem reference_apart (i j : Nat) (hi : i + 1 < j) (hj : j < 9) (hc : ¬ (i = 0 ∧ j = 8)) :
    ¬ Meet (v i) (v (i + 1)) (v j) (v (j + 1)) :=
  separated_sound (reference_certified i (by omega) j hj hi hc)

theorem reference_turns : ∀ i, i < 9 → turnsOrGoesOn (v i) (v (i + 1)) (v (i + 2)) = true := by
  decide

theorem reference_neighbours (i : Nat) (hi : i < 9) {D T U : Int}
    (h2 : T ≤ D) (h3 : 0 ≤ U)
    (hx : D * (v i).1 + T * ((v (i + 1)).1 - (v i).1) =
      D * (v (i + 1)).1 + U * ((v (i + 2)).1 - (v (i + 1)).1))
    (hy : D * (v i).2 + T * ((v (i + 1)).2 - (v i).2) =
      D * (v (i + 1)).2 + U * ((v (i + 2)).2 - (v (i + 1)).2)) : U = 0 :=
  neighbours_meet_at_vertex (reference_turns i hi) h2 h3 hx hy

end SimpleClosedPath
