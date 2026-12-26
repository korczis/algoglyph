/-!
# Gift wrapping

Points on the integer grid, in Lean 4 core (no Mathlib), the march of `algorithm.rhai` as the
function `marchFrom` (each step a fold over the points, `step`), and what `fn check` asserts of
the hull it returns: every point lies on or left of every hull edge, and every hull vertex is a
strict left turn.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `weighted_left`: if every point lies on or left of an edge ab, so does every weighted sum of
  them with weights ≥ 0, read from a: the whole convex hull of the input lies in the half-plane
  of each edge the check accepts, so the hull it accepts holds every convex combination of the
  points.
- `corner_not_between`: a vertex v with orient a v b > 0 lies on no point of the segment ab, so a
  point in the middle of a hull edge never passes the check as a corner.
- `reference_march`: the model of the march, started at the lowest point of the reference request
  (`fn example()`), returns the five corners the package returns, checked by `decide`.
- `reference_supports`, `reference_corners`, `reference_from_input`: on that request every point
  lies on or left of every edge of that hull, every corner is a strict left turn, and every corner
  is an input point, checked by `decide`.

Not proved:
- That `algorithm.rhai` computes `marchFrom`: the script is a separate program comparing input
  indices where the model compares points (the same for distinct points);
  `algorithms/gift-wrapping/tests/gift-wrapping-package.test.ts` holds it to the kernel, to
  Andrew's monotone chain, and to its own `fn check`.
- That the march returns the hull on every input (that each step's candidate has no point strictly
  to its right): the step's comparison is transitive only for points within a half-plane of the
  current corner, and no theorem here states that.
- The count the result reports (`orientation_tests`, h(n − 2)).
-/

namespace GiftWrapping

/-- A point of the integer grid. -/
abbrev P := Int × Int

/-- (b − a) × (c − a): positive when a, b, c turn counter-clockwise. -/
def orient (a b c : P) : Int := (b.1 - a.1) * (c.2 - a.2) - (b.2 - a.2) * (c.1 - a.1)

def dist2 (a b : P) : Int := (a.1 - b.1) * (a.1 - b.1) + (a.2 - b.2) * (a.2 - b.2)

/-- Σ w·(p − a) over weighted points, coordinate by coordinate. -/
def wsum (a : P) : List (Int × P) → Int × Int
  | [] => (0, 0)
  | (w, p) :: t => (w * (p.1 - a.1) + (wsum a t).1, w * (p.2 - a.2) + (wsum a t).2)

/-- Σ w · orient a b p. -/
def worient (a b : P) : List (Int × P) → Int
  | [] => 0
  | (w, p) :: t => w * orient a b p + worient a b t

theorem worient_eq (a b : P) (ws : List (Int × P)) :
    worient a b ws = (b.1 - a.1) * (wsum a ws).2 - (b.2 - a.2) * (wsum a ws).1 := by
  induction ws with
  | nil => simp [worient, wsum]
  | cons x t ih =>
    obtain ⟨w, p⟩ := x
    simp only [worient, wsum]
    rw [ih]
    unfold orient
    grind

theorem weighted_left (a b : P) (ws : List (Int × P))
    (hw : ∀ x ∈ ws, 0 ≤ x.1) (hs : ∀ x ∈ ws, 0 ≤ orient a b x.2) :
    0 ≤ (b.1 - a.1) * (wsum a ws).2 - (b.2 - a.2) * (wsum a ws).1 := by
  rw [← worient_eq]
  induction ws with
  | nil => simp [worient]
  | cons x t ih =>
    obtain ⟨w, p⟩ := x
    simp only [worient]
    have h1 : 0 ≤ w * orient a b p := Int.mul_nonneg (hw (w, p) (by simp)) (hs (w, p) (by simp))
    have h2 := ih (fun y hy => hw y (List.mem_cons_of_mem _ hy))
      (fun y hy => hs y (List.mem_cons_of_mem _ hy))
    omega

/-- The point v lies on the segment ab: D·v = D·a + T·(b − a) with D > 0, 0 ≤ T ≤ D. -/
def OnSeg (a b v : P) : Prop :=
  ∃ D T : Int, 0 < D ∧ 0 ≤ T ∧ T ≤ D ∧
    D * v.1 = D * a.1 + T * (b.1 - a.1) ∧ D * v.2 = D * a.2 + T * (b.2 - a.2)

theorem corner_not_between {a v b : P} (h : 0 < orient a v b) : ¬ OnSeg a b v := by
  rintro ⟨D, T, h0, _, _, hx, hy⟩
  have e : D * orient a v b = 0 := by
    have : D * orient a v b = (D * v.1 - D * a.1) * (b.2 - a.2) - (D * v.2 - D * a.2) * (b.1 - a.1) := by
      unfold orient; grind
    rw [this]
    grind
  rcases Int.mul_eq_zero.mp e with e | e <;> omega

/-- Whether r should replace the candidate q from p: strictly right of pq, or on its line and
farther. -/
def better (p q r : P) : Bool :=
  orient p q r < 0 || (orient p q r == 0 && dist2 p q < dist2 p r)

/-- One step of the march from p: the first candidate is the first point that is not p, then
every other point is tested against the candidate. -/
def step (pts : List P) (p : P) : P :=
  let q0 := if pts.head? == some p then pts.getD 1 p else pts.getD 0 p
  pts.foldl (fun q r => if r == p || r == q then q else if better p q r then r else q) q0

/-- The march from p back to start, at most `fuel` steps. -/
def marchFrom (pts : List P) (start p : P) : Nat → List P
  | 0 => [p]
  | k + 1 => let q := step pts p; if q == start then [p] else p :: marchFrom pts start q k

/-- A point as `cases.json` lists it, `[x, y]`. -/
def pointOf (v : List Int) : P := (v.getD 0 0, v.getD 1 0)

/-- The lowest point, the leftmost of those. -/
def lowest (pts : List P) : P :=
  pts.foldl (fun a b => if b.2 < a.2 || (b.2 == a.2 && b.1 < a.1) then b else a) (pts.getD 0 (0, 0))

/-- The whole march: from the lowest point back to it. -/
def wrap (pts : List P) : List P := marchFrom pts (lowest pts) (lowest pts) pts.length

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def referencePoints : List P :=
  [(3, 1), (0, 0), (4, 0), (8, 0), (10, 4), (8, 4), (8, 8), (4, 8), (0, 8), (0, 4), (4, 4),
    (2, 6), (6, 2)]

/-- The hull the package returns on it, `hull`. -/
def referenceHull : List P := [(0, 0), (8, 0), (10, 4), (8, 8), (0, 8)]

theorem reference_march : marchFrom referencePoints (0, 0) (0, 0) 13 = referenceHull := by decide

/-- Hull vertex i, cyclically. -/
def hv (i : Nat) : P := referenceHull.getD (i % 5) (0, 0)

theorem reference_supports : ∀ i, i < 5 → ∀ c ∈ referencePoints, 0 ≤ orient (hv i) (hv (i + 1)) c := by
  decide

theorem reference_corners : ∀ i, i < 5 → 0 < orient (hv i) (hv (i + 1)) (hv (i + 2)) := by decide

theorem reference_from_input : ∀ v ∈ referenceHull, v ∈ referencePoints := by decide

end GiftWrapping
