/-!
# Ownership cycles

A directed graph of holdings as its list of edges, in Lean 4 core (no Mathlib), and the two halves
of the verdict `fn check` reconciles. Kahn's peeling, which the check runs apart from `run`,
gives each vertex a rank that rises along every edge when the graph is acyclic; a reported cycle
is a list of vertices each holding the next, the last the first. The theorem here is that the two
cannot both hold: along a chain of holdings the rank only rises (`rank_lt_of_chain`), so a cycle
admits no such rank (`no_rank_of_cycle`), and the verdict "acyclic" and a reported cycle exclude
each other.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `rank_lt_of_chain`: under a rank that rises along every edge, every vertex later on a chain
  ranks above its first.
- `no_rank_of_cycle`: a chain that returns to its first vertex admits no such rank.
- `reference_cycles`: the two cycles the package reports on its reference request are chains of
  that request's holdings back to their first vertex, checked by `decide`.

Not proved:
- That `algorithm.rhai` finds every cycle it reports, or finds one whenever one exists: the
  script colours vertices in a depth-first search, and no theorem here connects the colours to
  the verdict. `test/rhai-graphs-batch-01.test.ts` holds the script to the graph engine's kernel,
  and its own `fn check` runs Kahn's algorithm, which no theorem here states correct.
- That `peel`, which decides the verdict of each reference case in `cases.lean`, empties exactly the
  acyclic graphs.
- The shares a holding may carry, and the counts the result reports (`count`, `scans`).
-/

namespace OwnershipCycles

/-- A directed graph: its edges, each a holding of the first vertex in the second. -/
abbrev Edges := List (Nat × Nat)

/-- Each vertex of the list holds the next. -/
def Chain (es : Edges) : List Nat → Prop
  | a :: b :: t => (a, b) ∈ es ∧ Chain es (b :: t)
  | _ => True

instance instDecidableChain (es : Edges) : (l : List Nat) → Decidable (Chain es l)
  | [] => isTrue trivial
  | [_] => isTrue trivial
  | a :: b :: t =>
    have := instDecidableChain es (b :: t)
    inferInstanceAs (Decidable ((a, b) ∈ es ∧ Chain es (b :: t)))

/-- A rank that rises along every holding, which Kahn's order gives an acyclic graph. -/
def Ascending (es : Edges) (rank : Nat → Nat) : Prop := ∀ e ∈ es, rank e.1 < rank e.2

theorem rank_lt_of_chain {es : Edges} {rank : Nat → Nat} (h : Ascending es rank) :
    ∀ (a : Nat) (l : List Nat), Chain es (a :: l) → ∀ x ∈ l, rank a < rank x := by
  intro a l
  induction l generalizing a with
  | nil => intro _ x hx; cases hx
  | cons b t ih =>
    intro hc x hx
    have hab : rank a < rank b := h _ hc.1
    rcases List.mem_cons.1 hx with rfl | hx
    · exact hab
    · exact Nat.lt_trans hab (ih b hc.2 x hx)

theorem no_rank_of_cycle {es : Edges} {v : Nat} {l : List Nat} (hc : Chain es (v :: (l ++ [v]))) :
    ¬ ∃ rank, Ascending es rank := by
  intro ⟨rank, h⟩
  exact Nat.lt_irrefl _ (rank_lt_of_chain h v (l ++ [v]) hc v (by simp))

/-- A holding as `cases.json` lists it, `[from, to]` or with a share after. -/
def edgeOf (e : List Nat) : Nat × Nat := (e.getD 0 0, e.getD 1 0)

/-- Kahn's peeling: `fuel` times over, keep only the companies that one still there holds. -/
def peel (es : Edges) : Nat → List Nat → List Nat
  | 0, vs => vs
  | k + 1, vs => peel es k (vs.filter fun v => es.any fun e => e.2 == v && vs.contains e.1)

/-- Whether the peeling leaves no company. -/
def acyclic (n : Nat) (es : Edges) : Bool := (peel es n (List.range n)).isEmpty

/-- The reference request of `algorithm.rhai`, `fn example()`. -/
def reference : Edges :=
  [(0, 1), (1, 2), (2, 3), (3, 1), (2, 4), (4, 5), (5, 6), (6, 4), (6, 7), (0, 7)]

theorem reference_cycles : Chain reference [1, 2, 3, 1] ∧ Chain reference [4, 5, 6, 4] := by
  decide

end OwnershipCycles
