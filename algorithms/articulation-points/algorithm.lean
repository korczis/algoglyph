import algorithms.«connected-components».algorithm

/-!
# Articulation points

An undirected graph as its list of edges, in Lean 4 core (no Mathlib), and the definition
the contract's oracle applies vertex by vertex: a vertex is a cut vertex exactly when deleting it leaves
more pieces. The theorem here is the case every search relies on when it marks only vertices with
two neighbours or more: a vertex `x` with at most one neighbour `y` (loops aside) never separates
anything. Any walk of the graph, with `x` replaced by `y` at its ends, has a walk that never enters
`x` (`walk_around_leaf`); so two vertices other than `x` that are joined stay joined once `x` is
deleted (`leaf_not_cut`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `avoid_trans`: walks that never enter `x` compose.
- `walk_around_leaf`: under one neighbour `y` of `x`, every walk from `u` to `w` has a walk that
  avoids `x` between `u` and `w`, each replaced by `y` where it is `x`.
- `leaf_not_cut`: hence a vertex with at most one neighbour is not a cut vertex.
- `mem_cuts_iff`: the model `cuts` lists exactly the vertices whose deletion separates two other
  vertices that were joined; it rests on `ConnectedComponents.labels_iff`.

Not proved:
- That `algorithm.rhai` computes the cut vertices: the script compares low points in one
  depth-first search, `low[v] >= disc[u]`, and no theorem here connects low points to the
  definition. `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's kernel,
  and its own `fn check` builds the blocks from the cycles that edges off a spanning forest close,
  which no theorem here connects to deletion; the contract's oracle deletes each vertex and floods.
- The biconnected blocks the result reports (`block`, `blocks`, `on_cycle`), and `scans`.
-/

namespace ArticulationPoints

/-- An undirected graph: its edges, each a pair of vertices, either way. -/
abbrev Edges := List (Nat × Nat)

/-- `u` and `v` are the two ends of a listed edge, in either order. -/
def Adj (es : Edges) (u v : Nat) : Prop := (u, v) ∈ es ∨ (v, u) ∈ es

/-- A walk along the edges from the first vertex to the second. -/
inductive Reach (es : Edges) : Nat → Nat → Prop
  | refl (u : Nat) : Reach es u u
  | step {u v w : Nat} : Adj es u v → Reach es v w → Reach es u w

/-- A walk that never enters `x`: every edge it takes joins two vertices other than `x`. -/
inductive Avoid (es : Edges) (x : Nat) : Nat → Nat → Prop
  | refl (u : Nat) : Avoid es x u u
  | step {u v w : Nat} : Adj es u v → u ≠ x → v ≠ x → Avoid es x v w → Avoid es x u w

theorem avoid_trans {es : Edges} {x u v w : Nat} (h₁ : Avoid es x u v) (h₂ : Avoid es x v w) :
    Avoid es x u w := by
  induction h₁ with
  | refl => exact h₂
  | step a hu hv _ ih => exact Avoid.step a hu hv (ih h₂)

/-- `u`, or `y` where `u` is `x`. -/
def swap (x y u : Nat) : Nat := if u = x then y else u

theorem walk_around_leaf {es : Edges} {x y : Nat} (hleaf : ∀ z, Adj es x z → z = x ∨ z = y)
    {u w : Nat} (r : Reach es u w) : Avoid es x (swap x y u) (swap x y w) := by
  induction r with
  | refl => exact Avoid.refl _
  | @step u v w a _ ih =>
    by_cases h : u = x ∨ v = x
    · have key : swap x y u = swap x y v := by
        rcases h with h | h
        · have a' : Adj es x v := by rw [← h]; exact a
          rcases hleaf v a' with h' | h' <;> simp [swap, h, h']
        · have a' : Adj es x u := by rw [← h]; exact a.symm
          rcases hleaf u a' with h' | h' <;> simp [swap, h, h']
      rw [key]
      exact ih
    · have hu : u ≠ x := fun e => h (Or.inl e)
      have hv : v ≠ x := fun e => h (Or.inr e)
      have e₁ : swap x y u = u := by simp [swap, hu]
      have e₂ : swap x y v = v := by simp [swap, hv]
      rw [e₁]
      rw [e₂] at ih
      exact Avoid.step a hu hv ih

theorem leaf_not_cut {es : Edges} {x y : Nat} (hleaf : ∀ z, Adj es x z → z = x ∨ z = y)
    {u w : Nat} (hu : u ≠ x) (hw : w ≠ x) (r : Reach es u w) : Avoid es x u w := by
  have h := walk_around_leaf hleaf r
  have e₁ : swap x y u = u := by simp [swap, hu]
  have e₂ : swap x y w = w := by simp [swap, hw]
  rw [e₁, e₂] at h
  exact h

/-- The graph without the vertex `x`: the edges that do not touch it. -/
def without (x : Nat) (es : Edges) : Edges := es.filter fun e => e.1 != x && e.2 != x

/-- The model: `x` is a cut vertex when two other vertices share a label in the graph and not without it. -/
def isCut (n : Nat) (es : Edges) (x : Nat) : Bool :=
  (List.range n).any fun u => (List.range n).any fun w =>
    u != x && w != x && ConnectedComponents.labels es u == ConnectedComponents.labels es w
      && ConnectedComponents.labels (without x es) u != ConnectedComponents.labels (without x es) w

/-- The cut vertices, in order. -/
def cuts (n : Nat) (es : Edges) : List Nat := (List.range n).filter (isCut n es)

/-- The model is right: it lists exactly the vertices whose deletion separates two others that were joined. -/
theorem mem_cuts_iff (n : Nat) (es : Edges) (x : Nat) :
    x ∈ cuts n es ↔ x < n ∧ ∃ u, u < n ∧ ∃ w, w < n ∧ u ≠ x ∧ w ≠ x
      ∧ ConnectedComponents.Reach es u w ∧ ¬ ConnectedComponents.Reach (without x es) u w := by
  simp only [cuts, isCut, List.mem_filter, List.mem_range, List.any_eq_true, Bool.and_eq_true,
    bne_iff_ne, beq_iff_eq, ne_eq, ← ConnectedComponents.labels_iff, and_assoc]

end ArticulationPoints
