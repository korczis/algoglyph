/-!
# Library sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`librarySort_sorted`), and each key comes out exactly as often as it went in (`librarySort_count`).

The keys are inserted, in input order, into a shelf with gaps, each after the last key not
greater than it, and the shelf is rebalanced after 1, 2, 4, ... keys. Gaps hold no key: the shelf
read left to right, gaps skipped, is the sorted list this model keeps, and an insertion into the
shelf is an insertion into that list. The gaps change the moves, not the order.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `librarySort_sorted`: the result is ascending, `Sorted (librarySort l)`, for every list `l`.
- `librarySort_perm`: the result is a permutation of the input.
- `librarySort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `librarySort_eq_of`: the result is the only ascending rearrangement of the input, so a
  reference case is settled by deciding that its expected list is ascending and a permutation of
  its input (`cases.lean` states every case of `cases.json` this way).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`aux_writes`, `comparisons`, `rebalances`, `writes`): no theorem
  here states them.
-/

namespace LibrarySort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Slide `x` into the ascending list from the left, past every key not greater than it: equal
keys keep their order (the sort is stable). -/
def insert (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then x :: y :: ys else y :: insert x ys

/-- Insert the keys one by one, left to right, into the shelf read as a list. -/
def librarySort (l : List Nat) : List Nat := l.foldl (fun acc x => insert x acc) []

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
theorem librarySort_sorted (l : List Nat) : Sorted (librarySort l) :=
  foldl_sorted l [] List.Pairwise.nil

/-- The result is a rearrangement of the input. -/
theorem librarySort_perm (l : List Nat) : (librarySort l).Perm l := by
  simpa [librarySort] using foldl_perm l []

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem librarySort_count (l : List Nat) (x : Nat) :
    (librarySort l).count x = l.count x :=
  (librarySort_perm l).count_eq x

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model. -/
theorem librarySort_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    librarySort l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (librarySort_sorted l) hs ((librarySort_perm l).trans hp.symm)

end LibrarySort
