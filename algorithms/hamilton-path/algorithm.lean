/-!
# Hamilton path

An undirected graph as its list of edges, in Lean 4 core (no Mathlib), and a path as a list of
vertices with no repeat, each joined to the next. `fn check` accepts a path found by exactly
that test. The theorem here is the one the search's pruning rests on: a vertex with at most one
neighbour can never sit inside such a path, between two others (`leaf_not_interior`), because its
two neighbours on the path would be one vertex, which the path would then repeat. So such a
vertex must be an end of every Hamilton path, which is why only those vertices are tried as
starts, and why three of them mean there is no path.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `linked_tail`, `linked_right`: a suffix of a linked list of vertices is linked.
- `leaf_not_interior`: a vertex with at most one neighbour is not an interior vertex of any path
  without repeated vertices.

Not proved:
- That `algorithm.rhai` finds a path whenever one exists: the script backtracks, and no theorem
  here states the search exhaustive or its other pruning (the reachability cut) sound.
  `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's kernel, and its own
  `fn check` re-derives a verdict of none by a dynamic programme over vertex sets on graphs of up
  to 14 vertices, which no theorem here states correct.
- That `hasPath`, the exhaustive search that decides each reference case in `cases.lean`, answers yes
  exactly when a path in the sense of `Linked` exists.
- That three vertices of degree one rule a path out (it follows from this theorem and a count of
  a path's two ends, which is not written here), and the step count the result reports.
-/

namespace HamiltonPath

/-- An undirected graph: its edges, each a pair of vertices, either way. -/
abbrev Edges := List (Nat × Nat)

/-- `u` and `v` are the two ends of a listed edge, in either order. -/
def Adj (es : Edges) (u v : Nat) : Prop := (u, v) ∈ es ∨ (v, u) ∈ es

/-- Each vertex of the list is joined to the next. -/
def Linked (es : Edges) : List Nat → Prop
  | a :: b :: t => Adj es a b ∧ Linked es (b :: t)
  | _ => True

theorem linked_tail {es : Edges} {a : Nat} : ∀ {l : List Nat}, Linked es (a :: l) → Linked es l
  | [], _ => trivial
  | _ :: _, h => h.2

theorem linked_right {es : Edges} (t : List Nat) :
    ∀ l : List Nat, Linked es (l ++ t) → Linked es t
  | [], h => h
  | _ :: l, h => linked_right t l (linked_tail h)

/-- An edge as `cases.json` lists it, `[from, to]`. -/
def edgeOf (e : List Nat) : Nat × Nat := (e.getD 0 0, e.getD 1 0)

/-- `Adj`, computed. -/
def joined (es : Edges) (u v : Nat) : Bool := es.any fun e => e == (u, v) || e == (v, u)

/-- Whether the path, its end first, can be extended by `k` more vertices, trying every one. -/
def grows (n : Nat) (es : Edges) : Nat → List Nat → Bool
  | 0, _ => true
  | k + 1, p => (List.range n).any fun v =>
      !p.contains v && (joined es (p.headD 0) v && grows n es k (v :: p))

/-- Whether some start leads to a path through all n vertices, by trying everything. -/
def hasPath (n : Nat) (es : Edges) : Bool :=
  (List.range n).any fun s => grows n es (n - 1) [s]

theorem leaf_not_interior {es : Edges} {v : Nat}
    (hleaf : ∀ a b, Adj es v a → Adj es v b → a = b)
    (l₁ l₂ : List Nat) (a b : Nat)
    (hl : Linked es (l₁ ++ a :: v :: b :: l₂))
    (hn : (l₁ ++ a :: v :: b :: l₂).Nodup) : False := by
  have h := linked_right (a :: v :: b :: l₂) l₁ hl
  have hav : Adj es a v := h.1
  have hvb : Adj es v b := h.2.1
  have hab : a = b := hleaf a b hav.symm hvb
  have hs : (a :: v :: b :: l₂).Nodup := List.Nodup.sublist (List.sublist_append_right l₁ _) hn
  exact (List.nodup_cons.1 hs).1 (by rw [hab]; simp)

end HamiltonPath
