/-!
# Dijkstra's algorithm: the shortest-path certificate, in Lean 4

The contract's independent oracle does not trust the run. It recomputes distances `d` from the
start by Bellman-Ford (`scripts/lib/mcp-certificates-core.mjs`, `certifyShortestPath`) and
accepts an answer only when `d` is a feasible potential: `d start = 0`, and on every edge whose
tail has a finite `d`, the head's `d` is finite and at most the tail's plus the edge's cost. This
file proves, for a model of that check, why the acceptance is sound: such potentials bound every
walk from below, so a path of cost `d target` is optimal, and an infinite `d target` proves that
no path exists. A potential is `Option Int` (`none` is infinity); a graph is a list of edges with
integer costs; a walk is a chain of the graph's edges, indexed by its total cost.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `walk_lower_bound`: from any vertex `u` with a finite potential, every walk to `v` of cost `c`
  reaches a finite potential at `v` of at most `d u + c`.
- `feasible_lower_bound`: with a feasible potential, every walk from the start to `t` of cost `c`
  has `d t ≤ c`.
- `unreachable_of_infinite`: with a feasible potential, `d t = none` rules out every walk from the
  start to `t`: an infinite potential is a proof of "no path".
- `optimal_of_tight`: with a feasible potential, a walk from the start to `t` whose cost equals
  `d t` costs no more than any other walk from the start to `t`.
- `walk_append` and `walk_edge`: walks compose, and one edge of the graph is a walk.

Not proved:
- Anything about `algorithm.rhai`: this is a model of the certificate the oracle checks, not of
  Dijkstra's loop and not of the script. Nothing proves that the script's heap, its lazy deletion,
  its counters (`expansions`, `pushed`, `stale_skipped`) or its `events` are right; the tests
  judge those against `predictDijkstra` and a replay of the trace instead.
- That the JavaScript checker computes this model: it works over IEEE doubles (the reference
  cases use integer and quarter costs, which sum exactly), names vertices by strings, and reads a
  path as a list of vertices whose every hop it prices at the cheapest parallel edge; the model
  uses integers and walks of edges.
- That Bellman-Ford finds a feasible potential whenever one exists (the checker's completeness):
  a correct answer the checker refuses would be a defect of the checker, which this file does not
  rule out. Non-negative costs are not assumed here: the soundness holds for every integer cost.
-/

namespace Algoglyph.Dijkstra

/-- A directed edge from `src` to `dst` of integer `cost`. -/
structure Edge (V : Type) where
  src : V
  dst : V
  cost : Int

variable {V : Type}

/-- `Walk g u v c`: a chain of edges of `g` from `u` to `v` whose costs sum to `c`. -/
inductive Walk (g : List (Edge V)) : V → V → Int → Prop
  | nil (v : V) : Walk g v v 0
  | cons {v : V} {c : Int} (e : Edge V) (he : e ∈ g) (w : Walk g e.dst v c) :
      Walk g e.src v (e.cost + c)

/--
A feasible potential from `s`: `d s = 0`, and every edge whose tail is finite has a finite head
at most the tail plus the cost. This is the condition `certifyShortestPath` checks on the
Bellman-Ford distances (`none` is `Infinity`).
-/
def Feasible (g : List (Edge V)) (s : V) (d : V → Option Int) : Prop :=
  d s = some 0 ∧
    ∀ e ∈ g, ∀ du, d e.src = some du → ∃ dv, d e.dst = some dv ∧ dv ≤ du + e.cost

theorem walk_edge {g : List (Edge V)} (e : Edge V) (he : e ∈ g) :
    Walk g e.src e.dst e.cost := by
  have := Walk.cons e he (Walk.nil e.dst)
  simpa using this

theorem walk_append {g : List (Edge V)} {u v w : V} {c₁ c₂ : Int}
    (h₁ : Walk g u v c₁) (h₂ : Walk g v w c₂) : Walk g u w (c₁ + c₂) := by
  induction h₁ with
  | nil _ => simpa using h₂
  | cons e he _ ih =>
    have := Walk.cons e he (ih h₂)
    rwa [Int.add_assoc]

theorem walk_lower_bound {g : List (Edge V)} {s : V} {d : V → Option Int}
    (hf : Feasible g s d) {u v : V} {c : Int} (w : Walk g u v c) :
    ∀ du, d u = some du → ∃ dv, d v = some dv ∧ dv ≤ du + c := by
  induction w with
  | nil v =>
    intro du h
    exact ⟨du, h, by omega⟩
  | cons e he _ ih =>
    intro du h
    obtain ⟨dm, hm, hle⟩ := hf.2 e he du h
    obtain ⟨dv, hv, hle'⟩ := ih dm hm
    exact ⟨dv, hv, by omega⟩

theorem feasible_lower_bound {g : List (Edge V)} {s t : V} {d : V → Option Int}
    (hf : Feasible g s d) {c : Int} (w : Walk g s t c) :
    ∃ dt, d t = some dt ∧ dt ≤ c := by
  obtain ⟨dt, ht, hle⟩ := walk_lower_bound hf w 0 hf.1
  exact ⟨dt, ht, by omega⟩

theorem unreachable_of_infinite {g : List (Edge V)} {s t : V} {d : V → Option Int}
    (hf : Feasible g s d) (ht : d t = none) : ∀ c, ¬ Walk g s t c := by
  intro c w
  obtain ⟨dt, h, _⟩ := feasible_lower_bound hf w
  rw [ht] at h
  cases h

theorem optimal_of_tight {g : List (Edge V)} {s t : V} {d : V → Option Int}
    (hf : Feasible g s d) {c : Int} (ht : d t = some c) (_ : Walk g s t c) :
    ∀ c', Walk g s t c' → c ≤ c' := by
  intro c' w'
  obtain ⟨dt, h, hle⟩ := feasible_lower_bound hf w'
  rw [ht] at h
  cases h
  exact hle

end Algoglyph.Dijkstra
