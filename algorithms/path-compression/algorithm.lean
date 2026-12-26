/-!
# Path compression: every site keeps its root and none moves away from it, in Lean 4

The second pass of a find in Lean 4 core (no Mathlib). The array is a function from sites to parents, a root
is its own parent, and `Climb parent v r k` says that a find from v ends at the root r after k links.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `one_root`: a find has one answer and one length.
- `compress_keeps_roots`: pointing one site straight at its root leaves every site under the root it had,
  and no find becomes longer.
- `compressed_is_one_link`: the site itself is one link below its root afterwards.
- `whole_path`: so pointing any list of sites with one root at that root, as the second pass does with the
  sites on the find's path, keeps every root and lengthens nothing.

Not proved:
- The amortised bound of O(m α(n)) accesses, which is Tarjan's theorem of 1975.
- That `algorithm.rhai` computes this model: no proof connects the script to it. `cases.lean` compares the
  parents of the runnable model with those of each reference case.
-/

namespace Algoglyph.PathCompression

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

/-- The site y points straight at x. -/
def point (parent : Nat → Nat) (y x : Nat) : Nat → Nat := fun v => if v = y then x else parent v

/-- Pointing a site at its own root keeps every root, and no find becomes longer. -/
theorem compress_keeps_roots {parent : Nat → Nat} {y x l v r k : Nat} (hy : Climb parent y x l)
    (p : Climb parent v r k) : ∃ k', k' ≤ k ∧ Climb (point parent y x) v r k' := by
  have hx := ends_at_root hy
  have top : Climb (point parent y x) x x 0 := .root (by by_cases e : x = y <;> simp [point, e, hx])
  induction p with
  | @root r h =>
    by_cases e : r = y
    · subst e
      have same := (one_root hy (.root h)).1
      subst same
      exact ⟨0, Nat.le_refl _, top⟩
    · exact ⟨0, Nat.le_refl _, .root (by simpa [point, e] using h)⟩
  | @up v r k h p ih =>
    by_cases e : v = y
    · subst e
      have same := (one_root hy (.up h p)).1
      subst same
      have ne : x ≠ v := fun e => h (by rw [← e]; exact hx)
      exact ⟨1, by omega, .up (by simpa [point] using ne) (by simpa [point] using top)⟩
    · obtain ⟨k', le, q⟩ := ih
      exact ⟨k' + 1, by omega, .up (by simpa [point, e] using h) (by simpa [point, e] using q)⟩

/-- A site that is no root is one link below its root once it was pointed there. -/
theorem compressed_is_one_link {parent : Nat → Nat} {y x l : Nat} (hy : Climb parent y x l) (ne : x ≠ y) :
    Climb (point parent y x) y x 1 := by
  have hx := ends_at_root hy
  exact .up (by simpa [point] using ne) (by simpa [point] using Climb.root (by simpa [point, ne] using hx))

/-- The second pass over any sites with the root x: every root stays and no find becomes longer. -/
theorem whole_path {x : Nat} : ∀ (path : List Nat) (parent : Nat → Nat), (∀ y ∈ path, ∃ l, Climb parent y x l) →
    ∀ {v r k : Nat}, Climb parent v r k → ∃ k', k' ≤ k ∧ Climb (path.foldl (point · · x) parent) v r k'
  | [], _, _, _, _, k, p => ⟨k, Nat.le_refl k, p⟩
  | y :: path, parent, hs, v, r, k, p => by
    obtain ⟨l, hy⟩ := hs y (.head _)
    obtain ⟨k', le, q⟩ := compress_keeps_roots hy p
    obtain ⟨k'', le', q'⟩ := whole_path path (point parent y x) (fun z hz => by
      obtain ⟨m, hm⟩ := hs z (.tail _ hz)
      obtain ⟨m', _, hm'⟩ := compress_keeps_roots hy hm
      exact ⟨m', hm'⟩) q
    exact ⟨k'', by omega, q'⟩

/-! ## A forest that runs -/

/-- The sites on the way up from v, its root last, at most `fuel` links. -/
def path (parent : List Nat) : Nat → Nat → List Nat
  | 0, v => [v]
  | fuel + 1, v => if parent.getD v v = v then [v] else v :: path parent fuel (parent.getD v v)

/-- A find: its root, and the parents once every site on the way points at it. -/
def find (parent : List Nat) (v : Nat) : Nat × List Nat :=
  let way := path parent parent.length v
  let root := way.getLastD v
  (root, way.foldl (fun a y => a.set y root) parent)

/-- One connection `[p, q]` on the parents and the sizes: two finds, then the smaller tree hangs under the
other, and on a tie the second under the first. -/
def connect (a : List Nat × List Nat) (row : List Nat) : List Nat × List Nat :=
  let (i, first) := find a.1 (row.getD 0 0)
  let (j, parent) := find first (row.getD 1 0)
  let both := a.2.getD i 0 + a.2.getD j 0
  if i = j then (parent, a.2)
  else if a.2.getD i 0 < a.2.getD j 0 then (parent.set i j, a.2.set j both)
  else (parent.set j i, a.2.set i both)

/-- The parents after every connection, from every site alone. -/
def onLists (sites : Nat) (rows : List (List Nat)) : List Nat :=
  (rows.foldl connect (List.range sites, List.replicate sites 1)).1

end Algoglyph.PathCompression
