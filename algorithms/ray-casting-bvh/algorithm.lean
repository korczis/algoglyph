/-!
# Ray casting with a bounding volume hierarchy, in Lean 4

Exact rational arithmetic (`Rat`, Lean core). `meet r T` is the Möller and Trumbore test of one
triangle. `build` cuts a set of triangles by a rule, `median` (the object median) or `surface` (the
surface area heuristic over 12 slabs an axis). `walk` descends the tree: at an interior node it
tests both children's boxes against the nearest hit so far, walks the one entered first, then the
other. `cast` builds and walks from the root; `scan` tests every triangle in turn.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `meet_iff`: for a ray not parallel to the triangle's plane, the test answers `t` exactly when
  `t` is positive and the ray's point at `t` is a point of the triangle, its border included.
- `opens_of_meet`: if the ray meets a triangle of a set earlier than the nearest hit so far, the
  smallest box around the set passes the slab test, so a box that is skipped hides no nearer hit;
  a ray that runs along a face is included.
- `trace_nearest`: over every tree and for either order of the children, the walk answers a miss
  only when the ray meets no triangle, and else the time and the index of one of the triangles it
  meets, none of which it meets earlier.
- `perm_build`, `median_cuts`, `surface_cuts`: both rules, and the builds by them, keep every
  triangle exactly once. `surface_least`: the cut the heuristic makes is no dearer
  than any other of the 11 it tries on each axis.
- `cast_eq_scan`: casting through the tree of either rule gives the same time as testing every
  triangle, for every leaf size. `cast_eq_scan_of_unique`: when no other triangle is met
  at the nearest time, the triangle named is the same too.
- `cast_cost`: a cast tests no triangle twice and no more of them than brute force, which tests all,
  and makes no more box tests than the tree has nodes; `build_nodes`: those are at most `2 N - 1`.
- `median_halves`, `median_shape`: the median rule puts half of the triangles, rounded down, on the
  left and no centroid there beyond one on the right; `N` triangles with centroids apart, cut down
  to single ones, make `N` leaves, `2 N - 1` nodes and `⌈lg N⌉` levels.

Not proved:
- That `algorithm.rhai` or the plate computes `cast`: no proof connects them to these definitions.
  The tests compare both with each other and with a brute-force search written apart from them.
- What only the implementations have: boxes stored in nodes (the model takes the smallest box anew),
  node numbers, the runs of `order`, the stack in place of recursion and the rows of `steps`.
- Which of several triangles met at one time is named; it depends on the tree.
- Anything about a ray that runs inside a triangle's plane: `meet` answers a miss by definition.
- What only the plate has: floating point with its tolerances, a depth cap of 60, shadow rays that
  stop at any hit, normals and shading.
- That the walk's box tests are of different boxes: only their number is bounded.
- That the heuristic makes a leaf exactly when no cut is cheaper, and takes the first of equal cuts:
  both are in its definition, and no theorem restates them.
- That a hierarchy costs about log N on a typical scene, or that the heuristic's price predicts the
  cost of real rays: only the bounds of `cast_cost`.
- Requests that the contract refuses: the model also answers an empty scene and a zero direction.
-/

namespace Algoglyph.RayCastingBvh

structure V where
  x : Rat
  y : Rat
  z : Rat

structure Ray where
  o : V
  d : V

structure Tri where
  a : V
  b : V
  c : V

def sub (p q : V) : V := ⟨p.x - q.x, p.y - q.y, p.z - q.z⟩
def dot (p q : V) : Rat := p.x * q.x + p.y * q.y + p.z * q.z
def cross (p q : V) : V := ⟨p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x⟩

/-- The determinant of the test: zero exactly when the ray runs parallel to the triangle's plane. -/
def det (r : Ray) (T : Tri) : Rat := dot (sub T.b T.a) (cross r.d (sub T.c T.a))
def uOf (r : Ray) (T : Tri) : Rat := dot (sub r.o T.a) (cross r.d (sub T.c T.a)) / det r T
def vOf (r : Ray) (T : Tri) : Rat := dot r.d (cross (sub r.o T.a) (sub T.b T.a)) / det r T
def tOf (r : Ray) (T : Tri) : Rat := dot (sub T.c T.a) (cross (sub r.o T.a) (sub T.b T.a)) / det r T

/-- The time at which the ray meets the triangle, if it does. -/
def meet (r : Ray) (T : Tri) : Option Rat :=
  if det r T ≠ 0 ∧ 0 ≤ uOf r T ∧ 0 ≤ vOf r T ∧ uOf r T + vOf r T ≤ 1 ∧ 0 < tOf r T
  then some (tOf r T) else none

/-- The point `r.o + t * r.d` is the point of the triangle with weights `1 - u - v, u, v`. -/
def At (r : Ray) (T : Tri) (t u v : Rat) : Prop :=
  r.o.x + t * r.d.x = T.a.x + u * (T.b.x - T.a.x) + v * (T.c.x - T.a.x) ∧
  r.o.y + t * r.d.y = T.a.y + u * (T.b.y - T.a.y) + v * (T.c.y - T.a.y) ∧
  r.o.z + t * r.d.z = T.a.z + u * (T.b.z - T.a.z) + v * (T.c.z - T.a.z)

theorem at_solution (r : Ray) (T : Tri) (h : det r T ≠ 0) :
    At r T (tOf r T) (uOf r T) (vOf r T) := by
  have ht : tOf r T * det r T = dot (sub T.c T.a) (cross (sub r.o T.a) (sub T.b T.a)) :=
    Rat.div_mul_cancel h
  have hu : uOf r T * det r T = dot (sub r.o T.a) (cross r.d (sub T.c T.a)) := Rat.div_mul_cancel h
  have hv : vOf r T * det r T = dot r.d (cross (sub r.o T.a) (sub T.b T.a)) := Rat.div_mul_cancel h
  generalize tOf r T = t at *
  generalize uOf r T = u at *
  generalize vOf r T = v at *
  simp only [det, dot, cross, sub] at *
  refine ⟨?_, ?_, ?_⟩ <;> grind

theorem at_unique (r : Ray) (T : Tri) (h : det r T ≠ 0) {t u v : Rat} (e : At r T t u v) :
    t = tOf r T ∧ u = uOf r T ∧ v = vOf r T := by
  have k : ∀ {p q : Rat}, p * det r T = q → p = q / det r T := by
    intro p q e; rw [← e, Rat.mul_div_cancel h]
  obtain ⟨ex, ey, ez⟩ := e
  refine ⟨k ?_, k ?_, k ?_⟩ <;> simp only [det, dot, cross, sub] <;> grind

/-- `meet` is the geometry: a ray not parallel to the plane meets the triangle at `t` exactly when
`t` is positive and the point at `t` is a point of the triangle. -/
theorem meet_iff (r : Ray) (T : Tri) (h : det r T ≠ 0) (t : Rat) :
    meet r T = some t ↔ 0 < t ∧ ∃ u v, 0 ≤ u ∧ 0 ≤ v ∧ u + v ≤ 1 ∧ At r T t u v := by
  unfold meet
  constructor
  · intro e
    split at e
    · rename_i c
      simp only [Option.some.injEq] at e
      subst e
      exact ⟨c.2.2.2.2, _, _, c.2.1, c.2.2.1, c.2.2.2.1, at_solution r T h⟩
    · simp at e
  · rintro ⟨ht, u, v, hu, hv, huv, e⟩
    obtain ⟨rfl, rfl, rfl⟩ := at_unique r T h e
    rw [ite_eq_left ⟨h, hu, hv, huv, ht⟩]

theorem meet_at {r : Ray} {T : Tri} {t : Rat} (e : meet r T = some t) :
    0 < t ∧ ∃ u v, 0 ≤ u ∧ 0 ≤ v ∧ u + v ≤ 1 ∧ At r T t u v := by
  by_cases h : det r T = 0
  · simp [meet, h] at e
  · exact (meet_iff r T h t).1 e

/-! ## Boxes -/

/-- The smallest and the largest of a list, `0` for the empty one. -/
def low : List Rat → Rat
  | [] => 0
  | [x] => x
  | x :: y :: l => min x (low (y :: l))
def high : List Rat → Rat
  | [] => 0
  | [x] => x
  | x :: y :: l => max x (high (y :: l))

theorem low_le {x : Rat} : ∀ {l : List Rat}, x ∈ l → low l ≤ x
  | [y], h => by simp at h; subst h; simp [low]
  | y :: z :: l, h => by
    rcases List.mem_cons.1 h with rfl | h
    · simp only [low]; grind
    · have := low_le h; simp only [low]; grind

theorem le_high {x : Rat} : ∀ {l : List Rat}, x ∈ l → x ≤ high l
  | [y], h => by simp at h; subst h; simp [high]
  | y :: z :: l, h => by
    rcases List.mem_cons.1 h with rfl | h
    · simp only [high]; grind
    · have := le_high h; simp only [high]; grind

/-- One axis of a ray against one axis of a box: origin, direction, near side, far side. -/
structure Axis where
  o : Rat
  d : Rat
  lo : Rat
  hi : Rat

def corners (f : V → Rat) (ts : List Tri) : List Rat := ts.flatMap fun T => [f T.a, f T.b, f T.c]

/-- The three axes of a ray against the smallest box around the triangles. -/
def axes (r : Ray) (ts : List Tri) : List Axis :=
  [⟨r.o.x, r.d.x, low (corners V.x ts), high (corners V.x ts)⟩,
   ⟨r.o.y, r.d.y, low (corners V.y ts), high (corners V.y ts)⟩,
   ⟨r.o.z, r.d.z, low (corners V.z ts), high (corners V.z ts)⟩]

/-- Where the ray enters and leaves one slab; a ray parallel to it does neither. -/
def enters (as : List Axis) : List Rat :=
  as.filterMap fun a => if a.d = 0 then none else some (min ((a.lo - a.o) / a.d) ((a.hi - a.o) / a.d))
def leaves (as : List Axis) : List Rat :=
  as.filterMap fun a => if a.d = 0 then none else some (max ((a.lo - a.o) / a.d) ((a.hi - a.o) / a.d))

/-- `x < best`, where no hit yet is later than every time. -/
def before (x : Rat) : Option (Rat × Nat) → Bool
  | none => true
  | some (t, _) => decide (x < t)

/-- The slab test: inside every slab the ray runs parallel to, in before out, out after the start,
and in before the nearest hit so far. -/
def opens (r : Ray) (ts : List Tri) (best : Option (Rat × Nat)) : Bool :=
  let as := axes r ts
  (as.all fun a => decide (a.d = 0 → a.lo ≤ a.o ∧ a.o ≤ a.hi)) &&
  ((enters as).all fun e => (leaves as).all fun l => decide (e ≤ l)) &&
  ((leaves as).all fun l => decide (0 < l)) &&
  ((enters as).all fun e => before e best)

theorem slab {o d lo hi t : Rat} (hd : d ≠ 0) (h1 : lo ≤ o + t * d) (h2 : o + t * d ≤ hi) :
    min ((lo - o) / d) ((hi - o) / d) ≤ t ∧ t ≤ max ((lo - o) / d) ((hi - o) / d) := by
  have e1 : (lo - o) / d * d = lo - o := Rat.div_mul_cancel hd
  have e2 : (hi - o) / d * d = hi - o := Rat.div_mul_cancel hd
  generalize (lo - o) / d = p at *
  generalize (hi - o) / d = q at *
  have key : ∀ x y : Rat, 0 < d → x * d ≤ y * d → x ≤ y := by
    intro x y h k
    rcases (show x ≤ y ∨ 0 < x - y by grind) with c | c
    · exact c
    · have := Rat.mul_pos c h; grind
  have key' : ∀ x y : Rat, d < 0 → x * d ≤ y * d → y ≤ x := by
    intro x y h k
    rcases (show y ≤ x ∨ 0 < y - x by grind) with c | c
    · exact c
    · have := Rat.mul_pos c (show 0 < -d by grind); grind
  rcases (show 0 < d ∨ d < 0 by grind) with h | h
  · have := key p t h (by grind); have := key t q h (by grind); grind
  · have := key' p t h (by grind); have := key' t q h (by grind); grind

/-- A point of a triangle lies between the triangle's bounds on each axis. -/
theorem between {a b c u v lo hi : Rat} (hu : 0 ≤ u) (hv : 0 ≤ v) (huv : u + v ≤ 1)
    (ha : lo ≤ a ∧ a ≤ hi) (hb : lo ≤ b ∧ b ≤ hi) (hc : lo ≤ c ∧ c ≤ hi) :
    lo ≤ a + u * (b - a) + v * (c - a) ∧ a + u * (b - a) + v * (c - a) ≤ hi := by
  have hw : 0 ≤ 1 - u - v := by grind
  have p1 := Rat.mul_nonneg hw (show 0 ≤ a - lo by grind)
  have p2 := Rat.mul_nonneg hu (show 0 ≤ b - lo by grind)
  have p3 := Rat.mul_nonneg hv (show 0 ≤ c - lo by grind)
  have q1 := Rat.mul_nonneg hw (show 0 ≤ hi - a by grind)
  have q2 := Rat.mul_nonneg hu (show 0 ≤ hi - b by grind)
  have q3 := Rat.mul_nonneg hv (show 0 ≤ hi - c by grind)
  constructor <;> grind

/-- **Pruning is safe.** If the ray meets a triangle of the set earlier than the nearest hit so
far, the box around the set is opened. -/
theorem opens_of_meet {r : Ray} {ts : List Tri} {T : Tri} {t : Rat} {best : Option (Rat × Nat)}
    (hT : T ∈ ts) (e : meet r T = some t) (hb : before t best = true) : opens r ts best = true := by
  obtain ⟨ht, u, v, hu, hv, huv, ex, ey, ez⟩ := meet_at e
  have inside : ∀ a ∈ axes r ts, a.lo ≤ a.o + t * a.d ∧ a.o + t * a.d ≤ a.hi := by
    have side : ∀ f : V → Rat, (low (corners f ts) ≤ f T.a ∧ f T.a ≤ high (corners f ts)) ∧
        (low (corners f ts) ≤ f T.b ∧ f T.b ≤ high (corners f ts)) ∧
        (low (corners f ts) ≤ f T.c ∧ f T.c ≤ high (corners f ts)) := by
      intro f
      have m : ∀ x ∈ [f T.a, f T.b, f T.c], x ∈ corners f ts := fun x hx =>
        List.mem_flatMap.2 ⟨T, hT, hx⟩
      exact ⟨⟨low_le (m _ (by simp)), le_high (m _ (by simp))⟩,
        ⟨low_le (m _ (by simp)), le_high (m _ (by simp))⟩,
        ⟨low_le (m _ (by simp)), le_high (m _ (by simp))⟩⟩
    intro a ha
    simp only [axes, List.mem_cons, List.not_mem_nil, or_false] at ha
    rcases ha with rfl | rfl | rfl
    · have s := side V.x; simp only [ex]; exact between hu hv huv s.1 s.2.1 s.2.2
    · have s := side V.y; simp only [ey]; exact between hu hv huv s.1 s.2.1 s.2.2
    · have s := side V.z; simp only [ez]; exact between hu hv huv s.1 s.2.1 s.2.2
  have hin : ∀ x ∈ enters (axes r ts), x ≤ t := by
    intro x hx
    obtain ⟨a, ha, h⟩ := List.mem_filterMap.1 hx
    split at h
    · simp at h
    · rename_i hd
      simp only [Option.some.injEq] at h
      rw [← h]; exact (slab hd (inside a ha).1 (inside a ha).2).1
  have hout : ∀ x ∈ leaves (axes r ts), t ≤ x := by
    intro x hx
    obtain ⟨a, ha, h⟩ := List.mem_filterMap.1 hx
    split at h
    · simp at h
    · rename_i hd
      simp only [Option.some.injEq] at h
      rw [← h]; exact (slab hd (inside a ha).1 (inside a ha).2).2
  have hbest : ∀ x, x ≤ t → before x best = true := by
    intro x hx
    cases best with
    | none => rfl
    | some b => simp only [before, decide_eq_true_eq] at *; grind
  simp only [opens, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq]
  refine ⟨⟨⟨?_, ?_⟩, ?_⟩, fun x hx => hbest x (hin x hx)⟩
  · intro a ha hd
    have := inside a ha
    rw [hd] at this
    grind
  · intro x hx y hy
    have := hin x hx; have := hout y hy; grind
  · intro y hy
    have := hout y hy; grind

/-! ## The walk -/

/-- A triangle with its index in the scene. -/
abbrev Item := Nat × Tri

inductive Tree where
  | leaf : List Item → Tree
  | node : Tree → Tree → Tree

def Tree.items : Tree → List Item
  | .leaf is => is
  | .node l r => l.items ++ r.items

/-- The nearest hit so far, the number of box tests, and the triangles tested, in order. -/
structure State where
  best : Option (Rat × Nat)
  boxes : Nat
  tested : List Nat

/-- One triangle: kept only when it is strictly nearer. -/
def test (r : Ray) (s : State) (i : Item) : State :=
  match meet r i.2 with
  | some t => if before t s.best then ⟨some (t, i.1), s.boxes, s.tested ++ [i.1]⟩ else ⟨s.best, s.boxes, s.tested ++ [i.1]⟩
  | none => ⟨s.best, s.boxes, s.tested ++ [i.1]⟩

def boxOpens (r : Ray) (t : Tree) (best : Option (Rat × Nat)) : Bool := opens r (t.items.map (·.2)) best

/-- The walk. `near l r'` says whether the left child is walked first; both children's boxes are
tested before either is walked, as the package does. -/
def walk (r : Ray) (near : Tree → Tree → Bool) : Tree → State → State
  | .leaf is, s => is.foldl (test r) s
  | .node a b, s =>
    let s' : State := ⟨s.best, s.boxes + 2, s.tested⟩
    match boxOpens r a s.best, boxOpens r b s.best with
    | true, true => if near a b then walk r near b (walk r near a s') else walk r near a (walk r near b s')
    | true, false => walk r near a s'
    | false, true => walk r near b s'
    | false, false => s'

/-- The root's own box first, then the walk. -/
def trace (r : Ray) (near : Tree → Tree → Bool) (t : Tree) : State :=
  if boxOpens r t none then walk r near t ⟨none, 1, []⟩ else ⟨none, 1, []⟩

/-- `s'` is `s` improved by the items: the hit is the old one or that of an item, no later than
the old one and no later than any item's. -/
def Improves (r : Ray) (is : List Item) (s s' : State) : Prop :=
  (s'.best = s.best ∨ ∃ i ∈ is, ∃ t, meet r i.2 = some t ∧ s'.best = some (t, i.1)) ∧
  (∀ x, before x s'.best = true → before x s.best = true) ∧
  (∀ i ∈ is, ∀ t, meet r i.2 = some t → before t s'.best = false)

theorem before_self (t : Rat) (i : Nat) : before t (some (t, i)) = false := by
  simp only [before, decide_eq_false_iff_not]; grind

theorem improves_nil (r : Ray) (s s' : State) (h : s'.best = s.best) : Improves r [] s s' :=
  ⟨Or.inl h, fun x hx => h ▸ hx, by simp⟩

/-- Skipping items none of which beats the hit so far is an improvement by them. -/
theorem improves_skip (r : Ray) (is : List Item) (s s' : State) (h : s'.best = s.best)
    (hs : ∀ i ∈ is, ∀ t, meet r i.2 = some t → before t s.best = false) : Improves r is s s' :=
  ⟨Or.inl h, fun _ hx => h ▸ hx, fun i hi t e => h ▸ hs i hi t e⟩

theorem improves_trans {r : Ray} {is js : List Item} {s s' s'' : State}
    (h1 : Improves r is s s') (h2 : Improves r js s' s'') : Improves r (is ++ js) s s'' := by
  refine ⟨?_, fun x hx => h1.2.1 x (h2.2.1 x hx), ?_⟩
  · rcases h2.1 with h | ⟨i, hi, t, e, h⟩
    · rcases h1.1 with h' | ⟨i, hi, t, e, h'⟩
      · exact Or.inl (h.trans h')
      · exact Or.inr ⟨i, by simp [hi], t, e, h.trans h'⟩
    · exact Or.inr ⟨i, by simp [hi], t, e, h⟩
  · intro i hi t e
    rcases List.mem_append.1 hi with hi | hi
    · have := h1.2.2 i hi t e
      cases hb : before t s''.best with
      | false => rfl
      | true => rw [h2.2.1 t hb] at this; exact this
    · exact h2.2.2 i hi t e

theorem improves_perm {r : Ray} {is js : List Item} {s s' : State} (h : ∀ i, i ∈ is ↔ i ∈ js)
    (e : Improves r is s s') : Improves r js s s' := by
  refine ⟨?_, e.2.1, fun i hi => e.2.2 i ((h i).2 hi)⟩
  rcases e.1 with e | ⟨i, hi, e⟩
  · exact Or.inl e
  · exact Or.inr ⟨i, (h i).1 hi, e⟩

theorem improves_test (r : Ray) (s : State) (i : Item) : Improves r [i] s (test r s i) := by
  unfold test
  split
  · rename_i t e
    split
    · rename_i hb
      refine ⟨Or.inr ⟨i, by simp, t, e, rfl⟩, ?_, ?_⟩
      · intro x hx
        cases hs : s.best with
        | none => rfl
        | some b => rw [hs] at hb; simp only [before, decide_eq_true_eq] at *; grind
      · intro j hj t' e'
        simp only [List.mem_singleton] at hj
        subst hj
        rw [e] at e'
        simp only [Option.some.injEq] at e'
        subst e'
        exact before_self _ _
    · rename_i hb
      apply improves_skip r [i] s _ rfl
      intro j hj t' e'
      simp only [List.mem_singleton] at hj
      subst hj
      rw [e] at e'
      simp only [Option.some.injEq] at e'
      subst e'
      simpa using hb
  · rename_i e
    apply improves_skip r [i] s _ rfl
    intro j hj t' e'
    simp only [List.mem_singleton] at hj
    subst hj
    rw [e] at e'
    simp at e'

theorem improves_scan (r : Ray) : ∀ (is : List Item) (s : State), Improves r is s (is.foldl (test r) s)
  | [], s => improves_nil r s s rfl
  | i :: is, s => improves_trans (is := [i]) (improves_test r s i) (improves_scan r is (test r s i))

/-- A box that stays shut holds no triangle that beats the hit so far. -/
theorem shut {r : Ray} {t : Tree} {best : Option (Rat × Nat)} (h : boxOpens r t best = false) :
    ∀ i ∈ t.items, ∀ x, meet r i.2 = some x → before x best = false := by
  intro i hi x e
  cases hb : before x best with
  | false => rfl
  | true =>
    have := opens_of_meet (List.mem_map_of_mem (f := (·.2)) hi) e hb
    rw [boxOpens] at h
    rw [h] at this
    exact this.symm

theorem improves_boxes {r : Ray} {is : List Item} {s s' : State} {n : Nat}
    (h : Improves r is ⟨s.best, n, s.tested⟩ s') : Improves r is s s' := h

theorem improves_walk (r : Ray) (near : Tree → Tree → Bool) :
    ∀ (t : Tree) (s : State), Improves r t.items s (walk r near t s)
  | .leaf is, s => improves_scan r is s
  | .node a b, s => by
    have ha := improves_walk r near a
    have hb := improves_walk r near b
    have swap : ∀ i, i ∈ b.items ++ a.items ↔ i ∈ a.items ++ b.items := by
      intro i; simp [or_comm]
    simp only [walk, Tree.items]
    split
    · split
      · exact improves_trans (improves_boxes (ha _)) (hb _)
      · exact improves_perm swap (improves_trans (improves_boxes (hb _)) (ha _))
    · rename_i _ h
      exact improves_perm swap
        (improves_trans (s' := s) (improves_skip r _ s s rfl (shut h)) (improves_boxes (ha _)))
    · rename_i h _
      exact improves_trans (s' := s) (improves_skip r _ s s rfl (shut h)) (improves_boxes (hb _))
    · rename_i h h'
      exact improves_skip r _ s _ rfl fun i hi =>
        (List.mem_append.1 hi).elim (shut h i) (shut h' i)

/-- `best` is a nearest hit among the items: a miss only when the ray meets none of them, and
otherwise the time of one of them, by its index, with none earlier. -/
def Nearest (r : Ray) (is : List Item) : Option (Rat × Nat) → Prop
  | none => ∀ i ∈ is, meet r i.2 = none
  | some (t, k) => (∃ i ∈ is, i.1 = k ∧ meet r i.2 = some t) ∧
      ∀ i ∈ is, ∀ t', meet r i.2 = some t' → t ≤ t'

theorem nearest_of_improves {r : Ray} {is : List Item} {s s' : State} (h0 : s.best = none)
    (h : Improves r is s s') : Nearest r is s'.best := by
  obtain ⟨h1, -, h3⟩ := h
  cases hs : s'.best with
  | none =>
    intro i hi
    cases e : meet r i.2 with
    | none => rfl
    | some t => have := h3 i hi t e; rw [hs] at this; simp [before] at this
  | some b =>
    obtain ⟨t, k⟩ := b
    refine ⟨?_, ?_⟩
    · rcases h1 with h | ⟨i, hi, t', e, h⟩
      · rw [hs, h0] at h; simp at h
      · rw [hs] at h
        simp only [Option.some.injEq, Prod.mk.injEq] at h
        exact ⟨i, hi, h.2.symm, h.1 ▸ e⟩
    · intro i hi t' e
      have := h3 i hi t' e
      rw [hs] at this
      simp only [before, decide_eq_false_iff_not] at this
      grind

/-- **The walk finds a nearest hit**, over any tree and in either order of the children. -/
theorem trace_nearest (r : Ray) (near : Tree → Tree → Bool) (t : Tree) :
    Nearest r t.items (trace r near t).best := by
  unfold trace
  split
  · exact nearest_of_improves rfl (improves_walk r near t _)
  · rename_i h
    exact nearest_of_improves (s := ⟨none, 1, []⟩) rfl
      (improves_skip r _ _ _ rfl (shut (by simpa using h)))

/-- Two nearest hits over the same triangles are at the same time. -/
theorem nearest_time {r : Ray} {is js : List Item} (hij : ∀ i, i ∈ is ↔ i ∈ js)
    {x y : Option (Rat × Nat)} (hx : Nearest r is x) (hy : Nearest r js y) :
    x.map (·.1) = y.map (·.1) := by
  match x, y with
  | none, none => rfl
  | none, some (t, k) =>
    obtain ⟨⟨i, hi, -, e⟩, -⟩ := hy
    rw [hx i ((hij i).2 hi)] at e; simp at e
  | some (t, k), none =>
    obtain ⟨⟨i, hi, -, e⟩, -⟩ := hx
    rw [hy i ((hij i).1 hi)] at e; simp at e
  | some (t, k), some (t', k') =>
    obtain ⟨⟨i, hi, -, e⟩, hl⟩ := hx
    obtain ⟨⟨j, hj, -, e'⟩, hl'⟩ := hy
    have := hl j ((hij j).2 hj) t' e'
    have := hl' i ((hij i).1 hi) t e
    simp only [Option.map_some, Option.some.injEq]; grind

/-! ## The cost -/

def Tree.inner : Tree → Nat
  | .leaf _ => 0
  | .node l r => l.inner + r.inner + 1

def Tree.nodes : Tree → Nat
  | .leaf _ => 1
  | .node l r => l.nodes + r.nodes + 1

def Tree.leafCount : Tree → Nat
  | .leaf _ => 1
  | .node l r => l.leafCount + r.leafCount

/-- A binary tree has one interior node fewer than leaves. -/
theorem nodes_leaves : ∀ t : Tree, t.nodes + 1 = 2 * t.leafCount ∧ t.nodes = 2 * t.inner + 1
  | .leaf _ => by simp [Tree.nodes, Tree.leafCount, Tree.inner]
  | .node l r => by
    have := nodes_leaves l; have := nodes_leaves r
    simp only [Tree.nodes, Tree.leafCount, Tree.inner]; omega

def ids (is : List Item) : List Nat := is.map (·.1)

theorem scan_tested (r : Ray) : ∀ (is : List Item) (s : State),
    (is.foldl (test r) s).tested = s.tested ++ ids is ∧ (is.foldl (test r) s).boxes = s.boxes
  | [], s => by simp [ids]
  | i :: is, s => by
    have h : (test r s i).tested = s.tested ++ [i.1] ∧ (test r s i).boxes = s.boxes := by
      unfold test; split
      · split <;> simp
      · simp
    have h' := scan_tested r is (test r s i)
    simp only [List.foldl_cons]
    rw [h'.1, h'.2, h.1, h.2]; simp [ids]

/-- The walk adds each triangle to the tested ones at most as often as the tree holds it, and makes
at most two box tests for each interior node. -/
theorem walk_cost (r : Ray) (near : Tree → Tree → Bool) : ∀ (t : Tree) (s : State),
    (∀ k, (walk r near t s).tested.count k ≤ s.tested.count k + (ids t.items).count k) ∧
    (walk r near t s).tested.length ≤ s.tested.length + t.items.length ∧
    (walk r near t s).boxes ≤ s.boxes + 2 * t.inner
  | .leaf is, s => by
    have := scan_tested r is s
    simp only [walk, Tree.items, Tree.inner, this.1, this.2, List.count_append, List.length_append]
    simp [ids]
  | .node a b, s => by
    have ha := walk_cost r near a
    have hb := walk_cost r near b
    simp only [walk, Tree.items, Tree.inner, List.length_append, ids, List.map_append,
      List.count_append] at *
    split
    · split
      · have h1 := ha ⟨s.best, s.boxes + 2, s.tested⟩
        have h2 := hb (walk r near a ⟨s.best, s.boxes + 2, s.tested⟩)
        simp only at h1
        exact ⟨fun k => by have := h1.1 k; have := h2.1 k; omega, by omega, by omega⟩
      · have h1 := hb ⟨s.best, s.boxes + 2, s.tested⟩
        have h2 := ha (walk r near b ⟨s.best, s.boxes + 2, s.tested⟩)
        simp only at h1
        exact ⟨fun k => by have := h1.1 k; have := h2.1 k; omega, by omega, by omega⟩
    · have h1 := ha ⟨s.best, s.boxes + 2, s.tested⟩
      simp only at h1
      exact ⟨fun k => by have := h1.1 k; omega, by omega, by omega⟩
    · have h1 := hb ⟨s.best, s.boxes + 2, s.tested⟩
      simp only at h1
      exact ⟨fun k => by have := h1.1 k; omega, by omega, by omega⟩
    · exact ⟨fun k => by simp only; omega, by simp only; omega, by simp only; omega⟩

/-- A ray tests each triangle at most as often as the tree holds it, and makes at most as many
box tests as the tree has nodes. -/
theorem trace_cost (r : Ray) (near : Tree → Tree → Bool) (t : Tree) :
    (∀ k, (trace r near t).tested.count k ≤ (ids t.items).count k) ∧
    (trace r near t).tested.length ≤ t.items.length ∧ (trace r near t).boxes ≤ t.nodes := by
  have hn := (nodes_leaves t).2
  unfold trace
  split
  · have h := walk_cost r near t ⟨none, 1, []⟩
    simp only [List.count_nil, List.length_nil] at h
    exact ⟨fun k => by have := h.1 k; omega, by omega, by omega⟩
  · exact ⟨fun k => by simp, by simp, by simp only; omega⟩

/-! ## The build -/

/-- Three times the centroid of a triangle, along one axis. -/
def Tri.sum (f : V → Rat) (T : Tri) : Rat := f T.a + f T.b + f T.c

def sums (f : V → Rat) (is : List Item) : List Rat := is.map fun i => i.2.sum f
def spread (f : V → Rat) (is : List Item) : Rat := high (sums f is) - low (sums f is)

/-- The axis along which the centroids spread most, the first of equals. -/
def longest (is : List Item) : V → Rat :=
  if spread V.y is ≤ spread V.x is ∧ spread V.z is ≤ spread V.x is then V.x
  else if spread V.z is ≤ spread V.y is then V.y else V.z

/-- By the centroid, and by the index where centroids agree. -/
def Le (f : V → Rat) (i j : Item) : Prop := i.2.sum f < j.2.sum f ∨ (i.2.sum f = j.2.sum f ∧ i.1 ≤ j.1)

instance (f : V → Rat) (i j : Item) : Decidable (Le f i j) := by unfold Le; infer_instance

def insert (f : V → Rat) (i : Item) : List Item → List Item
  | [] => [i]
  | j :: l => if Le f i j then i :: j :: l else j :: insert f i l

def sorted (f : V → Rat) (is : List Item) : List Item := is.foldr (insert f) []

/-- The object median: the lower half of the centroids along the longest axis goes left. -/
def median (is : List Item) : Option (List Item × List Item) :=
  if spread (longest is) is = 0 then none
  else some ((sorted (longest is) is).take (is.length / 2), (sorted (longest is) is).drop (is.length / 2))

/-- Half the surface of the smallest box around the triangles. -/
def area (is : List Item) : Rat :=
  let side := fun f : V → Rat => high (corners f (is.map (·.2))) - low (corners f (is.map (·.2)))
  side V.x * side V.y + side V.y * side V.z + side V.z * side V.x

/-- The first `j + 1` of 12 slabs across the centroids, and the rest. -/
def bins (f : V → Rat) (is : List Item) (j : Nat) : List Item × List Item :=
  is.partition fun i => decide (12 * (i.2.sum f - low (sums f is)) < (j + 1) * spread f is)

def price (p : List Item × List Item) : Rat := p.1.length * area p.1 + p.2.length * area p.2

/-- The 11 cuts of each axis that leave no side empty. -/
def cuts (is : List Item) : List (List Item × List Item) :=
  [V.x, V.y, V.z].flatMap fun f => if spread f is = 0 then [] else
    ((List.range 11).map (bins f is)).filter fun p => !p.1.isEmpty && !p.2.isEmpty

/-- The cheapest, the first of equals. -/
def cheapest : List (List Item × List Item) → Option (List Item × List Item)
  | [] => none
  | p :: l => match cheapest l with
    | none => some p
    | some q => if price q < price p then some q else some p

/-- The surface area heuristic: one step down costs a triangle test, so a leaf stays whole when it
is no dearer than its cheapest cut. -/
def surface (is : List Item) : Option (List Item × List Item) :=
  match cheapest (cuts is) with
  | none => none
  | some p => if is.length * max 1 (area is) ≤ max 1 (area is) + price p then none else some p

/-- A rule for cutting a set of triangles in two, or not. -/
abbrev Rule := List Item → Option (List Item × List Item)

/-- Cut by the rule down to `size` triangles; `n` is fuel, and `cast` gives as much as there are
triangles. -/
def build (rule : Rule) (size : Nat) : Nat → List Item → Tree
  | 0, is => .leaf is
  | n + 1, is =>
    if is.length ≤ size then .leaf is
    else match rule is with
      | none => .leaf is
      | some (l, r) => .node (build rule size n l) (build rule size n r)

/-- A rule that only cuts: both parts together are the set. -/
def Cuts (rule : Rule) : Prop := ∀ is l r, rule is = some (l, r) → (l ++ r).Perm is

theorem perm_insert (f : V → Rat) (i : Item) : ∀ l, (insert f i l).Perm (i :: l)
  | [] => List.Perm.refl _
  | j :: l => by
    unfold insert
    split
    · exact List.Perm.refl _
    · exact ((perm_insert f i l).cons j).trans (List.Perm.swap i j l)

theorem perm_sorted (f : V → Rat) : ∀ is, (sorted f is).Perm is
  | [] => List.Perm.refl _
  | i :: is => (perm_insert f i _).trans ((perm_sorted f is).cons i)

theorem median_cuts : Cuts median := by
  intro is l r h
  unfold median at h
  split at h
  · simp at h
  · simp only [Option.some.injEq, Prod.mk.injEq] at h
    rw [← h.1, ← h.2, List.take_append_drop]
    exact perm_sorted _ is

theorem cheapest_mem : ∀ {l : List (List Item × List Item)} {p}, cheapest l = some p →
    p ∈ l ∧ ∀ q ∈ l, price p ≤ price q
  | q :: l, p, h => by
    unfold cheapest at h
    split at h
    · rename_i e
      simp only [Option.some.injEq] at h
      subst h
      have : l = [] := by
        cases l with
        | nil => rfl
        | cons a l => unfold cheapest at e; split at e <;> (try split at e) <;> simp at e
      subst this
      exact ⟨by simp, fun q hq => by simp at hq; subst hq; exact Rat.le_refl⟩
    · rename_i s e
      have ih := cheapest_mem e
      split at h <;> simp only [Option.some.injEq] at h <;> subst h
      · rename_i c
        refine ⟨by simp [ih.1], fun x hx => ?_⟩
        rcases List.mem_cons.1 hx with rfl | hx
        · grind
        · exact ih.2 x hx
      · rename_i c
        refine ⟨by simp, fun x hx => ?_⟩
        rcases List.mem_cons.1 hx with rfl | hx
        · exact Rat.le_refl
        · have := ih.2 x hx; grind

theorem surface_cuts : Cuts surface := by
  intro is l r h
  unfold surface at h
  split at h
  · simp at h
  · rename_i p e
    split at h
    · simp at h
    · simp only [Option.some.injEq] at h
      have hm := (cheapest_mem e).1
      obtain ⟨f, -, hp⟩ := List.mem_flatMap.1 hm
      split at hp
      · simp at hp
      · obtain ⟨j, -, hj⟩ := List.mem_map.1 (List.mem_filter.1 hp).1
        rw [h] at hj
        simp only [bins, List.partition_eq_filter_filter, Prod.mk.injEq] at hj
        rw [← hj.1, ← hj.2]
        exact List.filter_append_perm _ is

/-- The cut that the heuristic makes is no dearer than any other of its cuts, 11 an axis. -/
theorem surface_least {is : List Item} {p : List Item × List Item} (h : surface is = some p) :
    ∀ q ∈ cuts is, price p ≤ price q := by
  unfold surface at h
  split at h
  · simp at h
  · rename_i q e
    split at h
    · simp at h
    · simp only [Option.some.injEq] at h
      exact h ▸ (cheapest_mem e).2

/-- The build loses no triangle, invents none and doubles none. -/
theorem perm_build {rule : Rule} (hr : Cuts rule) (size : Nat) : ∀ n is,
    (build rule size n is).items.Perm is
  | 0, is => List.Perm.refl _
  | n + 1, is => by
    unfold build
    split
    · exact List.Perm.refl _
    · split
      · exact List.Perm.refl _
      · rename_i l r e
        exact ((perm_build hr size n l).append (perm_build hr size n r)).trans (hr is l r e)

/-! ## The shape of the tree of medians -/

theorem le_total (f : V → Rat) {i j : Item} (h : ¬Le f i j) : Le f j i := by
  unfold Le at *; grind

theorem le_trans (f : V → Rat) {i j k : Item} (h : Le f i j) (h' : Le f j k) : Le f i k := by
  unfold Le at *; grind

theorem pairwise_insert (f : V → Rat) (i : Item) : ∀ l, l.Pairwise (Le f) → (insert f i l).Pairwise (Le f)
  | [], _ => by simp [insert]
  | j :: l, h => by
    have hj := List.pairwise_cons.1 h
    unfold insert
    split
    · rename_i c
      refine List.pairwise_cons.2 ⟨fun k hk => ?_, h⟩
      rcases List.mem_cons.1 hk with rfl | hk
      · exact c
      · exact le_trans f c (hj.1 k hk)
    · rename_i c
      refine List.pairwise_cons.2 ⟨fun k hk => ?_, pairwise_insert f i l hj.2⟩
      rcases List.mem_cons.1 ((perm_insert f i l).mem_iff.1 hk) with rfl | hk
      · exact le_total f c
      · exact hj.1 k hk

theorem pairwise_sorted (f : V → Rat) : ∀ is, (sorted f is).Pairwise (Le f)
  | [] => List.Pairwise.nil
  | i :: is => pairwise_insert f i _ (pairwise_sorted f is)

/-- The cut of `median`: half of the triangles on the left, and no centroid there beyond one on the right. -/
theorem median_halves {is l r : List Item} (h : median is = some (l, r)) :
    l.length = is.length / 2 ∧ r.length = is.length - is.length / 2 ∧
    ∀ i ∈ l, ∀ j ∈ r, i.2.sum (longest is) ≤ j.2.sum (longest is) := by
  unfold median at h
  split at h
  · simp at h
  · simp only [Option.some.injEq, Prod.mk.injEq] at h
    have hl := (perm_sorted (longest is) is).length_eq
    have hp := pairwise_sorted (longest is) is
    rw [← List.take_append_drop (is.length / 2) (sorted (longest is) is)] at hp
    have hp := (List.pairwise_append.1 hp).2.2
    rw [h.1, h.2] at hp
    refine ⟨by rw [← h.1, List.length_take]; omega, by rw [← h.2, List.length_drop]; omega, ?_⟩
    intro i hi j hj
    have := hp i hi j hj
    unfold Le at this; grind

/-- No two of the triangles have one centroid. -/
def Apart (is : List Item) : Prop :=
  is.Pairwise fun i j => ¬(i.2.sum V.x = j.2.sum V.x ∧ i.2.sum V.y = j.2.sum V.y ∧ i.2.sum V.z = j.2.sum V.z)

theorem apart_perm {is js : List Item} (h : is.Perm js) (a : Apart js) : Apart is :=
  (h.pairwise_iff (fun h h' => h ⟨h'.1.symm, h'.2.1.symm, h'.2.2.symm⟩)).2 a

theorem spread_nonneg (f : V → Rat) : ∀ is, 0 ≤ spread f is
  | [] => by simp only [spread, sums, List.map_nil, low, high]; grind
  | i :: is => by
    have h1 := low_le (l := sums f (i :: is)) (x := i.2.sum f) (by simp [sums])
    have h2 := le_high (l := sums f (i :: is)) (x := i.2.sum f) (by simp [sums])
    unfold spread; grind

/-- The median rule refuses to cut only triangles whose centroids are all one point. -/
theorem median_none {is : List Item} (h : median is = none) :
    ∀ i ∈ is, ∀ j ∈ is, i.2.sum V.x = j.2.sum V.x ∧ i.2.sum V.y = j.2.sum V.y ∧ i.2.sum V.z = j.2.sum V.z := by
  have h0 : spread (longest is) is = 0 := by
    unfold median at h
    split at h
    · assumption
    · simp at h
  have nx := spread_nonneg V.x is; have ny := spread_nonneg V.y is; have nz := spread_nonneg V.z is
  have all : spread V.x is = 0 ∧ spread V.y is = 0 ∧ spread V.z is = 0 := by
    unfold longest at h0; split at h0 <;> (try split at h0) <;> grind
  have one : ∀ f : V → Rat, spread f is = 0 → ∀ i ∈ is, ∀ j ∈ is, i.2.sum f = j.2.sum f := by
    intro f hf i hi j hj
    have m : ∀ k ∈ is, k.2.sum f ∈ sums f is := fun k hk => List.mem_map.2 ⟨k, hk, rfl⟩
    have := low_le (m i hi); have := le_high (m i hi)
    have := low_le (m j hj); have := le_high (m j hj)
    unfold spread at hf; grind
  exact fun i hi j hj => ⟨one V.x all.1 i hi j hj, one V.y all.2.1 i hi j hj, one V.z all.2.2 i hi j hj⟩

/-- Edges from the root to the deepest leaf. -/
def Tree.depth : Tree → Nat
  | .leaf _ => 0
  | .node l r => max l.depth r.depth + 1

/-- Halving makes a shallow tree: at most `k` levels for at most `2 ^ k` triangles. -/
theorem median_depth {size : Nat} (hs : 1 ≤ size) : ∀ n k is, is.length ≤ 2 ^ k →
    (build median size n is).depth ≤ k
  | 0, k, is, _ => Nat.zero_le k
  | n + 1, k, is, h => by
    unfold build
    split
    · exact Nat.zero_le k
    · split
      · exact Nat.zero_le k
      · rename_i c l r e
        have hh := median_halves e
        cases k with
        | zero => simp only [Nat.pow_zero] at h; omega
        | succ k =>
          rw [Nat.pow_succ] at h
          have h1 := median_depth hs n k l (by omega)
          have h2 := median_depth hs n k r (by omega)
          simp only [Tree.depth]; omega

/-- Cut down to single triangles, a tree has a leaf for each and more than `k` levels for more than
`2 ^ k` of them. -/
theorem median_single : ∀ n is, is ≠ [] → is.length ≤ n → Apart is →
    (build median 1 n is).leafCount = is.length ∧ is.length ≤ 2 ^ (build median 1 n is).depth
  | 0, is, h0, h, _ => absurd (List.length_eq_zero_iff.1 (by omega)) h0
  | n + 1, is, h0, h, ha => by
    have hpos : 0 < is.length := List.length_pos_iff.2 h0
    unfold build
    split
    · simp only [Tree.leafCount, Tree.depth]; omega
    · rename_i c
      split
      · rename_i e
        have hn := median_none e
        match is, c, ha with
        | i :: j :: l, _, ha =>
          exact absurd (hn i (by simp) j (by simp)) ((List.pairwise_cons.1 ha).1 j (by simp))
        | [_], c, _ => simp at c
        | [], c, _ => simp at c
      · rename_i l r e
        have hh := median_halves e
        have hp := List.pairwise_append.1 (apart_perm (median_cuts is l r e) ha)
        have h1 := median_single n l (fun x => by simp [x] at hh; omega) (by omega) hp.1
        have h2 := median_single n r (fun x => by simp [x] at hh; omega) (by omega) hp.2.1
        simp only [Tree.leafCount, Tree.depth]
        refine ⟨by omega, ?_⟩
        have b1 := Nat.pow_le_pow_right (n := 2) (by omega)
          (Nat.le_max_left (build median 1 n l).depth (build median 1 n r).depth)
        have b2 := Nat.pow_le_pow_right (n := 2) (by omega)
          (Nat.le_max_right (build median 1 n l).depth (build median 1 n r).depth)
        rw [Nat.pow_succ]; omega

/-- **The shape the page claims.** `N` triangles with centroids apart, halved down to single ones,
make `N` leaves, `2 N - 1` nodes and as many levels as the least `k` with `N ≤ 2 ^ k`. -/
theorem median_shape {is : List Item} (h0 : is ≠ []) (ha : Apart is) :
    let t := build median 1 is.length is
    t.leafCount = is.length ∧ t.nodes = 2 * is.length - 1 ∧
    ∀ k, t.depth ≤ k ↔ is.length ≤ 2 ^ k := by
  intro t
  have hs := median_single is.length is h0 (Nat.le_refl _) ha
  have hn := (nodes_leaves t).1
  refine ⟨hs.1, by have : t.leafCount = is.length := hs.1; omega, fun k => ⟨fun h => ?_, ?_⟩⟩
  · exact Nat.le_trans hs.2 (Nat.pow_le_pow_right (by omega) h)
  · exact median_depth (Nat.le_refl 1) is.length k is

/-- A rule that leaves no side of a cut empty. -/
def Proper (rule : Rule) : Prop :=
  ∀ is l r, 2 ≤ is.length → rule is = some (l, r) → 0 < l.length ∧ 0 < r.length

theorem median_proper : Proper median := by
  intro is l r h e
  have := median_halves e
  omega

theorem surface_proper : Proper surface := by
  intro is l r _ h
  unfold surface at h
  split at h
  · simp at h
  · rename_i p e
    split at h
    · simp at h
    · simp only [Option.some.injEq] at h
      obtain ⟨f, -, hp⟩ := List.mem_flatMap.1 (cheapest_mem e).1
      split at hp
      · simp at hp
      · have hf := (List.mem_filter.1 hp).2
        rw [h] at hf
        simp only [Bool.and_eq_true, Bool.not_eq_true', List.isEmpty_eq_false_iff] at hf
        exact ⟨List.length_pos_iff.2 hf.1, List.length_pos_iff.2 hf.2⟩

/-- Either rule makes at most `2 N - 1` nodes for `N` triangles. -/
theorem build_nodes {rule : Rule} (hc : Cuts rule) (hp : Proper rule) {size : Nat} (hs : 1 ≤ size) :
    ∀ n is, 0 < is.length → (build rule size n is).nodes ≤ 2 * is.length - 1
  | 0, is, h => by simp only [build, Tree.nodes]; omega
  | n + 1, is, h => by
    unfold build
    split
    · simp only [Tree.nodes]; omega
    · split
      · simp only [Tree.nodes]; omega
      · rename_i l r e
        have hl := (hc is l r e).length_eq
        rw [List.length_append] at hl
        have hq := hp is l r (by omega) e
        have h1 := build_nodes hc hp hs n l hq.1
        have h2 := build_nodes hc hp hs n r hq.2
        simp only [Tree.nodes]; omega

/-! ## Casting -/

/-- When the ray enters a box: the latest of its entries into the slabs. -/
def entry (r : Ray) (t : Tree) : Rat := high (enters (axes r (t.items.map (·.2))))

def scene (ts : List Tri) : List Item := ts.zipIdx.map fun p => (p.2, p.1)

/-- Build by the rule, then walk nearer child first. -/
def cast (rule : Rule) (size : Nat) (ts : List Tri) (r : Ray) : State :=
  trace r (fun a b => decide (entry r a ≤ entry r b)) (build rule size ts.length (scene ts))

/-- Brute force: every triangle in turn. -/
def scan (ts : List Tri) (r : Ray) : State := (scene ts).foldl (test r) ⟨none, 0, []⟩

theorem nearest_perm {r : Ray} {is js : List Item} (h : ∀ i, i ∈ is ↔ i ∈ js) :
    ∀ {b : Option (Rat × Nat)}, Nearest r is b → Nearest r js b
  | none, hb => fun i hi => hb i ((h i).2 hi)
  | some (_, _), ⟨⟨i, hi, e⟩, hl⟩ => ⟨⟨i, (h i).1 hi, e⟩, fun i hi => hl i ((h i).2 hi)⟩

theorem cast_nearest {rule : Rule} (hr : Cuts rule) (size : Nat) (ts : List Tri) (r : Ray) :
    Nearest r (scene ts) (cast rule size ts r).best :=
  nearest_perm (fun _ => (perm_build hr size ts.length (scene ts)).mem_iff) (trace_nearest r _ _)

theorem scan_nearest (ts : List Tri) (r : Ray) : Nearest r (scene ts) (scan ts r).best :=
  nearest_of_improves rfl (improves_scan r (scene ts) _)

/-- **The hierarchy changes the cost, never the time**, whichever rule cuts it. -/
theorem cast_eq_scan {rule : Rule} (hr : Cuts rule) (size : Nat) (ts : List Tri) (r : Ray) :
    (cast rule size ts r).best.map (·.1) = (scan ts r).best.map (·.1) :=
  nearest_time (fun _ => Iff.rfl) (cast_nearest hr size ts r) (scan_nearest ts r)

/-- When no other triangle is met at the nearest time, the triangle named is the same too. -/
theorem cast_eq_scan_of_unique {rule : Rule} (hr : Cuts rule) (size : Nat) (ts : List Tri) (r : Ray)
    (hu : ∀ t, (scan ts r).best.map (·.1) = some t → ∀ i ∈ scene ts, ∀ j ∈ scene ts,
      meet r i.2 = some t → meet r j.2 = some t → i.1 = j.1) :
    (cast rule size ts r).best = (scan ts r).best := by
  have ht := cast_eq_scan hr size ts r
  have hx := cast_nearest hr size ts r
  have hy := scan_nearest ts r
  generalize (cast rule size ts r).best = x at *
  generalize (scan ts r).best = y at *
  match x, y with
  | none, none => rfl
  | none, some _ => simp at ht
  | some _, none => simp at ht
  | some (t, k), some (t', k') =>
    simp only [Option.map_some, Option.some.injEq] at ht
    subst ht
    obtain ⟨⟨i, hi, ei, mi⟩, -⟩ := hx
    obtain ⟨⟨j, hj, ej, mj⟩, -⟩ := hy
    rw [← ei, ← ej, hu t rfl i hi j hj mi mj]

/-- A ray cast through the tree tests no triangle twice, no more triangles than brute force, which
tests them all, and no more boxes than the tree has nodes. -/
theorem cast_cost {rule : Rule} (hr : Cuts rule) (size : Nat) (ts : List Tri) (r : Ray) :
    (cast rule size ts r).tested.Nodup ∧
    (cast rule size ts r).tested.length ≤ (scan ts r).tested.length ∧
    (scan ts r).tested = List.range ts.length ∧
    (cast rule size ts r).boxes ≤ (build rule size ts.length (scene ts)).nodes := by
  have hi : ids (scene ts) = List.range ts.length := by
    simp only [ids, scene, List.map_map]
    have : ((fun x : Item => x.1) ∘ fun p : Tri × Nat => (p.2, p.1)) = Prod.snd := rfl
    rw [this, List.zipIdx_map_snd, List.range_eq_range']
  have hs : (scan ts r).tested = List.range ts.length := by
    unfold scan; rw [(scan_tested r (scene ts) _).1, hi]; rfl
  have hp := perm_build hr size ts.length (scene ts)
  have hc := trace_cost r (fun a b => decide (entry r a ≤ entry r b)) (build rule size ts.length (scene ts))
  refine ⟨List.nodup_iff_count.2 fun k => ?_, ?_, hs, hc.2.2⟩
  · have h1 := hc.1 k
    unfold ids at h1
    rw [(hp.map (·.1)).count_eq k] at h1
    have h2 := List.nodup_iff_count.1 (List.nodup_range (n := ts.length)) k
    rw [← hi] at h2
    exact Nat.le_trans h1 h2
  · have h1 := hc.2.1
    rw [hp.length_eq] at h1
    rw [hs, List.length_range]
    have hn : (scene ts).length = ts.length := by simp [scene]
    rw [hn] at h1
    exact h1

/-! ## Reading the reference cases -/

def triOf : List Int → Tri
  | [a, b, c, d, e, f, g, h, i] => ⟨⟨a, b, c⟩, ⟨d, e, f⟩, ⟨g, h, i⟩⟩
  | _ => ⟨⟨0, 0, 0⟩, ⟨0, 0, 0⟩, ⟨0, 0, 0⟩⟩
def rayOf : List Int → Ray
  | [a, b, c, d, e, f] => ⟨⟨a, b, c⟩, ⟨d, e, f⟩⟩
  | _ => ⟨⟨0, 0, 0⟩, ⟨0, 0, 0⟩⟩

/-- A hit as the package writes it: the triangle, then the time as a fraction in lowest terms;
`-1` and `1/0` for a miss. -/
def hitOf (s : State) : List Int :=
  match s.best with
  | none => [-1, 1, 0]
  | some (t, k) => [k, t.num, t.den]

/-- The run of one ray under the split the request names. -/
def runOf (split : String) (size : Nat) (ts : List Tri) (r : Ray) : State :=
  if split = "median" then cast median size ts r
  else if split = "sah" then cast surface size ts r
  else scan ts r

/-- What a request comes to: the hits, the box tests and the triangle tests of all its rays. -/
def answer (split : String) (size : Nat) (triangles rays : List (List Int)) : List (List Int) × List Nat :=
  let runs := rays.map fun r => runOf split size (triangles.map triOf) (rayOf r)
  (runs.map hitOf, [(runs.map (·.boxes)).sum, (runs.map (·.tested.length)).sum])

end Algoglyph.RayCastingBvh
