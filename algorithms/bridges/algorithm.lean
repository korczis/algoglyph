import algorithms.«connected-components».algorithm

/-!
# Bridges

An undirected graph as its list of edges, in Lean 4 core (no Mathlib), and the definition
the contract's oracle applies edge by edge: an edge is a bridge exactly when its two ends are no longer
joined once it is deleted. The theorem here is why that definition is the right one: deleting an
edge whose ends stay joined keeps every pair of vertices joined (`reach_of_not_bridge`), so only
a bridge can disconnect anything, and a bridge does disconnect its own two ends
(`bridge_disconnects`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `reach_trans`, `reach_symm`: being joined by a walk is transitive and symmetric.
- `adj_cases`: an edge of the graph is the deleted edge (either way) or an edge of the rest.
- `reach_of_not_bridge`: if the ends `a`, `b` of the deleted edge are still joined in the rest,
  every walk of the whole graph has a walk of the rest with the same ends.
- `bridge_disconnects`: if they are not, the rest does not join `a` to `b` although the graph does.
- `mem_bridges_iff`: the model `bridges` lists exactly the edges whose deletion leaves their two ends
  unjoined; it rests on `ConnectedComponents.labels_iff`.

Not proved:
- That `algorithm.rhai` computes these flags: the script compares low points in one depth-first
  search, `low[v] > disc[u]`, and no theorem here connects low points to the definition.
  `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's kernel, and its own
  `fn check` marks the edges on the cycles that edges off a spanning forest close, which no theorem
  here connects to deletion; the contract's oracle deletes each edge and floods.
- The other numbers the result reports (`roots`, `scans`).
-/

namespace Bridges

/-- An undirected graph: its edges, each a pair of vertices, either way. -/
abbrev Edges := List (Nat × Nat)

/-- `u` and `v` are the two ends of a listed edge, in either order. -/
def Adj (es : Edges) (u v : Nat) : Prop := (u, v) ∈ es ∨ (v, u) ∈ es

/-- A walk along the edges from the first vertex to the second. -/
inductive Reach (es : Edges) : Nat → Nat → Prop
  | refl (u : Nat) : Reach es u u
  | step {u v w : Nat} : Adj es u v → Reach es v w → Reach es u w

theorem reach_trans {es : Edges} {u v w : Nat} (h₁ : Reach es u v) (h₂ : Reach es v w) :
    Reach es u w := by
  induction h₁ with
  | refl => exact h₂
  | step a _ ih => exact Reach.step a (ih h₂)

theorem reach_symm {es : Edges} {u v : Nat} (h : Reach es u v) : Reach es v u := by
  induction h with
  | refl => exact Reach.refl _
  | step a _ ih => exact reach_trans ih (Reach.step a.symm (Reach.refl _))

/-- One edge `(a, b)` of the graph `pre ++ (a, b) :: post`; the rest is `pre ++ post`. -/
theorem adj_cases {pre post : Edges} {a b u v : Nat}
    (h : Adj (pre ++ (a, b) :: post) u v) :
    Adj (pre ++ post) u v ∨ (u = a ∧ v = b) ∨ (u = b ∧ v = a) := by
  rcases h with h | h
  · rcases List.mem_append.1 h with h | h
    · exact Or.inl (Or.inl (List.mem_append.2 (Or.inl h)))
    · rcases List.mem_cons.1 h with h | h
      · cases h
        exact Or.inr (Or.inl ⟨rfl, rfl⟩)
      · exact Or.inl (Or.inl (List.mem_append.2 (Or.inr h)))
  · rcases List.mem_append.1 h with h | h
    · exact Or.inl (Or.inr (List.mem_append.2 (Or.inl h)))
    · rcases List.mem_cons.1 h with h | h
      · cases h
        exact Or.inr (Or.inr ⟨rfl, rfl⟩)
      · exact Or.inl (Or.inr (List.mem_append.2 (Or.inr h)))

theorem reach_of_not_bridge {pre post : Edges} {a b : Nat}
    (hab : Reach (pre ++ post) a b) {u v : Nat} (h : Reach (pre ++ (a, b) :: post) u v) :
    Reach (pre ++ post) u v := by
  induction h with
  | refl => exact Reach.refl _
  | step e _ ih =>
    rcases adj_cases e with e | ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩
    · exact Reach.step e ih
    · exact reach_trans hab ih
    · exact reach_trans (reach_symm hab) ih

theorem bridge_disconnects {pre post : Edges} {a b : Nat} (h : ¬ Reach (pre ++ post) a b) :
    Reach (pre ++ (a, b) :: post) a b ∧ ¬ Reach (pre ++ post) a b :=
  ⟨Reach.step (Or.inl (by simp)) (Reach.refl _), h⟩

/-- The model: an edge is a bridge when, with it deleted, its two ends carry different labels. -/
def isBridge (es : Edges) (i : Nat) : Bool :=
  match es[i]? with
  | some e => ConnectedComponents.labels (es.eraseIdx i) e.1 != ConnectedComponents.labels (es.eraseIdx i) e.2
  | none => false

/-- The indices of the bridges, in input order. -/
def bridges (es : Edges) : List Nat := (List.range es.length).filter (isBridge es)

/-- The model is right: it lists exactly the edges whose deletion leaves their ends unjoined. -/
theorem mem_bridges_iff (es : Edges) (i : Nat) :
    i ∈ bridges es ↔ ∃ e, es[i]? = some e ∧ ¬ ConnectedComponents.Reach (es.eraseIdx i) e.1 e.2 := by
  unfold bridges isBridge
  rw [List.mem_filter, List.mem_range]
  constructor
  · rintro ⟨h, hb⟩
    refine ⟨es[i], List.getElem?_eq_getElem h, fun r => ?_⟩
    rw [List.getElem?_eq_getElem h] at hb
    have := (ConnectedComponents.labels_iff _ _ _).mpr r
    simp [this] at hb
  · rintro ⟨e, he, hn⟩
    obtain ⟨h, _⟩ := List.getElem?_eq_some_iff.mp he
    refine ⟨h, ?_⟩
    rw [he]
    have : ConnectedComponents.labels (es.eraseIdx i) e.1 ≠ ConnectedComponents.labels (es.eraseIdx i) e.2 :=
      fun q => hn ((ConnectedComponents.labels_iff _ _ _).mp q)
    simpa using this

end Bridges
