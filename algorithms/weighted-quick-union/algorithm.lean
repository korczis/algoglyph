/-!
# Weighted quick-union: no site is deeper than lg n, in Lean 4

Weighted quick-union in Lean 4 core (no Mathlib). A tree is a root with its subtrees. A connection hangs the
tree with fewer sites under the root of the other, and `Built t` says that t came from single sites that way.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `hang_size`, `hang_height`: hanging adds the sites, and puts the smaller tree one link deeper.
- `height_doubles`: a built tree of height h holds at least 2^h sites.
- `height_at_most_lg`: so no site of a built tree of n sites is more than ⌊lg n⌋ links below its root.
- `pairs_are_worst`: and joining equal trees again and again reaches that height for every power of two.

Not proved:
- That the parent array of the script draws such trees, or how many array accesses it makes; its own check
  and the oracle count both.
- That `algorithm.rhai` computes this model: no proof connects the script to it. `cases.lean` compares the
  parents of the runnable model with those of each reference case.
-/

namespace Algoglyph.WeightedQuickUnion

/-- A forest is a list of trees: the first one's subtrees, then the rest. A tree is a root over a forest. -/
inductive Forest
  | none
  | more (below rest : Forest)

/-- The sites of a forest. -/
def Forest.sites : Forest → Nat
  | .none => 0
  | .more below rest => below.sites + 1 + rest.sites

/-- The levels of a forest: 0 when it is empty. -/
def Forest.levels : Forest → Nat
  | .none => 0
  | .more below rest => max (below.levels + 1) rest.levels

/-- The sites under a root over `t`, the root included. -/
def size (t : Forest) : Nat := t.sites + 1

/-- The links from the root over `t` down to its deepest site. -/
def height (t : Forest) : Nat := t.levels

/-- The root of `s` hangs under the root over `t`. -/
def hang (s t : Forest) : Forest := .more s t

theorem hang_size (s t : Forest) : size (hang s t) = size s + size t := by
  simp only [size, hang, Forest.sites]; omega

theorem hang_height (s t : Forest) : height (hang s t) = max (height s + 1) (height t) := rfl

/-- The trees that connections build: single sites, and a tree no larger hung under another. -/
inductive Built : Forest → Prop
  | site : Built .none
  | join {s t : Forest} (hs : Built s) (ht : Built t) (le : size s ≤ size t) : Built (hang s t)

/-- A site sinks one level only when its tree at least doubles. -/
theorem height_doubles {t : Forest} (h : Built t) : 2 ^ height t ≤ size t := by
  induction h with
  | site => simp [height, size, Forest.levels, Forest.sites]
  | @join s t _ _ le ihs iht =>
    rw [hang_size, hang_height]
    rcases Nat.le_total (height s + 1) (height t) with h | h
    · rw [Nat.max_eq_right h]; omega
    · rw [Nat.max_eq_left h, Nat.pow_succ]; omega

/-- No site of a built tree of n sites is deeper than ⌊lg n⌋. -/
theorem height_at_most_lg {t : Forest} (h : Built t) : height t ≤ Nat.log2 (size t) :=
  (Nat.le_log2 (by simp [size])).2 (height_doubles h)

/-- Equal trees joined k times over. -/
def pairs : Nat → Forest
  | 0 => .none
  | k + 1 => hang (pairs k) (pairs k)

theorem pairs_are_worst : ∀ k, Built (pairs k) ∧ size (pairs k) = 2 ^ k ∧ height (pairs k) = k
  | 0 => ⟨.site, rfl, rfl⟩
  | k + 1 => by
    obtain ⟨b, s, h⟩ := pairs_are_worst k
    refine ⟨.join b b (Nat.le_refl _), ?_, ?_⟩
    · simp only [pairs]; rw [hang_size, s, Nat.pow_succ]; omega
    · simp only [pairs]; rw [hang_height, h]; omega

/-! ## A forest that runs -/

/-- The root above v, at most `fuel` links up. -/
def find (parent : List Nat) : Nat → Nat → Nat
  | 0, v => v
  | fuel + 1, v => if parent.getD v v = v then v else find parent fuel (parent.getD v v)

/-- One connection `[p, q]` on the parents and the sizes: the smaller tree hangs under the other, and on a
tie the second under the first. -/
def connect (a : List Nat × List Nat) (row : List Nat) : List Nat × List Nat :=
  let i := find a.1 a.1.length (row.getD 0 0)
  let j := find a.1 a.1.length (row.getD 1 0)
  let both := a.2.getD i 0 + a.2.getD j 0
  if i = j then a
  else if a.2.getD i 0 < a.2.getD j 0 then (a.1.set i j, a.2.set j both)
  else (a.1.set j i, a.2.set i both)

/-- The parents after every connection, from every site alone. -/
def onLists (sites : Nat) (rows : List (List Nat)) : List Nat :=
  (rows.foldl connect (List.range sites, List.replicate sites 1)).1

end Algoglyph.WeightedQuickUnion
