/-!
# Graham scan

Points on the integer grid, in Lean 4 core (no Mathlib), and the stack of `algorithm.rhai` as the
function `scan`: each point pops the top while the last three do not turn strictly left
(`pop`), then is pushed. The stack is kept top first.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `scan_chain`: for every order of the points, whatever it is, the stack the scan leaves turns
  strictly left at every vertex between its ends (`Chain`): the invariant "the stack is a convex
  chain at every step", proved for the model of the loop, not checked on examples.
- `scan_mem`: every vertex the scan keeps is one it was given, so the hull is made of input
  points.
- `scan_length`: the stack never holds more points than were pushed, one per point of the order,
  so the pops `fn check` counts as n − h are never negative.
- `corner_not_between`: a vertex v with orient a v b > 0 lies on no point of the segment ab.
- `reference_sorted`, `reference_scan`: on the reference request of `algorithm.rhai`
  (`fn example()`) the angular order around the anchor is sorted by the package's comparison,
  and the scan of it leaves the five corners the package returns, checked by `decide`.
- `reference_supports`, `reference_closes`: every point lies on or left of every edge of that
  hull, and the closing turns (at the last corner and at the anchor) are strict left turns,
  checked by `decide`.

Not proved:
- That `algorithm.rhai` computes `scan`, or sorts as `reference_sorted` states: the script is a
  separate program; `algorithms/graham-scan/tests/graham-scan-package.test.ts` holds it to the
  kernel, to Andrew's monotone chain, and to its own `fn check`.
- That the scan of an angular order returns the hull on every input: `scan_chain` gives the
  convex chain, but that no point is left outside it (the closing turns and the support of every
  edge) is shown on the reference request only.
- The count the result reports (`scan_tests`).
-/

namespace GrahamScan

/-- A point of the integer grid. -/
abbrev P := Int × Int

/-- (b − a) × (c − a): positive when a, b, c turn counter-clockwise. -/
def orient (a b c : P) : Int := (b.1 - a.1) * (c.2 - a.2) - (b.2 - a.2) * (c.1 - a.1)

def dist2 (a b : P) : Int := (a.1 - b.1) * (a.1 - b.1) + (a.2 - b.2) * (a.2 - b.2)

/-- Pop the top (first) of the stack while it and the one below make no strict left turn
toward p. -/
def pop (p : P) : List P → List P
  | a :: b :: t => if orient b a p ≤ 0 then pop p (b :: t) else a :: b :: t
  | s => s

/-- Push every point of the order in turn, popping first. -/
def scan : List P → List P → List P
  | st, [] => st
  | st, p :: ps => scan (p :: pop p st) ps

/-- A stack, top first, that turns strictly left at every vertex between its ends. -/
def Chain : List P → Prop
  | a :: b :: c :: t => 0 < orient c b a ∧ Chain (b :: c :: t)
  | _ => True

theorem chain_tail {a : P} {s : List P} (h : Chain (a :: s)) : Chain s := by
  match s, h with
  | [], _ => trivial
  | [_], _ => trivial
  | _ :: _ :: _, h => exact h.2

theorem pop_chain (p : P) (s : List P) (h : Chain s) : Chain (pop p s) := by
  induction s with
  | nil => simp [pop, Chain]
  | cons a t ih =>
    match t, ih, h with
    | [], _, _ => simp [pop, Chain]
    | b :: u, ih, h =>
      simp only [pop]
      split
      · exact ih (chain_tail h)
      · exact h

theorem pop_top (p : P) (s : List P) :
    ∀ a b t, pop p s = a :: b :: t → 0 < orient b a p := by
  induction s with
  | nil => intro a b t h; simp [pop] at h
  | cons x r ih =>
    intro a b t h
    match r, ih, h with
    | [], _, h => simp [pop] at h
    | y :: u, ih, h =>
      simp only [pop] at h
      split at h
      · exact ih a b t h
      · next hn =>
        simp only [List.cons.injEq] at h
        obtain ⟨rfl, rfl, rfl⟩ := h
        omega

theorem push_chain (p : P) (s : List P) (h : Chain s)
    (top : ∀ a b t, s = a :: b :: t → 0 < orient b a p) : Chain (p :: s) := by
  match s, h, top with
  | [], _, _ => trivial
  | [_], _, _ => trivial
  | a :: b :: t, h, top => exact ⟨top a b t rfl, h⟩

theorem scan_chain (ps : List P) : ∀ st : List P, Chain st → Chain (scan st ps) := by
  induction ps with
  | nil => intro st h; exact h
  | cons p ps ih =>
    intro st h
    exact ih _ (push_chain p _ (pop_chain p st h) (pop_top p st))

theorem pop_sub (p : P) (s : List P) : ∀ x, x ∈ pop p s → x ∈ s := by
  induction s with
  | nil => intro x h; simp [pop] at h
  | cons a t ih =>
    intro x h
    match t, ih, h with
    | [], _, h => simpa [pop] using h
    | b :: u, ih, h =>
      simp only [pop] at h
      split at h
      · exact List.mem_cons_of_mem _ (ih x h)
      · exact h

theorem scan_mem (ps : List P) : ∀ st x, x ∈ scan st ps → x ∈ st ∨ x ∈ ps := by
  induction ps with
  | nil => intro st x h; exact Or.inl h
  | cons p ps ih =>
    intro st x h
    rcases ih _ x h with h | h
    · rcases List.mem_cons.mp h with h | h
      · exact Or.inr (h ▸ List.mem_cons_self)
      · exact Or.inl (pop_sub p st x h)
    · exact Or.inr (List.mem_cons_of_mem _ h)

theorem pop_length (p : P) (s : List P) : (pop p s).length ≤ s.length := by
  induction s with
  | nil => simp [pop]
  | cons a t ih =>
    match t, ih with
    | [], _ => simp [pop]
    | b :: u, ih =>
      simp only [pop]
      split
      · simp only [List.length_cons] at ih ⊢; omega
      · exact Nat.le_refl _

theorem scan_length (ps : List P) : ∀ st, (scan st ps).length ≤ st.length + ps.length := by
  induction ps with
  | nil => intro st; simp [scan]
  | cons p ps ih =>
    intro st
    have := ih (p :: pop p st)
    have := pop_length p st
    simp only [scan, List.length_cons] at *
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

/-- The package's comparison: x before y around o, by angle, nearer first on a common ray. -/
def before (o x y : P) : Bool :=
  0 < orient o x y || (orient o x y == 0 && dist2 o x < dist2 o y)

/-- A point as `cases.json` lists it, `[x, y]`. -/
def pointOf (v : List Int) : P := (v.getD 0 0, v.getD 1 0)

/-- The lowest point, the leftmost of those. -/
def lowest (pts : List P) : P :=
  pts.foldl (fun a b => if b.2 < a.2 || (b.2 == a.2 && b.1 < a.1) then b else a) (pts.getD 0 (0, 0))

/-- Put p into a list in the package's angular order around o. -/
def place (o p : P) : List P → List P
  | [] => [p]
  | q :: t => if before o p q then p :: q :: t else q :: place o p t

/-- The whole algorithm: the angular order around the lowest point, then the scan. -/
def graham (pts : List P) : List P :=
  let o := lowest pts
  (scan [o] ((pts.filter (· != o)).foldr (place o) [])).reverse

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def referencePoints : List P :=
  [(3, 1), (0, 0), (4, 0), (8, 0), (10, 4), (8, 4), (8, 8), (4, 8), (0, 8), (0, 4), (4, 4),
    (2, 6), (6, 2)]

/-- The anchor, and the other points in the package's angular order around it. -/
def anchor : P := (0, 0)

def referenceOrder : List P :=
  [(4, 0), (8, 0), (3, 1), (6, 2), (10, 4), (8, 4), (4, 4), (8, 8), (4, 8), (2, 6), (0, 4), (0, 8)]

/-- The hull the package returns on it, `hull`, counter-clockwise from the anchor. -/
def referenceHull : List P := [(0, 0), (8, 0), (10, 4), (8, 8), (0, 8)]

theorem reference_sorted : referenceOrder.Pairwise (fun x y => before anchor x y = true) := by
  decide

theorem reference_order_perm : (anchor :: referenceOrder).Perm referencePoints := by decide

theorem reference_scan : (scan [anchor] referenceOrder).reverse = referenceHull := by decide

/-- Hull vertex i, cyclically. -/
def hv (i : Nat) : P := referenceHull.getD (i % 5) (0, 0)

theorem reference_supports : ∀ i, i < 5 → ∀ c ∈ referencePoints, 0 ≤ orient (hv i) (hv (i + 1)) c := by
  decide

theorem reference_closes : 0 < orient (hv 3) (hv 4) (hv 5) ∧ 0 < orient (hv 4) (hv 5) (hv 6) := by
  decide

end GrahamScan
