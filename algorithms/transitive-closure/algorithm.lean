/-!
# Transitive closure: what a round knows, in Lean 4

Warshall's method in Lean 4 core (no Mathlib). The matrix is a function of two vertices, `enter` is
the round that enters the diagonal and the edges, and `through k` the round that lets every way pass
vertex k. `Walk g p i j` is a chain of edges from i to j whose vertices strictly between the ends all
satisfy p; the empty chain leads from a vertex to itself.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `rounds_iff`: after the rounds of the vertices below k a cell (i, j) is filled exactly when some
  walk leads from i to j with every inner vertex below k. This is the invariant of the method.
- `closure_iff`: on a graph of n vertices the matrix after n rounds holds exactly the pairs joined
  by a walk.
- `closure_trans`: so the result is transitive, whatever the graph.

Not proved:
- The counts of the rounds, and any bound on the time.
- That `algorithm.rhai` computes this model: no proof connects the script to it. The script fills its
  matrix in place where the model builds a new one; the tests hold its lists to a search from every
  vertex.
-/

namespace Algoglyph.TransitiveClosure

/-- The matrix: whether i is known to reach j. -/
abbrev Matrix := Nat → Nat → Bool

/-- The round that enters the diagonal and the edges. -/
def enter (g : List (Nat × Nat)) : Matrix := fun i j => i == j || g.contains (i, j)

/-- The round that lets every way pass vertex k. -/
def through (k : Nat) (d : Matrix) : Matrix := fun i j => d i j || (d i k && d k j)

/-- The edges entered and the rounds of the vertices 0 to k − 1. -/
def rounds (g : List (Nat × Nat)) : Nat → Matrix
  | 0 => enter g
  | k + 1 => through k (rounds g k)

/-- A chain of edges from i to j whose inner vertices satisfy `p`. -/
inductive Walk (g : List (Nat × Nat)) (p : Nat → Prop) : Nat → Nat → Prop
  | nil (i : Nat) : Walk g p i i
  | edge {i j : Nat} (h : (i, j) ∈ g) : Walk g p i j
  | cons {i m j : Nat} (h : (i, m) ∈ g) (hp : p m) (w : Walk g p m j) : Walk g p i j

/-- Any walk at all. -/
abbrev Way (g : List (Nat × Nat)) := Walk g (fun _ => True)

theorem weaken {g : List (Nat × Nat)} {p q : Nat → Prop} (h : ∀ v, p v → q v) {i j : Nat}
    (w : Walk g p i j) : Walk g q i j := by
  induction w with
  | nil i => exact .nil i
  | edge e => exact .edge e
  | cons e hp _ ih => exact .cons e (h _ hp) ih

/-- Two walks that meet in an allowed vertex are one. -/
theorem append {g : List (Nat × Nat)} {p : Nat → Prop} {i k j : Nat} (hk : p k)
    (w : Walk g p i k) (z : Walk g p k j) : Walk g p i j := by
  induction w with
  | nil _ => exact z
  | edge e => exact .cons e hk z
  | cons e hp _ ih => exact .cons e hp (ih hk z)

/-- A walk with inner vertices up to k avoids k inside, or passes it: then it leads to k and on from
k with inner vertices below k. -/
theorem split_at {g : List (Nat × Nat)} {k i j : Nat} (w : Walk g (· < k + 1) i j) :
    Walk g (· < k) i j ∨ (Walk g (· < k) i k ∧ Walk g (· < k) k j) := by
  induction w with
  | nil i => exact .inl (.nil i)
  | edge e => exact .inl (.edge e)
  | @cons i m j e hp _ ih =>
    by_cases hk : m = k
    · subst hk
      rcases ih with ih | ⟨_, ih⟩
      · exact .inr ⟨.edge e, ih⟩
      · exact .inr ⟨.edge e, ih⟩
    · have low : m < k := by have := hp; omega
      rcases ih with ih | ⟨a, b⟩
      · exact .inl (.cons e low ih)
      · exact .inr ⟨.cons e low a, b⟩

/-- The invariant: a cell is filled after k rounds exactly when a walk with inner vertices below k
joins its pair. -/
theorem rounds_iff (g : List (Nat × Nat)) (k : Nat) :
    ∀ i j, rounds g k i j = true ↔ Walk g (· < k) i j := by
  induction k with
  | zero =>
    intro i j
    simp only [rounds, enter, Bool.or_eq_true, beq_iff_eq, List.contains_iff_mem]
    constructor
    · rintro (rfl | h)
      · exact .nil i
      · exact .edge h
    · intro w
      cases w with
      | nil => exact .inl rfl
      | edge h => exact .inr h
      | cons _ hp _ => exact absurd hp (Nat.not_lt_zero _)
  | succ k ih =>
    intro i j
    simp only [rounds, through, Bool.or_eq_true, Bool.and_eq_true, ih]
    have up : ∀ v, v < k → v < k + 1 := fun _ h => Nat.lt_succ_of_lt h
    constructor
    · rintro (w | ⟨a, b⟩)
      · exact weaken up w
      · exact append (Nat.lt_succ_self k) (weaken up a) (weaken up b)
    · exact split_at

/-- On a graph of n vertices the matrix after n rounds holds exactly the pairs joined by a walk. -/
theorem closure_iff {g : List (Nat × Nat)} {n : Nat} (inside : ∀ e ∈ g, e.2 < n) (i j : Nat) :
    rounds g n i j = true ↔ Way g i j := by
  rw [rounds_iff]
  constructor
  · exact weaken fun _ _ => trivial
  · intro w
    induction w with
    | nil i => exact .nil i
    | edge e => exact .edge e
    | cons e _ _ ih => exact .cons e (inside _ e) ih

theorem closure_trans {g : List (Nat × Nat)} {n : Nat} (inside : ∀ e ∈ g, e.2 < n) {i j k : Nat}
    (h₁ : rounds g n i j = true) (h₂ : rounds g n j k = true) : rounds g n i k = true := by
  rw [closure_iff inside] at *
  exact append trivial h₁ h₂

/-- The matrix worked out cell by cell, so that no cell is computed twice. -/
def table (n : Nat) (d : Matrix) : List (List Bool) :=
  (List.range n).map fun i => (List.range n).map (d i)

/-- The rounds over tables: the answer of a graph of n vertices on plain lists, `[from, to]` for an
edge and, for each vertex, the vertices it reaches. -/
def onLists (n : Nat) (rows : List (List Nat)) : List (List Nat) :=
  let g := rows.filterMap fun
    | [u, v] => some (u, v)
    | _ => none
  let last := (List.range n).foldl
    (fun t k => table n (through k fun i j => (t.getD i []).getD j false)) (table n (enter g))
  last.map fun row => (List.range n).filter fun j => row.getD j false

end Algoglyph.TransitiveClosure
