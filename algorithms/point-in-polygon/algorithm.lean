/-!
# Point in polygon

A polygon as its list of vertices on the integer grid, closed back to the first, in Lean 4 core
(no Mathlib), and the ray test of `algorithm.rhai` as `crossings` and `inside`: an edge counts when
it spans the ray's height half-open (`spans`: one end on or below it, the other strictly above)
and the crossing lies right of the point, one orientation test (`crossesRight`); the point is
inside when the count is odd.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `orient_flip`, `crosses_flip`: an edge walked the other way has the opposite orientation and
  is counted the same, so the answer does not depend on the polygon's direction.
- `flips_path`, `spanning_even`: the edges of a closed polygon that span any one height are even
  in number, whatever the polygon: each step from on-or-below to above is matched by one back.
  This is why a vertex on the ray, counted once by the half-open rule, keeps the parity sound.
- `crosses_of_left`: for a point left of both ends of an edge, the edge counts exactly when it
  spans the point's height.
- `far_left_outside`: a point left of every vertex is outside, for every polygon: its ray crosses
  every spanning edge, an even number. The ray's parity is anchored where the answer is known.
- `reference_crossings`, `reference_inside`: on the reference request of `algorithm.rhai` the
  counts and answers are the ones the package returns, checked by `decide`.

Not proved:
- That `algorithm.rhai` computes `crossings`: the script is a separate program walking the same
  edges in another order (from the closing edge), which leaves a count unchanged;
  `algorithms/point-in-polygon/tests/point-in-polygon-package.test.ts` holds it to the kernel, to
  the winding number by quadrants, and to its own `fn check`.
- That odd parity means inside in the sense of the Jordan curve theorem, and that a ray in any
  other direction (the upward one `fn check` casts) gives the same parity off the boundary: no
  theorem here states either.
- The counts the result reports (`edges_examined`, `orientation_tests`, `count_inside`).
-/

namespace PointInPolygon

/-- A point of the integer grid. -/
abbrev P := Int × Int

/-- A point as `cases.json` lists it, `[x, y]`. -/
def pointOf (v : List Int) : P := (v.getD 0 0, v.getD 1 0)

/-- (b − a) × (c − a): positive when a, b, c turn counter-clockwise. -/
def orient (a b c : P) : Int := (b.1 - a.1) * (c.2 - a.2) - (b.2 - a.2) * (c.1 - a.1)

theorem orient_flip (a b p : P) : orient b a p = -orient a b p := by unfold orient; grind

/-- Consecutive pairs of a list: the edges of a path through it. -/
def pairs : List P → List (P × P)
  | a :: b :: t => (a, b) :: pairs (b :: t)
  | _ => []

/-- The edges of the closed polygon through `poly`, the last vertex joined back to the first. -/
def closedEdges : List P → List (P × P)
  | [] => []
  | x :: rest => pairs (x :: rest ++ [x])

/-- The edge spans height y half-open: one end on or below it, the other strictly above. -/
def spans (y : Int) (e : P × P) : Bool := (decide (e.1.2 ≤ y)) != (decide (e.2.2 ≤ y))

/-- The edge counts for the ray from p to the right: it rises through p's height with p on its
left, or falls through it with p on its right. -/
def crossesRight (p : P) (e : P × P) : Bool :=
  (decide (e.1.2 ≤ p.2) && decide (p.2 < e.2.2) && decide (0 < orient e.1 e.2 p)) ||
    (decide (e.2.2 ≤ p.2) && decide (p.2 < e.1.2) && decide (orient e.1 e.2 p < 0))

def crossings (poly : List P) (p : P) : Nat := (closedEdges poly).countP (crossesRight p)

def inside (poly : List P) (p : P) : Bool := crossings poly p % 2 == 1

theorem crosses_flip (p a b : P) : crossesRight p (b, a) = crossesRight p (a, b) := by
  have h := orient_flip a b p
  unfold crossesRight
  simp only
  rw [h]
  generalize orient a b p = o
  by_cases h1 : a.2 ≤ p.2 <;> by_cases h2 : p.2 < b.2 <;> by_cases h3 : b.2 ≤ p.2 <;>
    by_cases h4 : p.2 < a.2 <;> by_cases h5 : 0 < o <;> by_cases h6 : o < 0 <;>
    simp [h1, h2, h3, h4, h5, h6] <;> omega

/-- How often consecutive Booleans of a list differ. -/
def flips : List Bool → Nat
  | a :: b :: t => (if a = b then 0 else 1) + flips (b :: t)
  | _ => 0

theorem flips_path (l : List Bool) : ∀ a b : Bool,
    flips (a :: l ++ [b]) % 2 = if a = b then 0 else 1 := by
  induction l with
  | nil => intro a b; cases a <;> cases b <;> decide
  | cons c t ih =>
    intro a b
    have e : flips (a :: (c :: t) ++ [b]) = (if a = c then 0 else 1) + flips (c :: t ++ [b]) := by
      simp [flips]
    rw [e]
    have := ih c b
    cases a <;> cases b <;> cases c <;> simp_all <;> omega

theorem spans_pairs (y : Int) (l : List P) :
    (pairs l).countP (spans y) = flips (l.map fun v => decide (v.2 ≤ y)) := by
  induction l with
  | nil => rfl
  | cons a t ih =>
    cases t with
    | nil => rfl
    | cons b u =>
      simp only [List.map_cons] at ih
      simp only [pairs, List.countP_cons, List.map_cons, flips]
      rw [ih]
      unfold spans
      by_cases h1 : a.2 ≤ y <;> by_cases h2 : b.2 ≤ y <;> simp [h1, h2] <;> omega

theorem spanning_even (y : Int) (poly : List P) : (closedEdges poly).countP (spans y) % 2 = 0 := by
  cases poly with
  | nil => rfl
  | cons x rest =>
    simp only [closedEdges]
    rw [spans_pairs]
    simp only [List.map_cons, List.map_append, List.map_nil]
    rw [flips_path]
    simp

theorem crosses_of_left {p a b : P} (ha : p.1 < a.1) (hb : p.1 < b.1) :
    crossesRight p (a, b) = spans p.2 (a, b) := by
  have up : ∀ u v : P, p.1 < u.1 → p.1 < v.1 → u.2 ≤ p.2 → p.2 < v.2 → 0 < orient u v p := by
    intro u v hu hv h1 h2
    have e : orient u v p = (v.2 - u.2 - (p.2 - u.2)) * (u.1 - p.1) + (p.2 - u.2) * (v.1 - p.1) := by
      unfold orient; grind
    have q1 := Int.mul_pos (show 0 < v.2 - u.2 - (p.2 - u.2) by omega) (show 0 < u.1 - p.1 by omega)
    have q2 := Int.mul_nonneg (show 0 ≤ p.2 - u.2 by omega) (show 0 ≤ v.1 - p.1 by omega)
    omega
  have hf := orient_flip a b p
  unfold crossesRight spans
  simp only
  by_cases h1 : a.2 ≤ p.2 <;> by_cases h2 : b.2 ≤ p.2
  · simp [h1, h2] <;> omega
  · have := up a b ha hb h1 (by omega)
    simp [h1, h2, this] <;> omega
  · have := up b a hb ha h2 (by omega)
    simp [h1, h2] <;> omega
  · simp [h1, h2] <;> omega

theorem pairs_mem {l : List P} {e : P × P} (h : e ∈ pairs l) : e.1 ∈ l ∧ e.2 ∈ l := by
  induction l with
  | nil => simp [pairs] at h
  | cons a t ih =>
    cases t with
    | nil => simp [pairs] at h
    | cons b u =>
      simp only [pairs, List.mem_cons] at h
      rcases h with h | h
      · subst h; simp
      · have := ih h
        exact ⟨List.mem_cons_of_mem _ this.1, List.mem_cons_of_mem _ this.2⟩

theorem closed_mem {poly : List P} {e : P × P} (h : e ∈ closedEdges poly) :
    e.1 ∈ poly ∧ e.2 ∈ poly := by
  cases poly with
  | nil => simp [closedEdges] at h
  | cons x rest =>
    have := pairs_mem h
    simp only [List.mem_append, List.mem_cons] at this ⊢
    constructor
    · rcases this.1 with (h | h) | h <;> simp_all
    · rcases this.2 with (h | h) | h <;> simp_all

theorem far_left_outside (poly : List P) (p : P) (h : ∀ v ∈ poly, p.1 < v.1) :
    inside poly p = false := by
  have c : crossings poly p = (closedEdges poly).countP (spans p.2) := by
    unfold crossings
    apply List.countP_congr
    intro e he
    have m := closed_mem he
    rw [crosses_of_left (h _ m.1) (h _ m.2)]
  have := spanning_even p.2 poly
  unfold inside
  rw [c]
  simp [this]

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def reference : List P := [(0, 0), (8, 0), (8, 6), (6, 6), (6, 2), (2, 2), (2, 6), (0, 6)]

def referencePoints : List P := [(1, 3), (4, 4), (7, 5), (4, 1), (9, 2), (-1, 2), (4, 2)]

theorem reference_crossings : referencePoints.map (crossings reference) = [3, 2, 1, 1, 0, 4, 2] := by
  decide

theorem reference_inside :
    referencePoints.map (inside reference) = [true, false, true, true, false, false, false] := by
  decide

end PointInPolygon
