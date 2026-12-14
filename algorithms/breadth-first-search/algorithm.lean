/-!
# Breadth-first search on a grid

A path on the grid as a list of cells, in Lean 4 core (no Mathlib), each a unit step from the one
before: what `fn check` tests of the path the package returns, whose length is the reported cost
plus one. The theorem here bounds that cost from below by the Manhattan distance of the start and
the goal (`manhattan_le`): each unit step changes one coordinate by one, so no path is shorter than
the sum of the two coordinate gaps, whatever the walls.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `dist_triangle`: the gap between two numbers obeys the triangle inequality.
- `manhattan_le`: a walk of unit steps from `a` with `k` steps ends at most `k` from `a` in the
  Manhattan distance; so a path the check accepts costs at least the start-to-goal distance.

Not proved:
- That the cost `algorithm.rhai` reports is the fewest moves: the script runs breadth-first search
  from a first-in first-out queue, and no theorem here states that the first arrival at the goal is
  the cheapest. `test/rhai-graphs-batch-01.test.ts` and the folder's tests hold the script to the
  graph engine and to its own `fn check` instead.
- That the path avoids the walls and stays inside the grid (the check tests both; the model has
  neither), and the other numbers the result reports (`processed`, `distances`).
-/

namespace BreadthFirstSearch

/-- The gap between two natural numbers, `|a − b|`. -/
def dist (a b : Nat) : Nat := (a - b) + (b - a)

theorem dist_triangle (a b c : Nat) : dist a c ≤ dist a b + dist b c := by
  unfold dist; omega

/-- A grid cell, (column, row). -/
abbrev Cell := Nat × Nat

/-- One move to a 4-connected neighbour: one coordinate changes by one. -/
def Step (p q : Cell) : Prop := dist p.1 q.1 + dist p.2 q.2 = 1

/-- Each cell of the list is one move from the next. -/
def Walk : List Cell → Prop
  | a :: b :: t => Step a b ∧ Walk (b :: t)
  | _ => True

/-- The cell a walk from `a` through `t` ends at. -/
def last : Cell → List Cell → Cell
  | a, [] => a
  | _, b :: t => last b t

theorem manhattan_le : ∀ (t : List Cell) (a : Cell), Walk (a :: t) →
    dist a.1 (last a t).1 + dist a.2 (last a t).2 ≤ t.length := by
  intro t
  induction t with
  | nil => intro a _; simp [last, dist]
  | cons b t ih =>
    intro a h
    have hs : Step a b := h.1
    have hr := ih b h.2
    have hl : last a (b :: t) = last b t := rfl
    rw [hl]
    simp only [List.length_cons]
    unfold Step at hs
    have t₁ := dist_triangle a.1 b.1 (last b t).1
    have t₂ := dist_triangle a.2 b.2 (last b t).2
    omega

end BreadthFirstSearch
