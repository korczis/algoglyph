/-!
# Insertion sort, in Lean 4

`isort` takes each key in turn, left to right as `algorithm.rhai` does, and inserts it into the
sorted prefix built so far. `insert` places the key after every key not larger than it, which is
where the script's leftward slide stops (it stops at the first `a[j] <= key`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `isort_sorted`: the output is ascending, `(isort l).Pairwise (· ≤ ·)`, for every list `l`.
- `isort_perm`: the output is a permutation of the input, `(isort l).Perm l`: it holds every key
  exactly as often as the input does, the property the script's `fn check` tests by tallying.
- `isort_count`: every key comes out exactly as often as it went in, `(isort l).count x =
  l.count x`, which is what `fn check` tallies key by key.
- `isort_length`: the output has the input's length.

Not proved:
- That `algorithm.rhai` computes `isort`: the script sorts an array in place over 64-bit
  integers by shifting, and no proof connects it to this list definition. The tests compare its
  output with an independent sort instead.
- Stability (equal keys keep their order): `insert` is written to keep it, but no theorem here
  states it; on plain integers it is not observable in the output.
- The counts in the result: that `shifts` equals the inversions, or the bounds on `comparisons`.
-/

namespace Algoglyph.InsertionSort

/-- The list is ascending. -/
def Sorted (l : List Int) : Prop := l.Pairwise (· ≤ ·)

/-- Insert `x` into an ascending list, after every key not larger than it. -/
def insert (x : Int) : List Int → List Int
  | [] => [x]
  | y :: ys => if y ≤ x then y :: insert x ys else x :: y :: ys

/-- Insertion sort: each key in turn, inserted into the sorted prefix. -/
def isort (l : List Int) : List Int := l.foldl (fun acc x => insert x acc) []

theorem insert_perm (x : Int) (l : List Int) : (insert x l).Perm (x :: l) := by
  induction l with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    unfold insert
    split
    · exact (List.Perm.cons y ih).trans (List.Perm.swap x y ys)
    · exact List.Perm.refl _

theorem insert_sorted (x : Int) (l : List Int) (h : Sorted l) : Sorted (insert x l) := by
  induction l with
  | nil => exact List.pairwise_singleton _ x
  | cons y ys ih =>
    unfold Sorted at h ⊢
    rw [List.pairwise_cons] at h
    unfold insert
    split
    · next hyx =>
      rw [List.pairwise_cons]
      refine ⟨fun z hz => ?_, ih h.2⟩
      rcases List.mem_cons.mp ((insert_perm x ys).mem_iff.mp hz) with rfl | hz
      · exact hyx
      · exact h.1 z hz
    · next hyx =>
      rw [List.pairwise_cons, List.pairwise_cons]
      refine ⟨fun z hz => ?_, h.1, h.2⟩
      rcases List.mem_cons.mp hz with rfl | hz
      · omega
      · have := h.1 z hz; omega

theorem foldl_sorted (l acc : List Int) (h : Sorted acc) :
    Sorted (l.foldl (fun acc x => insert x acc) acc) := by
  induction l generalizing acc with
  | nil => exact h
  | cons x xs ih => exact ih _ (insert_sorted x acc h)

theorem foldl_perm (l acc : List Int) :
    (l.foldl (fun acc x => insert x acc) acc).Perm (acc ++ l) := by
  induction l generalizing acc with
  | nil => simp
  | cons x xs ih =>
    refine (ih _).trans ?_
    refine ((insert_perm x acc).append_right xs).trans ?_
    exact List.perm_middle.symm

theorem isort_sorted (l : List Int) : Sorted (isort l) :=
  foldl_sorted l [] List.Pairwise.nil

theorem isort_perm (l : List Int) : (isort l).Perm l := by
  simpa [isort] using foldl_perm l []

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem isort_count (l : List Int) (x : Int) : (isort l).count x = l.count x :=
  (isort_perm l).count_eq x

theorem isort_length (l : List Int) : (isort l).length = l.length :=
  (isort_perm l).length_eq

end Algoglyph.InsertionSort
