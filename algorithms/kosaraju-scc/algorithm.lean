/-!
# Strong components by two searches: why the second one collects them, in Lean 4

Kosaraju's method in Lean 4 core (no Mathlib). A graph is a list of directed edges, and `f` gives every
vertex its place in the order in which the first search, over the reversed edges, finished them. All the
second search needs of that order is `Finishing`: a vertex finished before another that can reach it along
the edges can be reached back, for the first search left it only when nothing against its edges was left.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `reached_is_mutual`: whatever the last finished vertex of those not yet placed reaches among them also
  reaches it.
- `mutual_is_reached`: and what it is mutual with, it reaches without stepping on a placed vertex, as
  long as whole components were placed.
- `tree_iff_mutual`: so the tree of the second search is exactly one strong component.
- `placed_stay_whole`: and with it placed too, whole components are placed again, so the argument repeats.
- `spread_sound`: what the runnable search of this model collects, it reaches in that way.

Not proved:
- That a depth-first search finishes its vertices in such an order, the lemma the method rests on.
- That `spread` collects everything it could; `cases.lean` compares its answer for each reference case.
- That `algorithm.rhai` computes this model: no proof connects the script to it.
-/

namespace Algoglyph.KosarajuScc

variable {V : Type}

/-- `Reach g u v`: a directed walk of any length from u to v. -/
inductive Reach (g : List (V × V)) : V → V → Prop
  | refl (u : V) : Reach g u u
  | step {u w v : V} (h : (u, w) ∈ g) (p : Reach g w v) : Reach g u v

/-- `Tree g placed u v`: a walk whose vertices after the first are not placed yet. -/
inductive Tree (g : List (V × V)) (placed : V → Prop) : V → V → Prop
  | refl (u : V) : Tree g placed u u
  | step {u w v : V} (h : (u, w) ∈ g) (free : ¬ placed w) (p : Tree g placed w v) : Tree g placed u v

/-- Each reaches the other: the two are in one strong component. -/
def Mutual (g : List (V × V)) (u v : V) : Prop := Reach g u v ∧ Reach g v u

theorem reach_trans {g : List (V × V)} {u w v : V} (p : Reach g u w) (q : Reach g w v) : Reach g u v := by
  induction p with
  | refl _ => exact q
  | step h _ ih => exact .step h (ih q)

theorem reach_of_tree {g : List (V × V)} {placed : V → Prop} {u v : V} (p : Tree g placed u v) : Reach g u v := by
  induction p with
  | refl u => exact .refl u
  | step h _ _ ih => exact .step h ih

theorem tree_end_free {g : List (V × V)} {placed : V → Prop} {u v : V} (p : Tree g placed u v) (hu : ¬ placed u) :
    ¬ placed v := by
  induction p with
  | refl _ => exact hu
  | step _ free _ ih => exact ih free

/-- What the first search leaves: if b reaches a and a was finished before b, then a reaches b. -/
def Finishing (g : List (V × V)) (f : V → Nat) : Prop := ∀ a b, Reach g b a → f a < f b → Reach g a b

/-- The placed vertices are whole components. -/
def Whole (g : List (V × V)) (placed : V → Prop) : Prop := ∀ u v, Mutual g u v → placed u → placed v

/-- `r` is the vertex finished last of those not placed. -/
def Last (f : V → Nat) (placed : V → Prop) (r : V) : Prop := ¬ placed r ∧ ∀ v, ¬ placed v → v = r ∨ f v < f r

theorem reached_is_mutual {g : List (V × V)} {f : V → Nat} {placed : V → Prop} {r v : V}
    (hf : Finishing g f) (hr : Last f placed r) (p : Tree g placed r v) : Mutual g r v := by
  have there := reach_of_tree p
  rcases hr.2 v (tree_end_free p hr.1) with rfl | h
  · exact ⟨.refl _, .refl _⟩
  · exact ⟨there, hf v r there h⟩

theorem mutual_is_reached {g : List (V × V)} {placed : V → Prop} {r v : V} (hw : Whole g placed)
    (hr : ¬ placed r) (m : Mutual g r v) : Tree g placed r v := by
  obtain ⟨p, q⟩ := m
  induction p with
  | refl u => exact .refl u
  | @step u w v h p ih =>
    have back : Reach g w u := reach_trans p q
    have free : ¬ placed w := fun hp => hr (hw w u ⟨back, .step h (.refl _)⟩ hp)
    exact .step h free (ih free (reach_trans q (.step h (.refl _))))

/-- The tree of the second search is one strong component. -/
theorem tree_iff_mutual {g : List (V × V)} {f : V → Nat} {placed : V → Prop} {r : V} (hf : Finishing g f)
    (hw : Whole g placed) (hr : Last f placed r) (v : V) : Tree g placed r v ↔ Mutual g r v :=
  ⟨reached_is_mutual hf hr, mutual_is_reached hw hr.1⟩

/-- With the tree placed as well, the placed vertices are whole components again. -/
theorem placed_stay_whole {g : List (V × V)} {f : V → Nat} {placed : V → Prop} {r : V} (hf : Finishing g f)
    (hw : Whole g placed) (hr : Last f placed r) : Whole g fun v => placed v ∨ Tree g placed r v := by
  rintro u v ⟨p, q⟩ (h | h)
  · exact .inl (hw u v ⟨p, q⟩ h)
  · have m := reached_is_mutual hf hr h
    exact .inr (mutual_is_reached hw hr.1 ⟨reach_trans m.1 p, reach_trans q m.2⟩)

/-! ## A second search that runs -/

/-- A tree grows by an edge to a vertex that is not placed. -/
theorem tree_snoc {g : List (V × V)} {placed : V → Prop} {u v w : V} (p : Tree g placed u v) (h : (v, w) ∈ g)
    (free : ¬ placed w) : Tree g placed u w := by
  induction p with
  | refl _ => exact .step h free (.refl w)
  | step h' free' _ ih => exact .step h' free' (ih h)

/-- `k` rounds, each adding the first of the vertices one more edge leads to, unless met or placed. -/
def spread (g : List (Nat × Nat)) (placed : List Nat) : Nat → List Nat → List Nat
  | 0, s => s
  | k + 1, s => match g.find? fun e => decide (e.1 ∈ s ∧ e.2 ∉ s ∧ e.2 ∉ placed) with
    | some e => spread g placed k (e.2 :: s)
    | none => s

theorem spread_sound {g : List (Nat × Nat)} {placed : List Nat} {r : Nat} (k : Nat) : ∀ s : List Nat,
    (∀ x ∈ s, Tree g (· ∈ placed) r x) → ∀ x ∈ spread g placed k s, Tree g (· ∈ placed) r x := by
  induction k with
  | zero => exact fun _ hs => hs
  | succ k ih =>
    intro s hs
    unfold spread
    split
    · rename_i e he
      have hd : e.1 ∈ s ∧ e.2 ∉ s ∧ e.2 ∉ placed := by simpa using List.find?_some he
      refine ih _ fun x hx => ?_
      cases hx with
      | head => exact tree_snoc (hs e.1 hd.1) (List.mem_of_find?_eq_some he) hd.2.2
      | tail _ hx => exact hs x hx
    · exact hs

/-- The second pass: from each vertex of the row that is not placed yet, what it reaches is placed. -/
def collect (g : List (Nat × Nat)) (n : Nat) : List Nat → List Nat → List (List Nat)
  | [], _ => []
  | r :: rest, placed =>
    if r ∈ placed then collect g n rest placed
    else
      let tree := spread g placed n [r]
      (List.range n).filter (· ∈ tree) :: collect g n rest (tree ++ placed)

/-- The components on plain lists, from the edges `[from, to]` and the order the first pass finished in. -/
def onLists (n : Nat) (rows : List (List Nat)) (finished : List Nat) : List (List Nat) :=
  let g := rows.filterMap fun
    | [u, v] => some (u, v)
    | _ => none
  collect g n finished.reverse []

end Algoglyph.KosarajuScc
