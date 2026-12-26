/-!
# Quick-find: equal ids say connected, and nothing else, in Lean 4

Quick-find in Lean 4 core (no Mathlib). The array is a function from sites to ids. A connection rewrites
every site that carries the first site's id to the second's.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `same_id_iff_joined`: after any list of connections, two sites carry one id exactly when a chain of the
  connections, each walked either way, leads from one to the other.
- `an_id_names_a_member`: every id is a site of the set it names, so a set never loses its name.
- `one_link_deep`: the site an id names carries that id itself, so a find is one look at the array.

Not proved:
- How many array accesses the script makes; its own check and the oracle count them.
- That `algorithm.rhai` computes this model: no proof connects the script to it. `cases.lean` compares the
  ids of the model with those of each reference case.
-/

namespace Algoglyph.QuickFind

/-- Joined by a chain of connections, each walked in either direction. -/
inductive Joined (cs : List (Nat × Nat)) : Nat → Nat → Prop
  | refl (v : Nat) : Joined cs v v
  | along {u v w : Nat} : Joined cs u v → (v, w) ∈ cs → Joined cs u w
  | back {u v w : Nat} : Joined cs u v → (w, v) ∈ cs → Joined cs u w

theorem trans {cs : List (Nat × Nat)} {u v w : Nat} (p : Joined cs u v) (q : Joined cs v w) : Joined cs u w := by
  induction q with
  | refl => exact p
  | along _ h ih => exact .along ih h
  | back _ h ih => exact .back ih h

theorem symm {cs : List (Nat × Nat)} {u v : Nat} (p : Joined cs u v) : Joined cs v u := by
  induction p with
  | refl => exact .refl _
  | along _ h ih => exact trans (.back (.refl _) h) ih
  | back _ h ih => exact trans (.along (.refl _) h) ih

/-- One connection: whoever carries the first site's id takes the second's. -/
def connect (id : Nat → Nat) (c : Nat × Nat) : Nat → Nat := fun v => if id v = id c.1 then id c.2 else id v

/-- The ids after every connection in turn, from every site alone. -/
def ids (cs : List (Nat × Nat)) : Nat → Nat := cs.foldl connect fun v => v

theorem ids_joined {all : List (Nat × Nat)} : ∀ (cs : List (Nat × Nat)) (id : Nat → Nat), (∀ c ∈ cs, c ∈ all) →
    (∀ v, Joined all v (id v)) → ∀ v, Joined all v (cs.foldl connect id v)
  | [], _, _, h => h
  | c :: cs, id, hs, h => ids_joined cs (connect id c) (fun x hx => hs x (.tail _ hx)) fun v => by
    unfold connect
    split
    · rename_i e
      have here : Joined all v (id c.1) := e ▸ h v
      exact trans here (trans (symm (h c.1)) (trans (.along (.refl _) (hs c (.head _))) (h c.2)))
    · exact h v

theorem stays_equal : ∀ (cs : List (Nat × Nat)) (id : Nat → Nat) {u v : Nat}, id u = id v →
    cs.foldl connect id u = cs.foldl connect id v
  | [], _, _, _, h => h
  | c :: cs, id, _, _, h => stays_equal cs (connect id c) (by simp [connect, h])

theorem connected_equal : ∀ (cs : List (Nat × Nat)) (id : Nat → Nat), ∀ c ∈ cs,
    cs.foldl connect id c.1 = cs.foldl connect id c.2
  | c :: cs, id, d, h => by
    cases h with
    | head => exact stays_equal cs (connect id c) (by simp [connect])
    | tail _ h => exact connected_equal cs (connect id c) d h

/-- Two sites carry one id exactly when the connections join them. -/
theorem same_id_iff_joined (cs : List (Nat × Nat)) (u v : Nat) : ids cs u = ids cs v ↔ Joined cs u v := by
  constructor
  · intro h
    have name := ids_joined cs (fun x => x) (fun _ h => h) fun x => .refl x
    have there : Joined cs u (ids cs v) := h ▸ name u
    exact trans there (symm (name v))
  · intro p
    induction p with
    | refl => rfl
    | along _ h ih => exact ih.trans (connected_equal cs _ _ h)
    | back _ h ih => exact ih.trans (connected_equal cs _ _ h).symm

/-- An id is a site of the set it names. -/
theorem an_id_names_a_member (cs : List (Nat × Nat)) (v : Nat) : Joined cs v (ids cs v) :=
  ids_joined cs (fun x => x) (fun _ h => h) (fun x => .refl x) v

/-- And that site carries the id itself. -/
theorem one_link_deep (cs : List (Nat × Nat)) (v : Nat) : ids cs (ids cs v) = ids cs v :=
  (same_id_iff_joined cs _ _).2 (symm (an_id_names_a_member cs v))

/-- The ids of the sites on plain lists, from the connections `[site, site]`. -/
def onLists (sites : Nat) (rows : List (List Nat)) : List Nat :=
  (List.range sites).map (ids (rows.map fun r => (r.getD 0 0, r.getD 1 0)))

end Algoglyph.QuickFind
