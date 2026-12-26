/-!
# Union by rank: the rank is the height, and it is at most lg n, in Lean 4

Union by rank in Lean 4 core (no Mathlib). `Built r h n` says that connections can build a tree whose root
has rank r, whose deepest site is h links down and which holds n sites, starting from single sites.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `rank_is_height`: while finds leave the links alone, a root's rank is exactly the height of its tree.
- `rank_doubles`: a root of rank r stands over at least 2^r sites.
- `rank_at_most_lg`: so over n sites no rank, and no depth, is above ⌊lg n⌋.
- `ties_reach_it`: ties alone build a tree of rank r over 2^r sites, so the bound cannot be lowered.

Not proved:
- What path compression does to the heights: the plate offers it, the package leaves it to the
  path-compression entry.
- That the parent array of the script draws such trees; its own check and the oracle walk every path.
- That `algorithm.rhai` computes this model: no proof connects the script to it. `cases.lean` compares the
  parents and ranks of the runnable model with those of each reference case.
-/

namespace Algoglyph.UnionByRank

/-- A tree by its root's rank, the links down to its deepest site, and its sites. -/
inductive Built : Nat → Nat → Nat → Prop
  | site : Built 0 0 1
  /-- The root of lower rank hangs under the other, whose rank stays. -/
  | under {r h n r' h' n' : Nat} (a : Built r h n) (b : Built r' h' n') (lt : r < r') :
      Built r' (max (h + 1) h') (n + n')
  /-- On a tie one root hangs under the other, whose rank grows by one. -/
  | tie {r h n h' n' : Nat} (a : Built r h n) (b : Built r h' n') : Built (r + 1) (max (h + 1) h') (n + n')

theorem rank_is_height {r h n : Nat} (t : Built r h n) : h = r := by
  induction t with
  | site => rfl
  | under _ _ _ iha ihb => omega
  | tie _ _ iha ihb => omega

theorem rank_doubles {r h n : Nat} (t : Built r h n) : 2 ^ r ≤ n := by
  induction t with
  | site => exact Nat.le_refl _
  | under _ _ _ _ ihb => omega
  | tie _ _ iha ihb => rw [Nat.pow_succ]; omega

/-- Over n sites no rank, and so no depth, is above ⌊lg n⌋. -/
theorem rank_at_most_lg {r h n : Nat} (t : Built r h n) : r ≤ Nat.log2 n ∧ h ≤ Nat.log2 n := by
  have two := rank_doubles t
  have pos : n ≠ 0 := by
    have : 0 < 2 ^ r := Nat.pow_pos (by decide)
    omega
  have le := (Nat.le_log2 pos).2 two
  exact ⟨le, by rw [rank_is_height t]; exact le⟩

/-- Ties alone build rank r over 2^r sites. -/
theorem ties_reach_it : ∀ r, Built r r (2 ^ r)
  | 0 => .site
  | r + 1 => by
    have t := Built.tie (ties_reach_it r) (ties_reach_it r)
    have h : max (r + 1) r = r + 1 := by omega
    have n : 2 ^ (r + 1) = 2 ^ r + 2 ^ r := by rw [Nat.pow_succ]; omega
    rw [n]; rw [h] at t; exact t

/-! ## A forest that runs -/

/-- The root above v, at most `fuel` links up. -/
def find (parent : List Nat) : Nat → Nat → Nat
  | 0, v => v
  | fuel + 1, v => if parent.getD v v = v then v else find parent fuel (parent.getD v v)

/-- One connection `[p, q]` on the parents and the ranks: the root of lower rank hangs under the other; on a
tie the second hangs under the first, whose rank grows. -/
def connect (a : List Nat × List Nat) (row : List Nat) : List Nat × List Nat :=
  let i := find a.1 a.1.length (row.getD 0 0)
  let j := find a.1 a.1.length (row.getD 1 0)
  if i = j then a
  else if a.2.getD i 0 < a.2.getD j 0 then (a.1.set i j, a.2)
  else if a.2.getD j 0 < a.2.getD i 0 then (a.1.set j i, a.2)
  else (a.1.set j i, a.2.set i (a.2.getD i 0 + 1))

/-- The parents and the ranks after every connection, from every site alone. -/
def onLists (sites : Nat) (rows : List (List Nat)) : List Nat × List Nat :=
  rows.foldl connect (List.range sites, List.replicate sites 0)

end Algoglyph.UnionByRank
