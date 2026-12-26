/-!
# Euler tour

An undirected graph as its list of edges over the vertices 0 to n − 1, in Lean 4 core (no
Mathlib), and the degree count `fn check` uses to decide what the tour must be: closed and through
every edge when every degree is even, open between the two odd vertices when there are exactly
two. The theorem here is the handshake lemma, that the degrees add up to twice the number of edges
(`handshake`), and its consequence that the number of vertices of odd degree is always even
(`odd_count_even`), so "every degree even" and "exactly two odd" are the cases that matter.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `total_add`, `total_indicator`: the sum over the vertices of a sum, and of one indicator.
- `handshake`: the degrees, a loop counting twice, add up to twice the number of edges.
- `odd_count_even`: the number of vertices of odd degree is even.

Not proved:
- That `algorithm.rhai` walks every edge once: the script runs Hierholzer's algorithm with a
  stack, and no theorem here states that the walk closes, or covers the start's piece.
  its tests hold the script to the graph engine's kernel, and its own
  `fn check` counts each edge's uses and tests each step instead.
- The other numbers the result reports (`scans`).
-/

namespace EulerTour

/-- An undirected graph: its edges, each a pair of vertices, either way. -/
abbrev Edges := List (Nat × Nat)

/-- How many edge ends sit at `v`; a loop at `v` counts twice. -/
def deg : Edges → Nat → Nat
  | [], _ => 0
  | e :: es, v => deg es v + (if e.1 = v then 1 else 0) + (if e.2 = v then 1 else 0)

/-- The edges as `cases.json` lists them, each `[from, to]`. -/
def pairs (es : List (List Nat)) : Edges := es.map fun e => (e.getD 0 0, e.getD 1 0)

/-- The sum of `f` over the vertices 0 to n − 1. -/
def total : Nat → (Nat → Nat) → Nat
  | 0, _ => 0
  | k + 1, f => total k f + f k

theorem total_zero (n : Nat) : total n (fun _ => 0) = 0 := by
  induction n with
  | zero => rfl
  | succ k ih => simp [total, ih]

theorem total_add (n : Nat) (f g : Nat → Nat) :
    total n (fun v => f v + g v) = total n f + total n g := by
  induction n with
  | zero => rfl
  | succ k ih => simp only [total, ih]; omega

theorem total_indicator (n x : Nat) :
    total n (fun v => if x = v then 1 else 0) = if x < n then 1 else 0 := by
  induction n with
  | zero => simp [total]
  | succ k ih =>
    simp only [total, ih]
    by_cases h₁ : x < k
    · have h₂ : x ≠ k := by omega
      have h₃ : x < k + 1 := by omega
      simp [h₁, h₂, h₃]
    · by_cases h₂ : x = k
      · simp [h₂]
      · have h₃ : ¬ x < k + 1 := by omega
        simp [h₁, h₂, h₃]

theorem handshake (n : Nat) :
    ∀ es : Edges, (∀ e ∈ es, e.1 < n ∧ e.2 < n) → total n (deg es) = 2 * es.length := by
  intro es
  induction es with
  | nil => intro _; exact total_zero n
  | cons e es ih =>
    intro h
    have hd : deg (e :: es) =
        fun v => (deg es v + (if e.1 = v then 1 else 0)) + (if e.2 = v then 1 else 0) := by
      funext v; rfl
    have he := h e (by simp)
    have hrest := ih (fun f hf => h f (by simp [hf]))
    rw [hd, total_add, total_add, total_indicator, total_indicator, hrest]
    simp [he.1, he.2]
    omega

theorem total_mod_two (n : Nat) (f : Nat → Nat) :
    total n f % 2 = total n (fun v => f v % 2) % 2 := by
  induction n with
  | zero => rfl
  | succ k ih => simp only [total]; omega

theorem odd_count_even (n : Nat) (es : Edges) (h : ∀ e ∈ es, e.1 < n ∧ e.2 < n) :
    total n (fun v => deg es v % 2) % 2 = 0 := by
  rw [← total_mod_two, handshake n es h]
  omega

end EulerTour
