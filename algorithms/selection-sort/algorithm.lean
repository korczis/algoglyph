/-!
# Selection sort

A functional model of `algorithm.rhai` on lists of integers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`selectionSort_sorted`), and each key comes out exactly as often as it went in
(`selectionSort_count`).

Each position takes the smallest key of the rest. The array kernel exchanges that key with the
one at the position; the list model takes it out of the rest (`erase`), which leaves the rest in
another order but holding the same keys, and the next position again takes their minimum.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `selectionSort_sorted`: the result is ascending, `Sorted (selectionSort l)`, for every list `l`.
- `selectionSort_perm`: the result is a permutation of the input.
- `selectionSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `selectionSort_eq`: the result is the only ascending rearrangement of the input.
- `selectionSort_of_merged`: an ascending answer that a merge sort also reaches is the answer of
  selection sort; the reference cases, two of them with 256 keys, are proved by it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of integers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `writes`): no theorem here states
  them.
-/

namespace SelectionSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Int) : Prop := l.Pairwise (· ≤ ·)

/-- The smallest of `x` and the keys of `l`, by one scan. -/
def minOf (x : Int) : List Int → Int
  | [] => x
  | y :: ys => minOf (if y < x then y else x) ys

theorem minOf_mem (x : Int) (l : List Int) : minOf x l ∈ x :: l := by
  induction l generalizing x with
  | nil => simp [minOf]
  | cons y ys ih =>
    simp only [minOf]
    split
    · rcases List.mem_cons.1 (ih y) with h | h <;> simp [h]
    · rcases List.mem_cons.1 (ih x) with h | h <;> simp [h]

theorem minOf_le (x : Int) (l : List Int) : ∀ z ∈ x :: l, minOf x l ≤ z := by
  induction l generalizing x with
  | nil => simp [minOf]
  | cons y ys ih =>
    intro z hz
    simp only [minOf]
    simp only [List.mem_cons] at hz
    split
    · rename_i h
      rcases hz with rfl | rfl | hz
      · have := ih y y (by simp); omega
      · exact ih z z (by simp)
      · exact ih y z (by simp [hz])
    · rename_i h
      rcases hz with rfl | rfl | hz
      · exact ih z z (by simp)
      · have := ih x x (by simp); omega
      · exact ih x z (by simp [hz])

/-- Take the smallest key out, put it first, and sort the rest the same way. -/
def selectionSort : List Int → List Int
  | [] => []
  | x :: xs => minOf x xs :: selectionSort ((x :: xs).erase (minOf x xs))
termination_by l => l.length
decreasing_by
  rw [List.length_erase_of_mem (minOf_mem x xs)]
  simp

/-- The result is a rearrangement of the input. -/
theorem selectionSort_perm (l : List Int) : (selectionSort l).Perm l := by
  induction l using selectionSort.induct with
  | case1 => simp [selectionSort]
  | case2 x xs ih =>
    rw [selectionSort]
    exact (ih.cons _).trans (List.perm_cons_erase (minOf_mem x xs)).symm

/-- What `fn check` asserts first: the result is ascending. -/
theorem selectionSort_sorted (l : List Int) : Sorted (selectionSort l) := by
  induction l using selectionSort.induct with
  | case1 => simp [selectionSort, Sorted]
  | case2 x xs ih =>
    rw [selectionSort]
    simp only [Sorted, List.pairwise_cons]
    refine ⟨?_, ih⟩
    intro z hz
    have hz' := (selectionSort_perm _).mem_iff.1 hz
    exact minOf_le x xs z (List.mem_of_mem_erase hz')

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem selectionSort_count (l : List Int) (x : Int) :
    (selectionSort l).count x = l.count x :=
  (selectionSort_perm l).count_eq x

/-- The result is the only ascending rearrangement of the input, so an answer needs only be checked. -/
theorem selectionSort_eq {l s : List Int} (hs : Sorted s) (hp : s.Perm l) : selectionSort l = s :=
  ((selectionSort_perm l).trans hp.symm).eq_of_pairwise
    (fun _ _ _ _ h h' => Int.le_antisymm h h') (selectionSort_sorted l) hs

instance (l : List Int) : Decidable (Sorted l) := by unfold Sorted; infer_instance

/-! ## An answer checked by merging -/

/-- The items of a list dealt out to two lists in turn. -/
def deal : List Int → List Int × List Int
  | [] => ([], [])
  | [a] => ([a], [])
  | a :: b :: l => (a :: (deal l).1, b :: (deal l).2)

/-- Two lists merged by comparing their heads, `n` times at most. -/
def merge : Nat → List Int → List Int → List Int
  | n + 1, a :: l, b :: r => if a ≤ b then a :: merge n l (b :: r) else b :: merge n (a :: l) r
  | _, l, r => l ++ r

/-- Merge sort to the depth `n`; whatever the depth, the items stay the same. -/
def merged : Nat → List Int → List Int
  | 0, l => l
  | n + 1, l => merge l.length (merged n (deal l).1) (merged n (deal l).2)

theorem deal_perm : ∀ l : List Int, ((deal l).1 ++ (deal l).2).Perm l
  | [] => .refl _
  | [_] => .refl _
  | a :: b :: l =>
    .cons a (List.perm_middle.trans (.cons b (deal_perm l)))

theorem merge_perm : ∀ (n : Nat) (l r : List Int), (merge n l r).Perm (l ++ r)
  | 0, l, r => by simp [merge]
  | n + 1, [], r => by simp [merge]
  | n + 1, a :: l, [] => by simp [merge]
  | n + 1, a :: l, b :: r => by
    unfold merge
    split
    · exact .cons a (merge_perm n l (b :: r))
    · exact (List.Perm.cons b (merge_perm n (a :: l) r)).trans List.perm_middle.symm

theorem merged_perm : ∀ (n : Nat) (l : List Int), (merged n l).Perm l
  | 0, _ => .refl _
  | n + 1, l => (merge_perm _ _ _).trans
      (((merged_perm n _).append (merged_perm n _)).trans (deal_perm l))

/-- Whether each item is at most the next one. -/
def ascends : List Int → Bool
  | a :: b :: l => decide (a ≤ b) && ascends (b :: l)
  | _ => true

theorem ascends_sorted : ∀ {l : List Int}, ascends l = true → Sorted l
  | [], _ => .nil
  | [a], _ => List.pairwise_singleton _ a
  | a :: b :: l, h => by
    simp only [ascends, Bool.and_eq_true, decide_eq_true_eq] at h
    have ih : Sorted (b :: l) := ascends_sorted h.2
    refine List.pairwise_cons.2 ⟨fun x hx => ?_, ih⟩
    rcases List.mem_cons.1 hx with rfl | hx
    · exact h.1
    · exact Int.le_trans h.1 ((List.pairwise_cons.1 ih).1 x hx)

/-- An ascending answer that merging also reaches is the answer of selection sort. -/
theorem selectionSort_of_merged {l s : List Int}
    (h : (ascends s && merged 9 l == s) = true) : selectionSort l = s := by
  rw [Bool.and_eq_true, beq_iff_eq] at h
  exact selectionSort_eq (ascends_sorted h.1) (h.2 ▸ merged_perm 9 l)

end SelectionSort
