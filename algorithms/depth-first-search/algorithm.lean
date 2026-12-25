/-!
# Depth-first search

A directed graph as its list of edges, in Lean 4 core (no Mathlib), and the edge rule `fn check`
applies to the finish times of a search: every edge either points to a vertex that finished
earlier, or it is a back edge, into an ancestor still on the stack. The theorem here is why the
count of back edges matters: when there is none, every edge descends in finish time, and then no
walk returns to where it started, so the graph has no cycle (`acyclic_of_no_back`). The ancestor
relation the check reads from the times, interval nesting, is a partial order (`above_refl`,
`above_trans`, `above_antisymm`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `post_lt_of_path`: when every edge descends in finish time, so does every walk.
- `acyclic_of_no_back`: then no walk of one edge or more returns to its start.
- `above_refl`, `above_trans`, `above_antisymm`: nesting of the intervals [pre, post] is a
  partial order on vertices whose entry times differ.

Computed, not proved in general: `answer` runs the documented search with its stack, and `cases.lean`
evaluates its times and back edges on every reference case.

Not proved:
- That `algorithm.rhai` produces these times: the script and the model `answer` walk the same way and
  no proof connects the two, nor `answer` to `Descending`.
  `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's kernel and to its own
  `fn check` instead.
- The converse, that a back edge always closes a cycle (it needs the tree path from the ancestor
  down to the edge's tail, which the model does not carry), and the undirected rule.
- The other numbers the result reports (`trees`, `scans`).
-/

namespace DepthFirstSearch

/-- A directed graph: its edges, each from the first vertex to the second. -/
abbrev Edges := List (Nat × Nat)

/-- A directed walk of one edge or more. -/
inductive Path (es : Edges) : Nat → Nat → Prop
  | edge {u v : Nat} : (u, v) ∈ es → Path es u v
  | cons {u v w : Nat} : (u, v) ∈ es → Path es v w → Path es u w

/-- No back edge: every edge points to a vertex that finished before its tail. -/
def Descending (es : Edges) (post : Nat → Nat) : Prop := ∀ e ∈ es, post e.2 < post e.1

theorem post_lt_of_path {es : Edges} {post : Nat → Nat} (h : Descending es post) {u w : Nat}
    (p : Path es u w) : post w < post u := by
  induction p with
  | edge e => exact h _ e
  | cons e _ ih => exact Nat.lt_trans ih (h _ e)

theorem acyclic_of_no_back {es : Edges} {post : Nat → Nat} (h : Descending es post) (u : Nat) :
    ¬ Path es u u :=
  fun p => Nat.lt_irrefl _ (post_lt_of_path h p)

/-- `a` is `b` or an ancestor of it: `b`'s interval of the search nests inside `a`'s. -/
def Above (pre post : Nat → Nat) (a b : Nat) : Prop := pre a ≤ pre b ∧ post b ≤ post a

theorem above_refl (pre post : Nat → Nat) (a : Nat) : Above pre post a a :=
  ⟨Nat.le_refl _, Nat.le_refl _⟩

theorem above_trans {pre post : Nat → Nat} {a b c : Nat} (h₁ : Above pre post a b)
    (h₂ : Above pre post b c) : Above pre post a c :=
  ⟨Nat.le_trans h₁.1 h₂.1, Nat.le_trans h₂.2 h₁.2⟩

theorem above_antisymm {pre post : Nat → Nat} (inj : ∀ a b, pre a = pre b → a = b) {a b : Nat}
    (h₁ : Above pre post a b) (h₂ : Above pre post b a) : a = b :=
  inj a b (Nat.le_antisymm h₁.1 h₂.1)

/-- The model's memory: the vertices in the order entered, in the order finished, the open ones
with the edge each was entered by and its edges still to follow, and the back edges met. -/
structure State where
  entered : List Nat
  finished : List Nat
  stack : List (Nat × Nat × List (Nat × Nat))
  back : Nat

/-- The edges at `u` as (index, other end), in input order; both ways when not directed. -/
def out (directed : Bool) (es : Edges) (u : Nat) : List (Nat × Nat) :=
  es.zipIdx.filterMap fun (e, i) =>
    if e.1 = u then some (i, e.2) else if !directed && e.2 = u then some (i, e.1) else none

/-- One step: follow the next edge of the last open vertex, or finish it. -/
def step (directed : Bool) (es : Edges) (s : State) : State :=
  match s.stack with
  | [] => s
  | (u, _, []) :: rest => { s with finished := s.finished ++ [u], stack := rest }
  | (u, via, (i, v) :: more) :: rest =>
    let s' := { s with stack := (u, via, more) :: rest }
    if i = via then s'
    else if v ∈ s.finished then s'
    else if v ∈ s.entered then { s' with back := s.back + 1 }
    else { s' with entered := s.entered ++ [v], stack := (v, i, out directed es v) :: s'.stack }

/-- The search tree of one root: enter it unless it was entered, then step until nothing is open. -/
def tree (directed : Bool) (es : Edges) (n : Nat) (s : State) (root : Nat) : State :=
  if root ∈ s.entered then s
  else Nat.repeat (step directed es) (2 * es.length + n + 1)
    { s with entered := s.entered ++ [root], stack := [(root, es.length, out directed es root)] }

/-- The documented search: the start, then every vertex in order. -/
def run (n start : Nat) (directed : Bool) (es : Edges) : State :=
  (start :: List.range n).foldl (tree directed es n) ⟨[], [], [], 0⟩

/-- The entry times, the finish times and the number of back edges, as the package reports them. -/
def answer (n start : Nat) (directed : Bool) (es : Edges) : List Nat × List Nat × Nat :=
  let s := run n start directed es
  ((List.range n).map s.entered.idxOf, (List.range n).map s.finished.idxOf, s.back)

/-- An edge list as the request gives it. -/
def edges (xs : List (List Nat)) : Edges := xs.map fun e => (e.getD 0 0, e.getD 1 0)

end DepthFirstSearch
