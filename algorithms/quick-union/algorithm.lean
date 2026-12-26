/-!
# Quick-union: one link joins two trees, and nothing keeps them short, in Lean 4

Quick-union in Lean 4 core (no Mathlib). The array is a function from sites to parents, and a root is its
own parent. `Climb parent v r k` says that a find from v ends at the root r after k links.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `one_root`: a find has one answer and one length.
- `link_moves_the_tree`: once the root i hangs under another root j, every site that ended at i ends at j,
  one link further, and
- `link_leaves_the_rest`: every other site ends where it did, as far away as before.
- `link_joins_two`: so afterwards two sites share a root exactly when they did before or stood in the two
  trees that were joined.
- `chain_is_a_path`: when each site hangs under the next, a find from the first climbs every link there is,
  so no bound better than the number of sites holds.

Not proved:
- That connections build only forests in which every find ends; the script starts from single sites, and
  its check walks every path.
- That `algorithm.rhai` computes this model: no proof connects the script to it. `cases.lean` compares the
  parents of the runnable model with those of each reference case.
-/

namespace Algoglyph.QuickUnion

/-- From v, k links up, stands the root r. -/
inductive Climb (parent : Nat → Nat) : Nat → Nat → Nat → Prop
  | root {r : Nat} (h : parent r = r) : Climb parent r r 0
  | up {v r k : Nat} (h : parent v ≠ v) (p : Climb parent (parent v) r k) : Climb parent v r (k + 1)

theorem ends_at_root {parent : Nat → Nat} {v r k : Nat} (p : Climb parent v r k) : parent r = r := by
  induction p with
  | root h => exact h
  | up _ _ ih => exact ih

/-- A find has one answer and one length. -/
theorem one_root {parent : Nat → Nat} {v r k r' k' : Nat} (p : Climb parent v r k) (q : Climb parent v r' k') :
    r = r' ∧ k = k' := by
  induction p generalizing r' k' with
  | root h =>
    cases q with
    | root _ => exact ⟨rfl, rfl⟩
    | up h' _ => exact absurd h h'
  | up h _ ih =>
    cases q with
    | root h' => exact absurd h' h
    | up _ q => exact ⟨(ih q).1, congrArg (· + 1) (ih q).2⟩

/-- The root i hangs under j. -/
def link (parent : Nat → Nat) (i j : Nat) : Nat → Nat := fun v => if v = i then j else parent v

theorem link_moves_the_tree {parent : Nat → Nat} {i j v k : Nat} (hj : parent j = j) (ne : i ≠ j)
    (p : Climb parent v i k) : Climb (link parent i j) v j (k + 1) := by
  have top : Climb (link parent i j) j j 0 := .root (by simp [link, Ne.symm ne, hj])
  generalize hi : i = r at p
  induction p with
  | root _ => subst hi; exact .up (by simpa [link] using Ne.symm ne) (by simpa [link] using top)
  | @up v r k h p ih =>
    subst hi
    have hv : v ≠ i := fun e => h (by rw [e]; exact ends_at_root p)
    exact .up (by simpa [link, hv] using h) (by simpa [link, hv] using ih rfl)

theorem link_leaves_the_rest {parent : Nat → Nat} {i j v r k : Nat} (hi : parent i = i) (ne : r ≠ i)
    (p : Climb parent v r k) : Climb (link parent i j) v r k := by
  induction p with
  | root h => exact .root (by simpa [link, ne] using h)
  | @up v r k h p ih =>
    have hv : v ≠ i := fun e => h (by rw [e, hi])
    exact .up (by simpa [link, hv] using h) (by simpa [link, hv] using ih ne)

/-- After the link two sites share a root exactly when they did before or stood in the two joined trees. -/
theorem link_joins_two {parent : Nat → Nat} {i j u v r s a b k l : Nat} (hi : parent i = i) (hj : parent j = j)
    (ne : i ≠ j) (pu : Climb parent u r k) (pv : Climb parent v s l) {m n : Nat}
    (qu : Climb (link parent i j) u a m) (qv : Climb (link parent i j) v b n) :
    a = b ↔ r = s ∨ (r = i ∧ s = j) ∨ (r = j ∧ s = i) := by
  have go : ∀ {x t c e d : Nat}, Climb parent x t e → Climb (link parent i j) x c d → c = if t = i then j else t := by
    intro x t c e d p q
    by_cases h : t = i
    · subst h; simpa using (one_root q (link_moves_the_tree hj ne p)).1
    · simpa [h] using (one_root q (link_leaves_the_rest hi h p)).1
  rw [go pu qu, go pv qv]
  by_cases h : r = i <;> by_cases h' : s = i <;> simp [h, h']
  · constructor
    · intro e; exact .inr e.symm
    · rintro (e | e)
      · exact absurd e.symm h'
      · exact e.symm
/-- Every site but the last hangs under the next. -/
def chain (last : Nat) : Nat → Nat := fun v => if v < last then v + 1 else v

/-- A find from k below the end climbs k links: from the first site, all of them. -/
theorem chain_is_a_path (last : Nat) : ∀ k, k ≤ last → Climb (chain last) (last - k) last k
  | 0, _ => .root (by simp [chain])
  | k + 1, h => by
    have below : last - (k + 1) < last := by omega
    have next : chain last (last - (k + 1)) = last - k := by simp only [chain, below, ite_true]; omega
    exact .up (by omega) (by rw [next]; exact chain_is_a_path last k (by omega))

/-! ## A forest that runs -/

/-- The root above v, at most `fuel` links up. -/
def find (parent : List Nat) : Nat → Nat → Nat
  | 0, v => v
  | fuel + 1, v => if parent.getD v v = v then v else find parent fuel (parent.getD v v)

/-- One connection `[p, q]`: the root over p hangs under the root over q, unless they are one. -/
def connect (parent row : List Nat) : List Nat :=
  let i := find parent parent.length (row.getD 0 0)
  let j := find parent parent.length (row.getD 1 0)
  if i = j then parent else parent.set i j

/-- The parents after every connection, from every site alone. -/
def onLists (sites : Nat) (rows : List (List Nat)) : List Nat := rows.foldl connect (List.range sites)

end Algoglyph.QuickUnion
