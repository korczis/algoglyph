/-!
# Breadth-first search on a grid

A path on the grid as a list of cells, in Lean 4 core (no Mathlib), each a unit step from the one
before: what `fn check` tests of the path the package returns, whose length is the reported cost
plus one. The theorem here bounds that cost from below by the Manhattan distance of the start and
the goal (`manhattan_le`): each unit step changes one coordinate by one, so no path is shorter than
the sum of the two coordinate gaps, whatever the walls. A sharper bound comes from the distances the
package returns (`numbers_bound_moves`): when the start is numbered 0 and no move raises the number by
more than one, `k` moves never end at a number above `k`. `fn check` tests exactly that rule on every
move out of a cell nearer than the goal, so the reported cost is the fewest moves.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `dist_triangle`: the gap between two numbers obeys the triangle inequality.
- `manhattan_le`: a walk of unit steps from `a` with `k` steps ends at most `k` from `a` in the
  Manhattan distance; so a path the check accepts costs at least the start-to-goal distance.
- `numbers_bound_moves`: along moves that each raise a cell's number by at most one, the last number
  is at most the first plus the number of moves; `cost_is_least` is the case the check uses, a start
  numbered 0.
- `mem_ring_iff`: the model `ring` lists exactly the cells at the end of `k` moves onto open cells.
- `fewest_is_least`: the number the model `fewest` answers is the length of a way from the start to
  the goal, and no way is shorter.

Not proved:
- That `fewest` finds a way whenever one exists: it looks for ways of fewer moves than the grid has
  cells, which is enough because a shortest way visits no cell twice; that step has no theorem here.
- That `algorithm.rhai` computes these distances: the script runs breadth-first search from a
  first-in first-out queue, the model has no queue, and no proof connects the two. The contract's
  oracle, the reference cases and the folder's tests hold the script to them instead.
- That `fn check` tests every move a shorter path could make: it skips the moves out of cells at
  the goal's distance or beyond, which no path shorter than the cost can use.
- The path itself and the number of cells `processed`: the model answers the number of moves only.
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

/-- Each cell of the list is one allowed move from the next, for any rule `move` of what is allowed. -/
def Moves {α : Type} (move : α → α → Prop) : List α → Prop
  | a :: b :: t => move a b ∧ Moves move (b :: t)
  | _ => True

/-- The place a list of moves from `a` through `t` ends at. -/
def finish {α : Type} : α → List α → α
  | a, [] => a
  | _, b :: t => finish b t

theorem numbers_bound_moves {α : Type} {move : α → α → Prop} {number : α → Nat}
    (rise : ∀ a b, move a b → number b ≤ number a + 1) :
    ∀ (t : List α) (a : α), Moves move (a :: t) → number (finish a t) ≤ number a + t.length := by
  intro t
  induction t with
  | nil => intro a _; simp [finish]
  | cons b t ih =>
    intro a h
    have hs := rise a b h.1
    have hr := ih b h.2
    have hf : finish a (b :: t) = finish b t := rfl
    rw [hf]
    simp only [List.length_cons]
    omega

/-- With the start numbered 0, every way to a cell takes at least as many moves as its number. -/
theorem cost_is_least {α : Type} {move : α → α → Prop} {number : α → Nat} {start : α}
    (zero : number start = 0) (rise : ∀ a b, move a b → number b ≤ number a + 1)
    (t : List α) (h : Moves move (start :: t)) : number (finish start t) ≤ t.length := by
  have := numbers_bound_moves rise t start h
  omega

/-- A grid: its width, its height and its walls. -/
structure Grid where
  width : Nat
  height : Nat
  walls : List Cell

/-- A cell of the grid that is not a wall. -/
def Grid.isOpen (g : Grid) (c : Cell) : Bool :=
  decide (c.1 < g.width) && decide (c.2 < g.height) && !g.walls.contains c

/-- The open neighbours of a cell. -/
def Grid.next (g : Grid) (c : Cell) : List Cell :=
  ([(c.1 + 1, c.2), (c.1, c.2 + 1)] ++ (if c.1 = 0 then [] else [(c.1 - 1, c.2)])
    ++ (if c.2 = 0 then [] else [(c.1, c.2 - 1)])).filter g.isOpen

/-- `Way g k a c`: from `a` to `c` in exactly `k` moves onto open cells. -/
inductive Way (g : Grid) (a : Cell) : Nat → Cell → Prop
  | start : Way g a 0 a
  | move {k : Nat} {b c : Cell} : Way g a k b → c ∈ g.next b → Way g a (k + 1) c

/-- The model: the cells at the end of exactly `k` moves, each listed once. -/
def ring (g : Grid) (a : Cell) : Nat → List Cell
  | 0 => [a]
  | k + 1 => ((ring g a k).flatMap g.next).eraseDups

theorem mem_ring_iff (g : Grid) (a : Cell) (k : Nat) (c : Cell) : c ∈ ring g a k ↔ Way g a k c := by
  induction k generalizing c with
  | zero =>
    constructor
    · intro h; have : c = a := by simpa [ring] using h
      subst this; exact Way.start
    · intro h; cases h; simp [ring]
  | succ k ih =>
    simp only [ring, List.mem_eraseDups, List.mem_flatMap]
    constructor
    · rintro ⟨b, hb, hc⟩; exact Way.move ((ih b).mp hb) hc
    · intro h; cases h with
      | move hb hc => exact ⟨_, (ih _).mpr hb, hc⟩

/-- The fewest moves from `a` to `c`, looked for up to one move per cell of the grid. -/
def fewest (g : Grid) (a c : Cell) : Option Nat :=
  (List.range (g.width * g.height)).find? fun k => (ring g a k).contains c

/-- The model is right: the number it answers is the length of a way, and no way is shorter. -/
theorem fewest_is_least (g : Grid) (a c : Cell) (k : Nat) (h : fewest g a c = some k) :
    Way g a k c ∧ ∀ j, Way g a j c → k ≤ j := by
  unfold fewest at h
  have found := List.find?_some h
  refine ⟨(mem_ring_iff g a k c).mp (by simpa using found), fun j hj => ?_⟩
  rw [List.find?_range_eq_some] at h
  refine Nat.le_of_not_lt fun lt => ?_
  have := h.2.2 j lt
  simp [(mem_ring_iff g a j c).mpr hj] at this

/-- The cost as the package reports it: −1 where no way was found. -/
def cost (g : Grid) (a c : Cell) : Int := match fewest g a c with | some k => k | none => -1

/-- A cell and a grid as the request gives them. -/
def cell (c : List Nat) : Cell := (c.getD 0 0, c.getD 1 0)
def grid (width height : Nat) (walls : List (List Nat)) : Grid := ⟨width, height, walls.map cell⟩

end BreadthFirstSearch
