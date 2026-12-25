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

end SelectionSort
