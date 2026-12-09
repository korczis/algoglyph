/-!
# Circle sort

A functional model of `algorithm.rhai` on arrays of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`circleSort_sorted`), and each key comes out exactly as often as it went in
(`circleSort_count`).

A sweep compare-exchanges the first key with the last, the second with the second last and so
on round the circle (an odd middle key against its right neighbour), then sweeps both halves the
same way; sweeps repeat until one exchanges nothing. Every step is an exchange, so the keys are
only rearranged: that is proved. That the sweeps end with the keys sorted, within the n + 1
sweeps the model allows, is left unproved (an explicit `sorry` in `circleSort_sorted`).

Proved (by `lake build`, with no `admit` and no axiom beyond Lean's own):
- `circleSort_perm`: the result is a permutation of the input.
- `circleSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.

Not proved:
- `circleSort_sorted`, that the result is ascending: that a sweep exchanging nothing finds the
  keys sorted, and that one comes within the n + 1 sweeps the model runs: an open goal listed in
  `config/lean-open-goals.yaml`.
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `sweeps`, `writes`): no theorem here
  states them.
-/

namespace CircleSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Compare-exchange positions `i` < `j`: exchange when the key at `j` is smaller; the second
component counts the exchange. -/
def cx (a : Array Nat) (i j : Nat) : Array Nat × Nat :=
  if h : i < a.size ∧ j < a.size then
    if a[j] < a[i] then (a.swap i j h.1 h.2, 1) else (a, 0)
  else (a, 0)

/-- The circle of [l, h] inside a range ending at `hi`: the outer pair, then the pair inside it;
an odd middle key against its right neighbour. -/
def ring (hi : Nat) (a : Array Nat) (l h : Nat) : Array Nat × Nat :=
  if l < h then
    ((ring hi (cx a l h).1 (l + 1) (h - 1)).1,
      (cx a l h).2 + (ring hi (cx a l h).1 (l + 1) (h - 1)).2)
  else if l = h ∧ h + 1 ≤ hi then cx a l (h + 1)
  else (a, 0)
termination_by h - l

/-- One sweep of [lo, hi]: its circle, then both halves; with the number of exchanges. -/
def circle (a : Array Nat) (lo hi : Nat) : Array Nat × Nat :=
  if lo < hi then
    let r := ring hi a lo hi
    let mid := lo + (hi - lo) / 2
    let s := circle r.1 lo mid
    let t := circle s.1 (mid + 1) hi
    (t.1, r.2 + s.2 + t.2)
  else (a, 0)
termination_by hi - lo

/-- Sweeps until one exchanges nothing, at most `fuel` of them. -/
def sweeps : Nat → Array Nat → Array Nat
  | 0, a => a
  | fuel + 1, a =>
    if (circle a 0 (a.size - 1)).2 = 0 then (circle a 0 (a.size - 1)).1
    else sweeps fuel (circle a 0 (a.size - 1)).1

/-- Circle sort of a list, with n + 1 sweeps allowed. -/
def circleSort (l : List Nat) : List Nat := (sweeps (l.length + 1) l.toArray).toList

theorem cx_perm (a : Array Nat) (i j : Nat) : (cx a i j).1.Perm a := by
  unfold cx
  split
  · split
    · exact Array.swap_perm _ _
    · exact Array.Perm.refl a
  · exact Array.Perm.refl a

theorem ring_perm (hi : Nat) (a : Array Nat) (l h : Nat) : (ring hi a l h).1.Perm a := by
  induction a, l, h using ring.induct hi with
  | case1 a l h hlt ih =>
    rw [ring]; simp only [hlt, ↓reduceIte]
    exact ih.trans (cx_perm a l h)
  | case2 a l h hlt hmid =>
    rw [ring]; simp only [hlt, ↓reduceIte]; simp only [hmid, and_self, ↓reduceIte]
    exact cx_perm _ _ _
  | case3 a l h hlt hmid =>
    rw [ring]; simp only [hlt, hmid, ↓reduceIte]
    exact Array.Perm.refl a

theorem circle_perm (a : Array Nat) (lo hi : Nat) : (circle a lo hi).1.Perm a := by
  induction a, lo, hi using circle.induct with
  | case1 a lo hi hlt r mid s t ih1 ih2 =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    exact ih2.trans (ih1.trans (ring_perm hi a lo hi))
  | case2 a lo hi hlt =>
    rw [circle]; simp only [hlt, ↓reduceIte]
    exact Array.Perm.refl a

theorem sweeps_perm (fuel : Nat) (a : Array Nat) : (sweeps fuel a).Perm a := by
  induction fuel generalizing a with
  | zero => exact Array.Perm.refl a
  | succ fuel ih =>
    simp only [sweeps]
    split
    · exact circle_perm _ _ _
    · exact (ih _).trans (circle_perm _ _ _)

/-- The result is a rearrangement of the input. -/
theorem circleSort_perm (l : List Nat) : (circleSort l).Perm l := by
  unfold circleSort
  simpa using (sweeps_perm (l.length + 1) l.toArray).toList

set_option warn.sorry false in
/-- What `fn check` asserts first: the result is ascending. Not proved here: it needs that a
sweep exchanging nothing finds the keys sorted, and that one comes within n + 1 sweeps. -/
theorem circleSort_sorted (l : List Nat) : Sorted (circleSort l) := by
  sorry

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem circleSort_count (l : List Nat) (x : Nat) : (circleSort l).count x = l.count x :=
  (circleSort_perm l).count_eq x

end CircleSort
