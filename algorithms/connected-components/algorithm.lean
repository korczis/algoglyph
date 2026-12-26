/-!
# Connected components

An undirected graph as its list of edges over natural-number vertices, in Lean 4 core (no
Mathlib), and what `fn check` relies on when it accepts a labelling: a labelling that gives both
ends of every edge one label gives one label to everything a walk joins (`label_of_reach`), so a
label is a union of components, and two vertices with different labels are never joined
(`not_reach_of_label_ne`). With as many labels as union-find classes, which the check counts
apart from `run`, each label is then exactly one component.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `reach_symm`, `reach_trans`: being joined by a walk is symmetric and transitive (and reflexive
  by `Reach.refl`), an equivalence whose classes are the components.
- `label_of_reach`: under a labelling `Respects` the edges, a walk keeps its label.
- `not_reach_of_label_ne`: vertices with different labels are in different components.
- `reference_respects`: the labels the package returns on its reference request respect that
  request's edges, checked by `decide`.

- `labels_iff`: the model `labels`, which joins two labels at every edge, gives two vertices one
  label exactly when a walk joins them; `reach_mono`, `join_congr` and `join_ends` are its steps.

Computed, not proved in general: `components` numbers the pieces in the order they are first met and
`sizes` counts them; `cases.lean` evaluates both on every reference case.

Not proved:
- That `algorithm.rhai` computes these labels: the script searches from each unlabelled vertex
  with a stack, the model here states only what a correct labelling satisfies, and no proof
  connects the two. `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's
  kernel and to its own `fn check` instead.
- That the number of labels equals the number of components: the check counts union-find
  classes for that, and no theorem here states union-find correct.
- The counts the result reports (`sizes`, `largest`, `scans`).
-/

namespace ConnectedComponents

/-- An undirected graph: its edges, each a pair of vertices, either way. -/
abbrev Edges := List (Nat × Nat)

/-- `u` and `v` are the two ends of a listed edge, in either order. -/
def Adj (es : Edges) (u v : Nat) : Prop := (u, v) ∈ es ∨ (v, u) ∈ es

theorem adj_symm {es : Edges} {u v : Nat} (h : Adj es u v) : Adj es v u := h.symm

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
  | step a _ ih => exact reach_trans ih (Reach.step (adj_symm a) (Reach.refl _))

/-- What `fn check` asserts first: both ends of every edge carry one label. -/
def Respects (es : Edges) (comp : Nat → Nat) : Prop := ∀ e ∈ es, comp e.1 = comp e.2

instance (es : Edges) (comp : Nat → Nat) : Decidable (Respects es comp) :=
  inferInstanceAs (Decidable (∀ e ∈ es, comp e.1 = comp e.2))

theorem label_of_reach {es : Edges} {comp : Nat → Nat} (h : Respects es comp) {u v : Nat}
    (r : Reach es u v) : comp u = comp v := by
  induction r with
  | refl => rfl
  | step a _ ih =>
    rcases a with a | a
    · exact (h _ a).trans ih
    · exact (h _ a).symm.trans ih

theorem not_reach_of_label_ne {es : Edges} {comp : Nat → Nat} (h : Respects es comp)
    {u v : Nat} (hne : comp u ≠ comp v) : ¬ Reach es u v :=
  fun r => hne (label_of_reach h r)

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def reference : Edges :=
  [(0, 1), (1, 2), (2, 0), (2, 3), (3, 4), (4, 5), (5, 3), (5, 6), (7, 8)]

/-- The labels `run` returns on it, `comp`. -/
def referenceLabels (v : Nat) : Nat := [0, 0, 0, 0, 0, 0, 0, 1, 1, 2].getD v 0

theorem reference_respects : Respects reference referenceLabels := by decide

theorem reach_mono {es : Edges} {e : Nat × Nat} {u v : Nat} (h : Reach es u v) :
    Reach (e :: es) u v := by
  induction h with
  | refl u => exact Reach.refl u
  | step a _ ih => exact Reach.step (a.imp (List.mem_cons_of_mem _) (List.mem_cons_of_mem _)) ih

/-- Give everything that carries the label of the edge's second end the label of its first. -/
def join (f : Nat → Nat) (e : Nat × Nat) : Nat → Nat := fun w => if f w = f e.2 then f e.1 else f w

/-- A label for every vertex: each starts with its own number, and each edge joins two labels. -/
def labels : Edges → Nat → Nat
  | [] => id
  | e :: es => join (labels es) e

theorem join_congr {f : Nat → Nat} (e : Nat × Nat) {a b : Nat} (h : f a = f b) :
    join f e a = join f e b := by unfold join; rw [h]

theorem join_ends (f : Nat → Nat) (e : Nat × Nat) : join f e e.1 = join f e e.2 := by
  unfold join; split <;> simp_all

/-- The model is right: two vertices get one label exactly when a walk joins them. -/
theorem labels_iff (es : Edges) (a b : Nat) : labels es a = labels es b ↔ Reach es a b := by
  constructor
  · induction es generalizing a b with
    | nil => intro h; have : a = b := h; subst this; exact Reach.refl a
    | cons e es ih =>
      intro h
      have edge : Reach (e :: es) e.1 e.2 := Reach.step (Or.inl (by simp)) (Reach.refl _)
      have up : ∀ {x y}, labels es x = labels es y → Reach (e :: es) x y :=
        fun q => reach_mono (ih _ _ q)
      have h' : join (labels es) e a = join (labels es) e b := h
      unfold join at h'
      split at h' <;> split at h'
      · rename_i ha hb; exact up (ha.trans hb.symm)
      · rename_i ha _; exact reach_trans (up ha) (reach_trans (reach_symm edge) (up h'))
      · rename_i _ hb; exact reach_trans (up h') (reach_trans edge (reach_symm (up hb)))
      · exact up h'
  · intro h
    induction h with
    | refl _ => rfl
    | step hadj _ ih =>
      refine Eq.trans ?_ ih
      clear ih
      rename_i u v w _
      have key : ∀ (es : Edges) (x y : Nat), (x, y) ∈ es → labels es x = labels es y := by
        intro es
        induction es with
        | nil => intro x y m; cases m
        | cons e es ih =>
          intro x y m
          cases m with
          | head => exact join_ends (labels es) (x, y)
          | tail _ m => exact join_congr e (ih x y m)
      cases hadj with
      | inl m => exact key es u v m
      | inr m => exact (key es v u m).symm

/-- The vertices no smaller vertex shares a label with: one for each piece, in order. -/
def firsts (n : Nat) (es : Edges) : List Nat :=
  (List.range n).filter fun v => (List.range v).all fun u => labels es u != labels es v

/-- The number of each vertex's piece, the pieces counted in the order they are first met. -/
def components (n : Nat) (es : Edges) : List Nat :=
  (List.range n).map fun v => (firsts n es).findIdx fun f => labels es f == labels es v

/-- The vertices in each piece. -/
def sizes (n : Nat) (es : Edges) : List Nat :=
  (firsts n es).map fun f => ((List.range n).filter fun v => labels es f == labels es v).length

/-- An edge list as the request gives it. -/
def edges (xs : List (List Nat)) : Edges := xs.map fun e => (e.getD 0 0, e.getD 1 0)

end ConnectedComponents
