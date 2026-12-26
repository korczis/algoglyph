/-!
# Bipartite matching: a cover as the proof that no matching is larger, in Lean 4

Matchings and vertex covers in Lean 4 core (no Mathlib). A graph is a list of edges, a matching a list
of its edges no two of which share a vertex, and a cover a list of vertices that holds an end of every
edge. The two sides are kept apart by numbering the right one after the left.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `matching_le_cover`: a matching never has more edges than a cover has vertices, in any graph.
- `certified_largest`: so a matching with a cover of its own size is as large as any.
- `certified_smallest_cover`: and that cover is as small as any.

Not proved:
- König's theorem, that a bipartite graph always has such a pair, or that the searches find it.
- That `algorithm.rhai` computes this model: no proof connects the script to it. The script's `check`
  asks for the same certificate, and the tests hold its size to an independent count.
-/

namespace Algoglyph.BipartiteMatching

variable {V : Type} [DecidableEq V]

/-- Two edges without a common vertex. -/
def Apart (p q : V × V) : Prop := p.1 ≠ q.1 ∧ p.1 ≠ q.2 ∧ p.2 ≠ q.1 ∧ p.2 ≠ q.2

instance (p q : V × V) : Decidable (Apart p q) := by unfold Apart; infer_instance

/-- Edges of the graph, no two of which share a vertex. -/
def Matching (g m : List (V × V)) : Prop := (∀ p ∈ m, p ∈ g) ∧ m.Pairwise Apart

/-- Every edge has an end in the list. -/
def Cover (g : List (V × V)) (c : List V) : Prop := ∀ e ∈ g, e.1 ∈ c ∨ e.2 ∈ c

instance (g m : List (V × V)) : Decidable (Matching g m) := by unfold Matching; infer_instance
instance (g : List (V × V)) (c : List V) : Decidable (Cover g c) := by unfold Cover; infer_instance

/-- Edges apart from each other need as many vertices to touch them all. -/
theorem apart_le_touching (m : List (V × V)) : ∀ c : List V, m.Pairwise Apart → Cover m c → m.length ≤ c.length := by
  induction m with
  | nil => intro c _ _; exact Nat.zero_le _
  | cons p m ih =>
    intro c hm hc
    obtain ⟨later, hm⟩ := List.pairwise_cons.1 hm
    have key : ∀ x ∈ c, (∀ q ∈ m, q.1 ≠ x ∧ q.2 ≠ x) → (p :: m).length ≤ c.length := by
      intro x hx free
      have rest : Cover m (c.erase x) := by
        intro q hq
        obtain ⟨h₁, h₂⟩ := free q hq
        rcases hc q (List.mem_cons_of_mem p hq) with h | h
        · exact .inl ((List.mem_erase_of_ne h₁).2 h)
        · exact .inr ((List.mem_erase_of_ne h₂).2 h)
      have := ih (c.erase x) hm rest
      rw [List.length_erase_of_mem hx] at this
      have := List.length_pos_of_mem hx
      rw [List.length_cons]
      omega
    rcases hc p (by simp) with h | h
    · exact key p.1 h fun q hq => ⟨(later q hq).1.symm, (later q hq).2.1.symm⟩
    · exact key p.2 h fun q hq => ⟨(later q hq).2.2.1.symm, (later q hq).2.2.2.symm⟩

theorem matching_le_cover {g m : List (V × V)} {c : List V} (hm : Matching g m) (hc : Cover g c) :
    m.length ≤ c.length :=
  apart_le_touching m c hm.2 fun e he => hc e (hm.1 e he)

/-- A matching and a cover of the same size. -/
def Certified (g m : List (V × V)) (c : List V) : Prop := Matching g m ∧ Cover g c ∧ m.length = c.length

instance (g m : List (V × V)) (c : List V) : Decidable (Certified g m c) := by unfold Certified; infer_instance

theorem certified_largest {g m k : List (V × V)} {c : List V} (h : Certified g m c) (hk : Matching g k) :
    k.length ≤ m.length := by
  rw [h.2.2]
  exact matching_le_cover hk h.2.1

theorem certified_smallest_cover {g m : List (V × V)} {c b : List V} (h : Certified g m c) (hb : Cover g b) :
    c.length ≤ b.length := by
  rw [← h.2.2]
  exact matching_le_cover h.1 hb

/-- The certificate on plain lists: the edges and pairs `[left, right]`, and the cover side by side. -/
def onLists (left : Nat) (edges pairs : List (List Nat)) (coverLeft coverRight : List Nat) : Bool :=
  let read := List.filterMap fun
    | [u, r] => some (u, left + r)
    | _ => none
  decide (Certified (read edges) (read pairs) (coverLeft ++ coverRight.map (left + ·)))

end Algoglyph.BipartiteMatching
