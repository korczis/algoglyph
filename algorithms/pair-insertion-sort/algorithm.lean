/-!
# Pair insertion sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`pairInsertionSort_sorted`), and each key comes out exactly as often as it went in
(`pairInsertionSort_count`).

The first key is the sorted prefix; after it the keys go in two at a time: the pair is ordered,
the larger key is inserted (in the array, shifting keys two places), then the smaller one from
there (shifting by one). An odd last key goes in alone. Each lands after the last key not greater
than it, where `insert` puts it.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `pairInsertionSort_sorted`: the result is ascending, `Sorted (pairInsertionSort l)`, for every list `l`.
- `pairInsertionSort_perm`: the result is a permutation of the input.
- `pairInsertionSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `pairInsertionSort_eq_of`: the result is the only ascending rearrangement of the input, so a
  reference case is settled by deciding that its expected list is ascending and a permutation of
  its input (`cases.lean` states every case of `cases.json` this way).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `pairs`, `writes`): no theorem here states them.
-/

namespace PairInsertionSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Slide `x` into the ascending list from the left, past every key not greater than it: equal
keys keep their order (the sort is stable). -/
def insert (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then x :: y :: ys else y :: insert x ys

theorem insert_perm (x : Nat) (l : List Nat) : (insert x l).Perm (x :: l) := by
  induction l with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    unfold insert
    split
    · exact List.Perm.refl _
    · exact (ih.cons y).trans (List.Perm.swap x y ys)

theorem insert_sorted (x : Nat) (l : List Nat) (h : Sorted l) : Sorted (insert x l) := by
  induction l with
  | nil => simp [insert, Sorted]
  | cons y ys ih =>
    simp only [Sorted, List.pairwise_cons] at h
    unfold insert
    split
    · rename_i hxy
      simp only [Sorted, List.pairwise_cons]
      refine ⟨?_, h.1, h.2⟩
      intro z hz
      simp only [List.mem_cons] at hz
      rcases hz with rfl | hz
      · omega
      · have := h.1 z hz; omega
    · rename_i hxy
      simp only [Sorted, List.pairwise_cons]
      refine ⟨?_, ih h.2⟩
      intro z hz
      have hz' := (insert_perm x ys).mem_iff.1 hz
      simp only [List.mem_cons] at hz'
      rcases hz' with rfl | hz'
      · omega
      · exact h.1 z hz'

/-- Insert the pairs `a`, `b` of the rest: the larger of each first, then the smaller. -/
def pairs (acc : List Nat) : List Nat → List Nat
  | a :: b :: rest => pairs (insert (min a b) (insert (max a b) acc)) rest
  | [a] => insert a acc
  | [] => acc

/-- The first key alone is sorted; the rest goes in by pairs. -/
def pairInsertionSort : List Nat → List Nat
  | [] => []
  | x :: xs => pairs [x] xs

theorem min_max_perm (a b : Nat) (acc : List Nat) :
    (min a b :: max a b :: acc).Perm (a :: b :: acc) := by
  by_cases h : a ≤ b
  · rw [Nat.min_eq_left h, Nat.max_eq_right h]
  · rw [Nat.min_eq_right (by omega), Nat.max_eq_left (by omega)]
    exact List.Perm.swap a b acc

theorem pairs_perm (acc l : List Nat) : (pairs acc l).Perm (acc ++ l) := by
  induction acc, l using pairs.induct with
  | case1 acc a b rest ih =>
    rw [pairs]
    refine ih.trans ?_
    have h1 : (insert (min a b) (insert (max a b) acc)).Perm (min a b :: max a b :: acc) :=
      (insert_perm _ _).trans ((insert_perm _ _).cons _)
    refine (h1.append (List.Perm.refl rest)).trans ?_
    refine ((min_max_perm a b acc).append (List.Perm.refl rest)).trans ?_
    have h2 : (a :: b :: acc ++ rest).Perm (acc ++ a :: b :: rest) := by
      have := (List.perm_middle (a := b) (l₁ := acc) (l₂ := rest)).symm.cons a
      exact this.trans List.perm_middle.symm
    exact h2
  | case2 acc a =>
    rw [pairs]
    exact (insert_perm a acc).trans (List.perm_append_comm (l₁ := [a]))
  | case3 acc => simp [pairs]

theorem pairs_sorted (acc l : List Nat) (h : Sorted acc) : Sorted (pairs acc l) := by
  induction acc, l using pairs.induct with
  | case1 acc a b rest ih =>
    rw [pairs]
    exact ih (insert_sorted _ _ (insert_sorted _ _ h))
  | case2 acc a => rw [pairs]; exact insert_sorted a acc h
  | case3 acc => simpa [pairs] using h

/-- What `fn check` asserts first: the result is ascending. -/
theorem pairInsertionSort_sorted (l : List Nat) : Sorted (pairInsertionSort l) := by
  cases l with
  | nil => exact List.Pairwise.nil
  | cons x xs => exact pairs_sorted [x] xs (by simp [Sorted])

/-- The result is a rearrangement of the input. -/
theorem pairInsertionSort_perm (l : List Nat) : (pairInsertionSort l).Perm l := by
  cases l with
  | nil => exact List.Perm.refl _
  | cons x xs => simpa [pairInsertionSort] using pairs_perm [x] xs

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem pairInsertionSort_count (l : List Nat) (x : Nat) :
    (pairInsertionSort l).count x = l.count x :=
  (pairInsertionSort_perm l).count_eq x

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model. -/
theorem pairInsertionSort_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    pairInsertionSort l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (pairInsertionSort_sorted l) hs ((pairInsertionSort_perm l).trans hp.symm)

end PairInsertionSort
