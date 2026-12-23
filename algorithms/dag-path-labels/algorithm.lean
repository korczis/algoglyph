/-!
# Paths of a DAG, counted by the labels they pass, in Lean 4

A graph is a list of labelled edges `(u, v, l)`: from `u` to `v` with the label `l`, a natural
number whose bits are the flags. Repeated edges are allowed and are different edges. A path from
the source `s` is a list of edges, each starting where the one before it ended; its labels are the
bitwise union (`|||`) of its edges' labels. The package counts, for every vertex `v` and every
union `f`, the paths from `s` to `v` whose labels are `f`, by carrying counts along each edge.

This file enumerates the paths of each length explicitly (`walks`, every path once per way the
edges of the list give it, so repeated edges count apart) and proves that the enumeration is the
paths, and that counting it by labels obeys the very identity the package's carrying applies.

Proved (by `lean`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `labels_snoc`: extending a path by an edge joins the edge's label to the path's labels.
- `label_stays`: a flag a path has passed stays in every extension of it.
- `walks_sound`: every enumerated walk of length `k` to `v` is a path from `s` to `v` of length `k`.
- `walks_complete`: every path from `s` to `v` is enumerated among the walks of its length.
- `last_edge`: a path of positive length to `v` is a path to the tail of an edge into `v`,
  extended by that edge; the paths to `v` are made of nothing else.
- `carry_over`: the same step over any list of edges, the induction `carry` rests on.
- `carry`: the walks of length `k + 1` to `v` with labels `f` are, counted, the sum over the edges
  `(u, v, l)` into `v` of the walks of length `k` to `u` whose labels joined with `l` give `f`.
  This is the step the package takes along each edge; on an acyclic graph every path is shorter
  than the number of vertices, so summing over the lengths counts every path once.

Not proved:
- Anything about `algorithm.rhai`: neither its depth-first order, nor its carrying in that order,
  nor the cap at 2^53 − 1. The tests judge the script by the oracle, which pulls the paths
  backwards in exact arithmetic.
- That a topological order exists exactly when no cycle is reached, and that on such a graph no
  path is as long as the number of vertices; the oracle checks acyclicity by peeling instead.
- That the JavaScript oracle or the Rust kernel computes `walks`.
- Any bound on the time.
-/

namespace Algoglyph.DagPathLabels

variable {V : Type} [DecidableEq V]

/-- A labelled edge `(from, to, label)`. -/
abbrev Edge (V : Type) := V × V × Nat

/-- The labels of a path: the union of its edges' labels, starting from none. -/
def labels (es : List (Edge V)) : Nat := es.foldl (fun a e => a ||| e.2.2) 0

/-- `Path g s v es`: the edges `es`, in order, lead along `g` from the source `s` to `v`. -/
inductive Path (g : List (Edge V)) (s : V) : V → List (Edge V) → Prop
  | nil : Path g s s []
  | snoc {u : V} {es : List (Edge V)} {e : Edge V} (p : Path g s u es) (he : e ∈ g)
      (hu : e.1 = u) : Path g s e.2.1 (es ++ [e])

/-- The walks of length `k` from `s` to `v`, each built from a walk to an edge's tail. -/
def walks (g : List (Edge V)) (s : V) : Nat → V → List (List (Edge V))
  | 0, v => if v = s then [[]] else []
  | k + 1, v => g.flatMap fun e => if e.2.1 = v then (walks g s k e.1).map (· ++ [e]) else []

omit [DecidableEq V] in
theorem labels_snoc (es : List (Edge V)) (e : Edge V) :
    labels (es ++ [e]) = labels es ||| e.2.2 := by
  simp [labels, List.foldl_append]

omit [DecidableEq V] in
theorem label_stays (es : List (Edge V)) (e : Edge V) (i : Nat)
    (h : (labels es).testBit i = true) : (labels (es ++ [e])).testBit i = true := by
  rw [labels_snoc, Nat.testBit_or, h]
  rfl

theorem walks_sound (g : List (Edge V)) (s : V) :
    ∀ (k : Nat) (v : V) (es : List (Edge V)), es ∈ walks g s k v → Path g s v es ∧ es.length = k
  | 0, v, es, h => by
    by_cases hv : v = s
    · subst hv
      simp [walks] at h
      subst h
      exact ⟨.nil, rfl⟩
    · simp [walks, hv] at h
  | k + 1, v, es, h => by
    simp only [walks, List.mem_flatMap] at h
    obtain ⟨e, he, hm⟩ := h
    by_cases hv : e.2.1 = v
    · simp only [hv, ↓reduceIte, List.mem_map] at hm
      obtain ⟨es', hes', rfl⟩ := hm
      obtain ⟨p, hl⟩ := walks_sound g s k e.1 es' hes'
      refine ⟨?_, by simp [hl]⟩
      rw [← hv]
      exact .snoc p he rfl
    · simp [hv] at hm

theorem walks_complete (g : List (Edge V)) (s : V) {v : V} {es : List (Edge V)}
    (p : Path g s v es) : es ∈ walks g s es.length v := by
  induction p with
  | nil => simp [walks]
  | @snoc u es e p he hu ih =>
    rw [List.length_append, List.length_singleton, walks, List.mem_flatMap]
    refine ⟨e, he, ?_⟩
    simp only [↓reduceIte, List.mem_map]
    exact ⟨es, hu ▸ ih, rfl⟩

omit [DecidableEq V] in
theorem last_edge (g : List (Edge V)) (s : V) {v : V} {es : List (Edge V)}
    (p : Path g s v es) (h : es ≠ []) :
    ∃ es' e, es = es' ++ [e] ∧ e ∈ g ∧ e.2.1 = v ∧ Path g s e.1 es' := by
  cases p with
  | nil => exact absurd rfl h
  | snoc p he hu => exact ⟨_, _, rfl, he, rfl, hu ▸ p⟩

/-- The carrying step over any list of edges `l`, the walks being those of the graph `g`. -/
theorem carry_over (g : List (Edge V)) (s : V) (k : Nat) (v : V) (f : Nat) :
    ∀ l : List (Edge V),
      (l.flatMap fun e => if e.2.1 = v then (walks g s k e.1).map (· ++ [e]) else []).countP
          (fun es => labels es == f) =
        (l.map fun e => if e.2.1 = v then
          (walks g s k e.1).countP (fun es => (labels es ||| e.2.2) == f) else 0).sum
  | [] => by simp
  | e :: l => by
    rw [List.flatMap_cons, List.countP_append, carry_over g s k v f l, List.map_cons,
      List.sum_cons]
    congr 1
    by_cases hv : e.2.1 = v
    · simp only [hv, ↓reduceIte, List.countP_map]
      congr 1
      funext es
      simp [labels_snoc]
    · simp [hv]

theorem carry (g : List (Edge V)) (s : V) (k : Nat) (v : V) (f : Nat) :
    (walks g s (k + 1) v).countP (fun es => labels es == f) =
      (g.map fun e => if e.2.1 = v then
        (walks g s k e.1).countP (fun es => (labels es ||| e.2.2) == f) else 0).sum := by
  simp only [walks]
  exact carry_over g s k v f g

end Algoglyph.DagPathLabels
