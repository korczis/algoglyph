/-!
# Plücker line coordinates

Lines in space through two points with integer coordinates, in Lean 4 core (no Mathlib). `Line`
holds the points a and b; its six numbers are the direction b − a and the moment a × b, and `side`
is the direction of each line times the moment of the other, as `algorithm.rhai` computes it.
`relation` is the script's decision: the sign of `side`, and at zero the comparison of the six
numbers by the first direction coordinate k that is not zero. A point of a line is stated with no
division (`On`): D · p = D · a + s · (b − a), coordinate by coordinate, for a scale D ≠ 0, so the
points are those with rational coordinates. Two lines with integer points that meet at all meet in
such a point, so nothing is lost by it (that remark is not a theorem here).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `pluecker_relation`: direction · moment = 0 for every line.
- `moment_anywhere`: the moment is the same at every point of the line, integer or not: D · moment is
  (D · p) × direction for every point p of it.
- `side_is_volume`: the side product is (b − a) · ((c − a) × (d − a)), six times the signed volume
  of the tetrahedron of the four points.
- `side_symm`, `side_flip`: the order of the two lines does not matter; turning one line around
  negates the side product.
- `side_rechosen`: any two other integer points of the line, at rational steps s/D and t/E along it,
  multiply the side product by t/E − s/D; `side_rechosen_sign`: taken in the same order they keep its
  sign, which so belongs to the directed line and not to the points that were given.
- `side_seen_along`: for any vectors e, f whose cross product e × f is the first line's direction,
  the side product is the turn w × v of the second line in the coordinates (p · e, p · f), w leading
  to it from the first line and v its direction. With e and f square to the first line that is the
  plane an eye sees when the first line points at it, and positive is counterclockwise there.
- `side_zero_iff`: the side product is zero exactly when the lines share a point or their directions
  are parallel; `side_zero_iff_coplanar`: exactly when one plane, given by a normal that is not zero,
  holds both lines.
- `relation_meet`, `relation_parallel`, `relation_same`, `relation_ccw`, `relation_cw`: for lines
  through two distinct points each answer of `relation` is given exactly when it is true: `meet` when
  they share a point and are not parallel, `parallel` when they are parallel and share no point,
  `same` when they are parallel and share a point, and the two passing answers by the sign of the
  volume.
- `meet_unique`: lines that are not parallel share at most one point, so `meet` means exactly one.
- `passing_apart`: lines whose side product is not zero share no point and are not parallel.
- `same_line`: when the answer is `same`, every point of either line is a point of the other.
- `point_product_le`, `moment_le`, `side_bound`, `pivot_bound`: with coordinates of at most 50 000 in size every
  number of the decision stays below 2⁵³: the products and differences of a moment, the six products
  of the side, their sum after each step in the script's order, and the products compared when it is
  zero.
- The reference cases (`cases.lean`): `sides` and `relations` give what `cases.json` states.

Not proved:
- That `algorithm.rhai` computes `side` and `relation`: the script is a separate program. The
  contract's oracle, the reference cases and the folder's tests hold it to them instead.
- That a request is decoded and refused as the script does it: `lineOf` reads a list of six integers
  and does not judge it. Nor the numbering `i`, `j` of the pairs: `sides` and `relations` list them
  in the order of the request, first line first.
- That vectors e, f as `side_seen_along` asks for exist with integer coordinates; the theorem speaks
  about any that do.
- The counts the script reports (side products, multiplications, passing and coplanar pairs).
- Anything about the drawing of the plate.
-/

namespace PluckerCoordinates

/-- A vector or a point of space. -/
structure V where
  x : Int
  y : Int
  z : Int
deriving DecidableEq

def V.sub (p q : V) : V := ⟨p.x - q.x, p.y - q.y, p.z - q.z⟩
def V.dot (p q : V) : Int := p.x * q.x + p.y * q.y + p.z * q.z
def V.cross (p q : V) : V := ⟨p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x⟩
/-- D · p. -/
def V.times (D : Int) (p : V) : V := ⟨D * p.x, D * p.y, D * p.z⟩
def V.zero : V := ⟨0, 0, 0⟩

theorem V.ext' {p q : V} (hx : p.x = q.x) (hy : p.y = q.y) (hz : p.z = q.z) : p = q := by
  cases p; cases q; simp_all

/-- A line through a and b, directed from a to b. -/
structure Line where
  a : V
  b : V
deriving DecidableEq

def Line.dir (l : Line) : V := l.b.sub l.a
def Line.moment (l : Line) : V := l.a.cross l.b
/-- The two points are distinct. -/
def Line.Proper (l : Line) : Prop := l.dir ≠ V.zero

/-- The side product, as the script sums it. -/
def side (l m : Line) : Int := l.dir.dot m.moment + m.dir.dot l.moment

theorem pluecker_relation (l : Line) : l.dir.dot l.moment = 0 := by
  simp only [V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind

theorem side_is_volume (l m : Line) :
    side l m = l.dir.dot ((m.a.sub l.a).cross (m.b.sub l.a)) := by
  simp only [side, V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind

theorem side_symm (l m : Line) : side l m = side m l := by
  simp only [side]; omega

theorem side_flip (l m : Line) : side ⟨l.b, l.a⟩ m = -side l m := by
  simp only [side, V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind

/-- With w from the first line to the second: side = (w × v) · u, v the second direction. -/
theorem side_as_turn (l m : Line) : side l m = ((m.a.sub l.a).cross m.dir).dot l.dir := by
  simp only [side, V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind

/-- In coordinates (p · e, p · f) of a plane square to the first line, the second line, from w along
v, turns by (w · e)(v · f) − (w · f)(v · e), and that is the side product. -/
theorem side_seen_along (l m : Line) (e f : V) (h : e.cross f = l.dir) :
    (m.a.sub l.a).dot e * m.dir.dot f - (m.a.sub l.a).dot f * m.dir.dot e = side l m := by
  rw [side_as_turn, ← h]
  simp only [V.dot, V.cross]; grind

/-- The point p / D is on the line, stated without division. -/
def On (D : Int) (p : V) (l : Line) : Prop :=
  ∃ s : Int, p.x = D * l.a.x + s * l.dir.x ∧ p.y = D * l.a.y + s * l.dir.y ∧
    p.z = D * l.a.z + s * l.dir.z

/-- For the point p / D of the line: p × direction = D · moment. -/
theorem moment_anywhere {l : Line} {D : Int} {p : V} (h : On D p l) :
    p.cross l.dir = l.moment.times D := by
  obtain ⟨s, h1, h2, h3⟩ := h
  apply V.ext' <;> simp only [Line.dir, Line.moment, V.sub, V.cross, V.times] at * <;>
    simp only [h1, h2, h3] <;> grind

/-- p at the step s / D and q at the step t / E of the line l, both integer points. -/
theorem side_rechosen {l : Line} (m : Line) {p q : V} {D E s t : Int}
    (hp : p.times D = ⟨D * l.a.x + s * l.dir.x, D * l.a.y + s * l.dir.y, D * l.a.z + s * l.dir.z⟩)
    (hq : q.times E = ⟨E * l.a.x + t * l.dir.x, E * l.a.y + t * l.dir.y, E * l.a.z + t * l.dir.z⟩) :
    D * E * side ⟨p, q⟩ m = (t * D - s * E) * side l m := by
  simp only [V.times, V.mk.injEq] at hp hq
  obtain ⟨p1, p2, p3⟩ := hp
  obtain ⟨q1, q2, q3⟩ := hq
  -- the side of pq is a sum of products of one coordinate of p and one of q
  have e : D * E * side ⟨p, q⟩ m =
      (D * (E * q.x) - E * (D * p.x)) * m.moment.x + (D * (E * q.y) - E * (D * p.y)) * m.moment.y +
      (D * (E * q.z) - E * (D * p.z)) * m.moment.z +
      m.dir.x * ((D * p.y) * (E * q.z) - (D * p.z) * (E * q.y)) +
      m.dir.y * ((D * p.z) * (E * q.x) - (D * p.x) * (E * q.z)) +
      m.dir.z * ((D * p.x) * (E * q.y) - (D * p.y) * (E * q.x)) := by
    simp only [side, V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind
  rw [e, p1, p2, p3, q1, q2, q3]
  simp only [side, V.dot, Line.dir, Line.moment, V.sub, V.cross]; grind

theorem pos_iff {A x : Int} (h : 0 < A) : 0 < A * x ↔ 0 < x := by
  constructor
  · intro hx
    refine Int.not_le.mp fun hn => ?_
    have := Int.mul_nonpos_of_nonneg_of_nonpos (Int.le_of_lt h) hn
    omega
  · exact Int.mul_pos h

/-- Two other points in the same order, s / D before t / E, keep the sign. -/
theorem side_rechosen_sign {l : Line} (m : Line) {p q : V} {D E s t : Int} (hD : 0 < D) (hE : 0 < E)
    (order : s * E < t * D)
    (hp : p.times D = ⟨D * l.a.x + s * l.dir.x, D * l.a.y + s * l.dir.y, D * l.a.z + s * l.dir.z⟩)
    (hq : q.times E = ⟨E * l.a.x + t * l.dir.x, E * l.a.y + t * l.dir.y, E * l.a.z + t * l.dir.z⟩) :
    (0 < side ⟨p, q⟩ m ↔ 0 < side l m) ∧ (side ⟨p, q⟩ m < 0 ↔ side l m < 0) := by
  have e := side_rechosen m hp hq
  have h1 : 0 < D * E := Int.mul_pos hD hE
  have h2 : 0 < t * D - s * E := by omega
  generalize D * E = A at *
  generalize t * D - s * E = B at *
  generalize side ⟨p, q⟩ m = x at *
  generalize side l m = y at *
  constructor
  · rw [← pos_iff h1, e, pos_iff h2]
  · have n1 : x < 0 ↔ 0 < A * (-x) := by rw [pos_iff h1]; omega
    have n2 : y < 0 ↔ 0 < B * (-y) := by rw [pos_iff h2]; omega
    rw [n1, n2, Int.mul_neg, Int.mul_neg, e]

/-- The lines share a point. -/
def Share (l m : Line) : Prop := ∃ (D : Int) (p : V), D ≠ 0 ∧ On D p l ∧ On D p m

def Parallel (l m : Line) : Prop := l.dir.cross m.dir = V.zero

theorem share_side {l m : Line} (h : Share l m) : side l m = 0 := by
  obtain ⟨D, p, hD, ⟨s, h1, h2, h3⟩, ⟨t, k1, k2, k3⟩⟩ := h
  have e : D * side l m = 0 := by
    rw [side_as_turn]
    simp only [V.dot, V.cross, V.sub] at *
    grind
  exact (Int.mul_eq_zero.mp e).resolve_left hD

theorem parallel_side {l m : Line} (h : Parallel l m) : side l m = 0 := by
  have e : side l m = (m.a.sub l.a).dot (m.dir.cross l.dir) := by
    rw [side_as_turn]; simp only [V.dot, V.cross]; grind
  simp only [Parallel, V.cross, V.zero, V.mk.injEq] at h
  rw [e]
  simp only [V.dot, V.cross]
  grind

theorem square_nonneg (x : Int) : 0 ≤ x * x := by
  rcases Int.le_total 0 x with h | h
  · exact Int.mul_nonneg h h
  · exact Int.mul_nonneg_of_nonpos_of_nonpos h h

theorem self_dot_ne {n : V} (h : n ≠ V.zero) : n.dot n ≠ 0 := by
  intro e
  have hx := square_nonneg n.x
  have hy := square_nonneg n.y
  have hz := square_nonneg n.z
  simp only [V.dot] at e
  apply h
  apply V.ext'
  · exact (Int.mul_eq_zero.mp (show n.x * n.x = 0 by omega)).elim id id
  · exact (Int.mul_eq_zero.mp (show n.y * n.y = 0 by omega)).elim id id
  · exact (Int.mul_eq_zero.mp (show n.z * n.z = 0 by omega)).elim id id

/-- In one plane and not parallel: the common point is at (w × v) · n / n · n, n = u × v. -/
theorem side_share {l m : Line} (h : side l m = 0) (hp : ¬ Parallel l m) : Share l m := by
  have hn := self_dot_ne hp
  rw [side_as_turn] at h
  refine ⟨(l.dir.cross m.dir).dot (l.dir.cross m.dir),
    ⟨(l.dir.cross m.dir).dot (l.dir.cross m.dir) * l.a.x +
        ((m.a.sub l.a).cross m.dir).dot (l.dir.cross m.dir) * l.dir.x,
      (l.dir.cross m.dir).dot (l.dir.cross m.dir) * l.a.y +
        ((m.a.sub l.a).cross m.dir).dot (l.dir.cross m.dir) * l.dir.y,
      (l.dir.cross m.dir).dot (l.dir.cross m.dir) * l.a.z +
        ((m.a.sub l.a).cross m.dir).dot (l.dir.cross m.dir) * l.dir.z⟩,
    hn, ⟨_, rfl, rfl, rfl⟩, ⟨((m.a.sub l.a).cross l.dir).dot (l.dir.cross m.dir), ?_, ?_, ?_⟩⟩
  all_goals
    generalize l.dir = u at *
    generalize m.dir = v at *
    simp only [V.dot, V.cross, V.sub] at *
    grind

theorem side_zero_iff (l m : Line) : side l m = 0 ↔ Share l m ∨ Parallel l m := by
  constructor
  · intro h
    by_cases hp : Parallel l m
    · exact Or.inr hp
    · exact Or.inl (side_share h hp)
  · rintro (h | h)
    · exact share_side h
    · exact parallel_side h

/-- The coordinate of a vector the script indexes, 0, 1 or 2. -/
def V.at (p : V) (k : Fin 3) : Int := if k = 0 then p.x else if k = 1 then p.y else p.z

/-- The first coordinate of the direction that is not zero, the last when the others are. -/
def Line.pivot (l : Line) : Fin 3 := if l.dir.x ≠ 0 then 0 else if l.dir.y ≠ 0 then 1 else 2

inductive Relation where
  | counterclockwise | clockwise | meet | parallel | same
deriving DecidableEq

/-- p · (q's pivot coordinate) = q · (p's pivot coordinate), in all three places. -/
def proportional (p q : V) (pk qk : Int) : Bool :=
  p.x * qk == q.x * pk && p.y * qk == q.y * pk && p.z * qk == q.z * pk

/-- The script's decision. -/
def relation (l m : Line) : Relation :=
  let pk := l.dir.at l.pivot
  let qk := m.dir.at l.pivot
  if side l m > 0 then .counterclockwise
  else if side l m ≠ 0 then .clockwise
  else if proportional l.dir m.dir pk qk then
    if proportional l.moment m.moment pk qk then .same else .parallel
  else .meet

theorem pivot_ne {l : Line} (h : l.Proper) : l.dir.at l.pivot ≠ 0 := by
  unfold Line.Proper at h
  unfold Line.pivot V.at
  by_cases hx : l.dir.x = 0
  · by_cases hy : l.dir.y = 0
    · have hz : l.dir.z ≠ 0 := fun hz => h (V.ext' hx hy hz)
      simp [hx, hy, hz]
    · simp [hx, hy]
  · simp [hx]

theorem at_cases (p : V) (k : Fin 3) : p.at k = p.x ∧ k = 0 ∨ p.at k = p.y ∧ k = 1 ∨ p.at k = p.z ∧ k = 2 := by
  match k with
  | 0 => simp [V.at]
  | 1 => simp [V.at]
  | 2 => simp [V.at]

theorem proportional_iff {p q : V} {pk qk : Int} : proportional p q pk qk = true ↔
    p.x * qk = q.x * pk ∧ p.y * qk = q.y * pk ∧ p.z * qk = q.z * pk := by
  simp [proportional, and_assoc]

/-- The directions are proportional by the pivot exactly when they are parallel. -/
theorem directions_iff {l m : Line} (hl : l.Proper) :
    proportional l.dir m.dir (l.dir.at l.pivot) (m.dir.at l.pivot) = true ↔ Parallel l m := by
  have hk := pivot_ne hl
  rw [proportional_iff]
  simp only [Parallel, V.cross, V.zero, V.mk.injEq]
  generalize l.dir = u at *
  generalize m.dir = v at *
  generalize l.pivot = k at *
  constructor
  · rintro ⟨h1, h2, h3⟩
    generalize u.at k = pk at *
    generalize v.at k = qk at *
    refine ⟨?_, ?_, ?_⟩ <;> apply (Int.mul_eq_zero.mp (?_ : pk * _ = 0)).resolve_left hk <;> grind
  · rintro ⟨h1, h2, h3⟩
    rcases at_cases u k with ⟨hu, rfl⟩ | ⟨hu, rfl⟩ | ⟨hu, rfl⟩ <;>
      simp only [V.at] <;> simp <;> refine ⟨?_, ?_, ?_⟩ <;> grind

/-- A vector parallel to v is v's multiple by the ratio of one coordinate, with no division. -/
theorem multiple {v p : V} (h : v.cross p = V.zero) (k : Fin 3) :
    v.at k * p.x = p.at k * v.x ∧ v.at k * p.y = p.at k * v.y ∧ v.at k * p.z = p.at k * v.z := by
  simp only [V.cross, V.zero, V.mk.injEq] at h
  obtain ⟨h1, h2, h3⟩ := h
  rcases at_cases v k with ⟨_, rfl⟩ | ⟨_, rfl⟩ | ⟨_, rfl⟩ <;>
    simp only [V.at] <;> simp <;> refine ⟨?_, ?_, ?_⟩ <;> grind

/-- Parallel lines share a point exactly when the way between their first points is along them. -/
theorem share_iff_aligned {l m : Line} (hl : l.Proper) (hp : Parallel l m) :
    Share l m ↔ l.dir.cross (m.a.sub l.a) = V.zero := by
  constructor
  · rintro ⟨D, p, hD, ⟨s, h1, h2, h3⟩, ⟨t, k1, k2, k3⟩⟩
    simp only [Parallel, V.cross, V.zero, V.sub, V.mk.injEq] at *
    obtain ⟨p1, p2, p3⟩ := hp
    have e1 : D * (m.a.x - l.a.x) = s * l.dir.x - t * m.dir.x := by rw [Int.mul_sub]; omega
    have e2 : D * (m.a.y - l.a.y) = s * l.dir.y - t * m.dir.y := by rw [Int.mul_sub]; omega
    have e3 : D * (m.a.z - l.a.z) = s * l.dir.z - t * m.dir.z := by rw [Int.mul_sub]; omega
    clear h1 h2 h3 k1 k2 k3
    generalize l.dir = u at *
    generalize m.dir = v at *
    generalize m.a.x - l.a.x = x at *
    generalize m.a.y - l.a.y = y at *
    generalize m.a.z - l.a.z = z at *
    refine ⟨?_, ?_, ?_⟩ <;> apply (Int.mul_eq_zero.mp (?_ : D * _ = 0)).resolve_left hD <;> grind
  · intro h
    obtain ⟨h1, h2, h3⟩ := multiple h l.pivot
    refine ⟨l.dir.at l.pivot, ⟨l.dir.at l.pivot * m.a.x, l.dir.at l.pivot * m.a.y,
      l.dir.at l.pivot * m.a.z⟩, pivot_ne hl, ⟨(m.a.sub l.a).at l.pivot, ?_, ?_, ?_⟩,
      ⟨0, by simp, by simp, by simp⟩⟩
    all_goals
      simp only [V.sub] at h1 h2 h3 ⊢
      grind

/-- One plane holds both lines: a normal that is not zero is square to both directions and to the
way from one line to the other. -/
def Coplanar (l m : Line) : Prop :=
  ∃ n : V, n ≠ V.zero ∧ n.dot l.dir = 0 ∧ n.dot m.dir = 0 ∧ n.dot (m.a.sub l.a) = 0

theorem normal_exists (u : V) : ∃ n : V, n ≠ V.zero ∧ n.dot u = 0 := by
  by_cases h : u.x = 0 ∧ u.y = 0
  · exact ⟨⟨1, 0, 0⟩, by simp [V.zero], by simp [V.dot, h.1]⟩
  · refine ⟨⟨-u.y, u.x, 0⟩, ?_, by simp only [V.dot]; grind⟩
    simp only [V.zero, ne_eq, V.mk.injEq]
    omega

theorem dot_of_multiple {n u p : V} {k : Fin 3} (hk : u.at k ≠ 0) (h : u.cross p = V.zero)
    (hn : n.dot u = 0) : n.dot p = 0 := by
  obtain ⟨h1, h2, h3⟩ := multiple h k
  refine (Int.mul_eq_zero.mp (?_ : u.at k * n.dot p = 0)).resolve_left hk
  have e : u.at k * n.dot p = n.x * (u.at k * p.x) + n.y * (u.at k * p.y) + n.z * (u.at k * p.z) := by
    simp only [V.dot]; grind
  rw [e, h1, h2, h3]
  simp only [V.dot] at hn
  have e' : n.x * (p.at k * u.x) + n.y * (p.at k * u.y) + n.z * (p.at k * u.z) =
      p.at k * (n.x * u.x + n.y * u.y + n.z * u.z) := by grind
  rw [e', hn, Int.mul_zero]

theorem side_zero_iff_coplanar {l m : Line} (hl : l.Proper) : side l m = 0 ↔ Coplanar l m := by
  constructor
  · intro h
    by_cases hp : Parallel l m
    · by_cases hw : l.dir.cross (m.a.sub l.a) = V.zero
      · obtain ⟨n, n0, nu⟩ := normal_exists l.dir
        exact ⟨n, n0, nu, dot_of_multiple (pivot_ne hl) hp nu, dot_of_multiple (pivot_ne hl) hw nu⟩
      · have nu : (l.dir.cross (m.a.sub l.a)).dot l.dir = 0 := by simp only [V.dot, V.cross]; grind
        exact ⟨_, hw, nu, dot_of_multiple (pivot_ne hl) hp nu, by simp only [V.dot, V.cross]; grind⟩
    · refine ⟨_, hp, by simp only [V.dot, V.cross]; grind, by simp only [V.dot, V.cross]; grind, ?_⟩
      rw [side_as_turn] at h
      simp only [V.dot, V.cross] at *
      grind
  · rintro ⟨n, n0, nu, nv, nw⟩
    rw [side_as_turn]
    generalize l.dir = u at *
    generalize m.dir = v at *
    generalize m.a.sub l.a = w at *
    have hx : (w.cross v).dot u * n.x =
        n.dot w * (v.cross u).x + n.dot v * (u.cross w).x + n.dot u * (w.cross v).x := by
      simp only [V.dot, V.cross]; grind
    have hy : (w.cross v).dot u * n.y =
        n.dot w * (v.cross u).y + n.dot v * (u.cross w).y + n.dot u * (w.cross v).y := by
      simp only [V.dot, V.cross]; grind
    have hz : (w.cross v).dot u * n.z =
        n.dot w * (v.cross u).z + n.dot v * (u.cross w).z + n.dot u * (w.cross v).z := by
      simp only [V.dot, V.cross]; grind
    simp only [nu, nv, nw, Int.zero_mul, Int.add_zero] at hx hy hz
    refine Classical.byContradiction fun hs => n0 (V.ext' ?_ ?_ ?_)
    · exact (Int.mul_eq_zero.mp hx).resolve_left hs
    · exact (Int.mul_eq_zero.mp hy).resolve_left hs
    · exact (Int.mul_eq_zero.mp hz).resolve_left hs

theorem moment_dir (l : Line) : l.moment = l.a.cross l.dir := by
  apply V.ext' <;> simp only [Line.dir, Line.moment, V.sub, V.cross] <;> grind

/-- For parallel lines the moments are proportional by the pivot exactly when a point is shared. -/
theorem moments_iff {l m : Line} (hl : l.Proper) (hm : m.Proper) (hp : Parallel l m) :
    proportional l.moment m.moment (l.dir.at l.pivot) (m.dir.at l.pivot) = true ↔ Share l m := by
  rw [share_iff_aligned hl hp, proportional_iff, moment_dir, moment_dir]
  obtain ⟨e1, e2, e3⟩ := multiple hp l.pivot
  have hk := pivot_ne hl
  have hq : m.dir.at l.pivot ≠ 0 := by
    intro hq
    rw [hq] at e1 e2 e3
    simp only [Int.zero_mul] at e1 e2 e3
    exact hm (V.ext' ((Int.mul_eq_zero.mp e1).resolve_left hk)
      ((Int.mul_eq_zero.mp e2).resolve_left hk) ((Int.mul_eq_zero.mp e3).resolve_left hk))
  generalize l.dir.at l.pivot = pk at *
  generalize m.dir.at l.pivot = qk at *
  simp only [V.cross, V.sub, V.zero, V.mk.injEq]
  generalize l.dir = u at *
  generalize m.dir = v at *
  constructor
  · rintro ⟨h1, h2, h3⟩
    refine ⟨?_, ?_, ?_⟩ <;> apply (Int.mul_eq_zero.mp (?_ : qk * _ = 0)).resolve_left hq <;> grind
  · rintro ⟨h1, h2, h3⟩
    refine ⟨?_, ?_, ?_⟩ <;> grind

theorem relation_meet {l m : Line} (hl : l.Proper) :
    relation l m = .meet ↔ Share l m ∧ ¬ Parallel l m := by
  rw [← directions_iff hl]
  have hz := side_zero_iff l m
  rw [← directions_iff hl] at hz
  simp only [relation]
  split
  · next h => simp; intro s; have := share_side s; omega
  · split
    · next h => simp; intro s; exact absurd (share_side s) h
    · next h1 h2 =>
      have h0 : side l m = 0 := by omega
      split
      · next h => split <;> simp [h]
      · next h => simp only [true_iff]; exact ⟨(hz.mp h0).resolve_right h, h⟩

theorem relation_same {l m : Line} (hl : l.Proper) (hm : m.Proper) :
    relation l m = .same ↔ Parallel l m ∧ Share l m := by
  simp only [relation]
  split
  · next h => simp; intro p; have := parallel_side p; omega
  · split
    · next h => simp; intro p; exact absurd (parallel_side p) h
    · split
      · next h =>
        have hp := (directions_iff hl).mp h
        split
        · next k => simp [hp, (moments_iff hl hm hp).mp k]
        · next k => simp [hp]; exact fun s => k ((moments_iff hl hm hp).mpr s)
      · next h => simp; intro p; exact absurd ((directions_iff hl).mpr p) h

theorem relation_parallel {l m : Line} (hl : l.Proper) (hm : m.Proper) :
    relation l m = .parallel ↔ Parallel l m ∧ ¬ Share l m := by
  simp only [relation]
  split
  · next h => simp; intro p; have := parallel_side p; omega
  · split
    · next h => simp; intro p; exact absurd (parallel_side p) h
    · split
      · next h =>
        have hp := (directions_iff hl).mp h
        split
        · next k => simp [hp, (moments_iff hl hm hp).mp k]
        · next k => simp [hp]; exact fun s => k ((moments_iff hl hm hp).mpr s)
      · next h => simp; intro p; exact absurd ((directions_iff hl).mpr p) h

/-- The signed volume decides which way two lines pass; then they share no point and are not parallel. -/
theorem relation_ccw (l m : Line) : relation l m = .counterclockwise ↔
    0 < l.dir.dot ((m.a.sub l.a).cross (m.b.sub l.a)) := by
  rw [← side_is_volume]
  simp only [relation]
  split
  · next h => simpa using h
  · next h => split <;> (try split) <;> (try split) <;> simp <;> omega

theorem relation_cw (l m : Line) : relation l m = .clockwise ↔
    l.dir.dot ((m.a.sub l.a).cross (m.b.sub l.a)) < 0 := by
  rw [← side_is_volume]
  simp only [relation]
  split
  · next h => simp; omega
  · next h => split <;> (try split) <;> (try split) <;> simp <;> omega

/-- Two common points p / D and q / E of lines that are not parallel are one point: E · p = D · q. -/
theorem meet_unique {l m : Line} (hn : ¬ Parallel l m) {D E : Int} {p q : V}
    (h1 : On D p l) (h2 : On D p m) (k1 : On E q l) (k2 : On E q m) : p.times E = q.times D := by
  obtain ⟨s, s1, s2, s3⟩ := h1
  obtain ⟨t, t1, t2, t3⟩ := h2
  obtain ⟨s', u1, u2, u3⟩ := k1
  obtain ⟨t', v1, v2, v3⟩ := k2
  -- E · p − D · q is a multiple of either direction, by a = E s − D s' and by b = E t − D t'
  have gap : ∀ {P Q A a' u v : Int}, P = D * A + s * u → Q = E * A + s' * u → P = D * a' + t * v →
      Q = E * a' + t' * v → E * P - D * Q = (E * s - D * s') * u ∧
        E * P - D * Q = (E * t - D * t') * v := by
    intro P Q A a' u v h1 h2 h3 h4
    constructor
    · rw [h1, h2]; grind
    · rw [h3, h4]; grind
  obtain ⟨x1, x2⟩ := gap s1 u1 t1 v1
  obtain ⟨y1, y2⟩ := gap s2 u2 t2 v2
  obtain ⟨z1, z2⟩ := gap s3 u3 t3 v3
  have a0 : E * s - D * s' = 0 := by
    refine Classical.byContradiction fun h => hn ?_
    simp only [Parallel, V.cross, V.zero, V.mk.injEq]
    generalize E * s - D * s' = a at *
    generalize E * t - D * t' = b at *
    generalize l.dir = u at *
    generalize m.dir = v at *
    rw [x1] at x2
    rw [y1] at y2
    rw [z1] at z2
    clear x1 y1 z1 s1 s2 s3 t1 t2 t3 u1 u2 u3 v1 v2 v3
    refine ⟨?_, ?_, ?_⟩ <;> apply (Int.mul_eq_zero.mp (?_ : a * _ = 0)).resolve_left h <;> grind
  rw [a0, Int.zero_mul] at x1 y1 z1
  apply V.ext' <;> simp only [V.times] <;> omega

theorem passing_apart {l m : Line} (h : side l m ≠ 0) : ¬ Share l m ∧ ¬ Parallel l m :=
  ⟨fun s => h (share_side s), fun p => h (parallel_side p)⟩

theorem carry {q D s r t a u c v : Int} (w : q * (a - c) = t * v) (e : q * u = r * v) :
    q * (D * a + s * u) = q * D * c + (D * t + s * r) * v := by
  have h : q * (D * a + s * u) = q * D * c + D * (q * (a - c)) + s * (q * u) := by grind
  rw [h, w, e]; grind

theorem parallel_symm {l m : Line} (h : Parallel l m) : Parallel m l := by
  simp only [Parallel, V.cross, V.zero, V.mk.injEq] at *
  refine ⟨?_, ?_, ?_⟩ <;> grind

theorem share_symm {l m : Line} (h : Share l m) : Share m l := by
  obtain ⟨E, q, h0, h1, h2⟩ := h
  exact ⟨E, q, h0, h2, h1⟩

/-- Every point p / D of l is, written with the scale k · D, a point of m. -/
theorem points_of_same {l m : Line} (hm : m.Proper) (hp : Parallel l m) (hs : Share l m)
    {D : Int} {p : V} (h : On D p l) :
    ∃ k : Int, k ≠ 0 ∧ On (k * D) ⟨k * p.x, k * p.y, k * p.z⟩ m := by
  have hp' := parallel_symm hp
  have hs' := share_symm hs
  obtain ⟨u1, u2, u3⟩ := multiple hp' m.pivot
  obtain ⟨w1, w2, w3⟩ := multiple ((share_iff_aligned hm hp').mp hs') m.pivot
  obtain ⟨s, h1, h2, h3⟩ := h
  refine ⟨m.dir.at m.pivot, pivot_ne hm,
    ⟨D * (l.a.sub m.a).at m.pivot + s * l.dir.at m.pivot, ?_, ?_, ?_⟩⟩
  · rw [h1]; exact carry w1 u1
  · rw [h2]; exact carry w2 u2
  · rw [h3]; exact carry w3 u3

/-- The answer `same` means one line: each line's points are the other's. -/
theorem same_line {l m : Line} (hl : l.Proper) (hm : m.Proper) (h : relation l m = .same)
    (D : Int) (p : V) :
    (On D p l → ∃ k : Int, k ≠ 0 ∧ On (k * D) ⟨k * p.x, k * p.y, k * p.z⟩ m) ∧
    (On D p m → ∃ k : Int, k ≠ 0 ∧ On (k * D) ⟨k * p.x, k * p.y, k * p.z⟩ l) := by
  obtain ⟨hp, hs⟩ := (relation_same hl hm).mp h
  exact ⟨points_of_same hm hp hs, points_of_same hl (parallel_symm hp) (share_symm hs)⟩

/-- Every coordinate is at most 50 000 in size. -/
def V.Small (p : V) : Prop := p.x.natAbs ≤ 50000 ∧ p.y.natAbs ≤ 50000 ∧ p.z.natAbs ≤ 50000

theorem product_le {x y : Int} {A B : Nat} (hx : x.natAbs ≤ A) (hy : y.natAbs ≤ B) :
    (x * y).natAbs ≤ A * B := by
  rw [Int.natAbs_mul]; exact Nat.mul_le_mul hx hy

theorem dir_le {l : Line} (ha : l.a.Small) (hb : l.b.Small) :
    l.dir.x.natAbs ≤ 100000 ∧ l.dir.y.natAbs ≤ 100000 ∧ l.dir.z.natAbs ≤ 100000 := by
  simp only [V.Small, Line.dir, V.sub] at *
  omega

theorem moment_le {l : Line} (ha : l.a.Small) (hb : l.b.Small) :
    l.moment.x.natAbs ≤ 5000000000 ∧ l.moment.y.natAbs ≤ 5000000000 ∧
      l.moment.z.natAbs ≤ 5000000000 := by
  obtain ⟨a1, a2, a3⟩ := ha
  obtain ⟨b1, b2, b3⟩ := hb
  have p1 := product_le a2 b3
  have p2 := product_le a3 b2
  have p3 := product_le a3 b1
  have p4 := product_le a1 b3
  have p5 := product_le a1 b2
  have p6 := product_le a2 b1
  simp only [Line.moment, V.cross]
  omega

/-- Each of the six products, the sum after each step in the script's order, and the side product. -/
theorem side_bound {l m : Line} (h1 : l.a.Small) (h2 : l.b.Small) (h3 : m.a.Small)
    (h4 : m.b.Small) :
    (l.dir.x * m.moment.x).natAbs ≤ 5 * 10 ^ 14 ∧ (l.dir.y * m.moment.y).natAbs ≤ 5 * 10 ^ 14 ∧
    (l.dir.z * m.moment.z).natAbs ≤ 5 * 10 ^ 14 ∧ (m.dir.x * l.moment.x).natAbs ≤ 5 * 10 ^ 14 ∧
    (m.dir.y * l.moment.y).natAbs ≤ 5 * 10 ^ 14 ∧ (m.dir.z * l.moment.z).natAbs ≤ 5 * 10 ^ 14 ∧
    (l.dir.x * m.moment.x + l.dir.y * m.moment.y).natAbs ≤ 3 * 10 ^ 15 ∧
    (l.dir.x * m.moment.x + l.dir.y * m.moment.y + l.dir.z * m.moment.z).natAbs ≤ 3 * 10 ^ 15 ∧
    (l.dir.x * m.moment.x + l.dir.y * m.moment.y + l.dir.z * m.moment.z +
      m.dir.x * l.moment.x).natAbs ≤ 3 * 10 ^ 15 ∧
    (l.dir.x * m.moment.x + l.dir.y * m.moment.y + l.dir.z * m.moment.z +
      m.dir.x * l.moment.x + m.dir.y * l.moment.y).natAbs ≤ 3 * 10 ^ 15 ∧
    (side l m).natAbs ≤ 3 * 10 ^ 15 ∧ 3 * 10 ^ 15 < 2 ^ 53 := by
  obtain ⟨u1, u2, u3⟩ := dir_le h1 h2
  obtain ⟨v1, v2, v3⟩ := dir_le h3 h4
  obtain ⟨n1, n2, n3⟩ := moment_le h1 h2
  obtain ⟨k1, k2, k3⟩ := moment_le h3 h4
  have p1 := product_le u1 k1
  have p2 := product_le u2 k2
  have p3 := product_le u3 k3
  have p4 := product_le v1 n1
  have p5 := product_le v2 n2
  have p6 := product_le v3 n3
  simp only [side, V.dot]
  omega

theorem at_le {p : V} {A : Nat} (h : p.x.natAbs ≤ A ∧ p.y.natAbs ≤ A ∧ p.z.natAbs ≤ A)
    (k : Fin 3) : (p.at k).natAbs ≤ A := by
  rcases at_cases p k with ⟨e, _⟩ | ⟨e, _⟩ | ⟨e, _⟩ <;> rw [e] <;> omega

/-- The two products that a coordinate of a moment is the difference of. -/
theorem point_product_le {p q : V} (hp : p.Small) (hq : q.Small) (i k : Fin 3) :
    (p.at i * q.at k).natAbs ≤ 2500000000 :=
  product_le (at_le hp i) (at_le hq k)

/-- Every product that is compared when the side is zero: a coordinate i of a direction or of a
moment times a coordinate k of a direction. -/
theorem pivot_bound {l m : Line} (h1 : l.a.Small) (h2 : l.b.Small) (h3 : m.a.Small)
    (h4 : m.b.Small) (i k : Fin 3) :
    (l.dir.at i * m.dir.at k).natAbs < 2 ^ 53 ∧ (l.moment.at i * m.dir.at k).natAbs < 2 ^ 53 ∧
    (m.moment.at i * l.dir.at k).natAbs < 2 ^ 53 := by
  have a := product_le (at_le (dir_le h1 h2) i) (at_le (dir_le h3 h4) k)
  have b := product_le (at_le (moment_le h1 h2) i) (at_le (dir_le h3 h4) k)
  have c := product_le (at_le (moment_le h3 h4) i) (at_le (dir_le h1 h2) k)
  omega

/-- The model on a request: the sides and the relations of every pair i < j, in order. -/
def lineOf (l : List Int) : Line :=
  ⟨⟨l.getD 0 0, l.getD 1 0, l.getD 2 0⟩, ⟨l.getD 3 0, l.getD 4 0, l.getD 5 0⟩⟩

def Relation.word : Relation → String
  | .counterclockwise => "counterclockwise"
  | .clockwise => "clockwise"
  | .meet => "meet"
  | .parallel => "parallel"
  | .same => "same"

def pairsOf : List Line → List (Line × Line)
  | [] => []
  | l :: t => t.map (fun m => (l, m)) ++ pairsOf t

def sides (lines : List (List Int)) : List Int :=
  (pairsOf (lines.map lineOf)).map fun p => side p.1 p.2

def relations (lines : List (List Int)) : List String :=
  (pairsOf (lines.map lineOf)).map fun p => (relation p.1 p.2).word

end PluckerCoordinates
