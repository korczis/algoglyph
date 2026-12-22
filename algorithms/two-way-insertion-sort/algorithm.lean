/-!
# Two-way insertion sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`twoWayInsertionSort_sorted`), and each key comes out exactly as often as it went in
(`twoWayInsertionSort_count`).

The sorted block grows in both directions inside an output area: each key goes after the last
key not greater than it, and the shorter side of that place shifts to open it. Which side shifts
changes the moves, not the block, so the list model inserts into the block as a list.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `twoWayInsertionSort_sorted`: the result is ascending, `Sorted (twoWayInsertionSort l)`, for every list `l`.
- `twoWayInsertionSort_perm`: the result is a permutation of the input.
- `twoWayInsertionSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `twoWayInsertionSort_eq_of`: the result is the only ascending rearrangement of the input, so a
  reference case is settled by deciding that its expected list is ascending and a permutation of
  its input (`cases.lean` states every case of `cases.json` this way).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`aux_writes`, `comparisons`, `left_shifts`, `right_shifts`,
  `writes`): no theorem here states them.
-/

namespace TwoWayInsertionSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Slide `x` into the ascending list from the left, past every key not greater than it: equal
keys keep their order (the sort is stable). -/
def insert (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then x :: y :: ys else y :: insert x ys

/-- Insert the keys one by one, left to right, into the sorted block; the block is the result. -/
def twoWayInsertionSort (l : List Nat) : List Nat := l.foldl (fun acc x => insert x acc) []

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

theorem foldl_perm (l acc : List Nat) :
    (l.foldl (fun acc x => insert x acc) acc).Perm (acc ++ l) := by
  induction l generalizing acc with
  | nil => simp
  | cons x xs ih =>
    simp only [List.foldl]
    refine (ih (insert x acc)).trans ?_
    refine ((insert_perm x acc).append (List.Perm.refl xs)).trans ?_
    exact List.perm_middle.symm

theorem foldl_sorted (l acc : List Nat) (h : Sorted acc) :
    Sorted (l.foldl (fun acc x => insert x acc) acc) := by
  induction l generalizing acc with
  | nil => exact h
  | cons x xs ih => exact ih _ (insert_sorted x acc h)

/-- What `fn check` asserts first: the result is ascending. -/
theorem twoWayInsertionSort_sorted (l : List Nat) : Sorted (twoWayInsertionSort l) :=
  foldl_sorted l [] List.Pairwise.nil

/-- The result is a rearrangement of the input. -/
theorem twoWayInsertionSort_perm (l : List Nat) : (twoWayInsertionSort l).Perm l := by
  simpa [twoWayInsertionSort] using foldl_perm l []

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem twoWayInsertionSort_count (l : List Nat) (x : Nat) :
    (twoWayInsertionSort l).count x = l.count x :=
  (twoWayInsertionSort_perm l).count_eq x

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model. -/
theorem twoWayInsertionSort_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    twoWayInsertionSort l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (twoWayInsertionSort_sorted l) hs ((twoWayInsertionSort_perm l).trans hp.symm)

end TwoWayInsertionSort
