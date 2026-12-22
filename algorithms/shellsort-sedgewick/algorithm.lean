/-!
# Shellsort, Sedgewick increments

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`shellsortSedgewick_sorted`), and each key comes out exactly as often as it went in
(`shellsortSedgewick_count`).

The array is h-sorted for Sedgewick's increments 4^k + 3·2^(k − 1) + 1 below n, largest
first, by gapped insertion (`gapPass`, here by exchanges along each chain, which leaves the keys
the kernel's shifts leave), and the last pass, with h = 1, is straight insertion sort
(`insertionSort`). That last pass alone makes the result ascending; every pass only rearranges
the keys.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `shellsortSedgewick_sorted`: the result is ascending, `Sorted (shellsortSedgewick l)`, for every list `l`.
- `shellsortSedgewick_perm`: the result is a permutation of the input.
- `shellsortSedgewick_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `shellsortSedgewick_eq_of`: the result is the only ascending rearrangement of the input, so a reference
  case is settled by deciding that its expected list is ascending and a permutation of its
  input (`cases.lean` states every case of `cases.json` this way, never evaluating the
  well-founded passes).

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `gaps`, `shifts`, `writes`): no theorem here
  states them.
-/

namespace ShellsortSedgewick

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Slide `x` into the ascending list from the left, past every key not greater than it: equal
keys keep their order (the sort is stable). -/
def insert (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then x :: y :: ys else y :: insert x ys

/-- Insert the keys one by one, left to right, into the sorted prefix. -/
def insertionSort (l : List Nat) : List Nat := l.foldl (fun acc x => insert x acc) []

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

theorem insertionSort_sorted (l : List Nat) : Sorted (insertionSort l) :=
  foldl_sorted l [] List.Pairwise.nil

theorem insertionSort_perm (l : List Nat) : (insertionSort l).Perm l := by
  simpa [insertionSort] using foldl_perm l []


/-- Move the key at `j` down its chain of keys `h` apart while the key `h` before it is larger:
one gapped insertion, by exchanges (the shifts of the array kernel leave the same keys). -/
def gapSink (h : Nat) (a : Array Nat) (j : Nat) : Array Nat :=
  if hj : 0 < h ∧ h ≤ j ∧ j < a.size then
    if a[j] < a[j - h] then gapSink h (a.swap (j - h) j (by omega) hj.2.2) (j - h) else a
  else a
termination_by j
decreasing_by omega

/-- One pass with increment `h`: every key from position h on sinks along its chain. -/
def gapPass (h : Nat) (a : Array Nat) : Array Nat :=
  (List.range' h (a.size - h)).foldl (fun a j => gapSink h a j) a

theorem gapSink_perm (h : Nat) (a : Array Nat) (j : Nat) : (gapSink h a j).Perm a := by
  induction j using Nat.strongRecOn generalizing a with
  | ind j ih =>
    unfold gapSink
    split
    · rename_i hj
      split
      · exact (ih (j - h) (by omega) _).trans (Array.swap_perm _ _)
      · exact Array.Perm.refl a
    · exact Array.Perm.refl a

theorem gapPass_perm (h : Nat) (a : Array Nat) : (gapPass h a).Perm a := by
  unfold gapPass
  generalize List.range' h (a.size - h) = js
  induction js generalizing a with
  | nil => exact Array.Perm.refl a
  | cons j js ih => exact (ih _).trans (gapSink_perm h a j)


/-- The increments 8, 23, 77, 281, ... (4^k + 3·2^(k − 1) + 1 for k ≥ 1) below `n`, largest
first. -/
def gaps (n : Nat) : List Nat :=
  (((List.range n).map (fun k => 4 ^ (k + 1) + 3 * 2 ^ k + 1)).filter (· < n)).reverse

/-- The passes for the increments above 1, on the keys as an array. -/
def passes (l : List Nat) : List Nat :=
  ((gaps l.length).foldl (fun a h => gapPass h a) l.toArray).toList

/-- The h-sorting passes, then straight insertion sort. -/
def shellsortSedgewick (l : List Nat) : List Nat := insertionSort (passes l)

theorem foldl_gapPass_perm (hs : List Nat) (a : Array Nat) :
    (hs.foldl (fun a h => gapPass h a) a).Perm a := by
  induction hs generalizing a with
  | nil => exact Array.Perm.refl a
  | cons h hs ih => exact (ih _).trans (gapPass_perm h a)

theorem passes_perm (l : List Nat) : (passes l).Perm l := by
  unfold passes
  simpa using (foldl_gapPass_perm (gaps l.length) l.toArray).toList

/-- What `fn check` asserts first: the result is ascending. -/
theorem shellsortSedgewick_sorted (l : List Nat) : Sorted (shellsortSedgewick l) :=
  insertionSort_sorted _

/-- The result is a rearrangement of the input. -/
theorem shellsortSedgewick_perm (l : List Nat) : (shellsortSedgewick l).Perm l :=
  (insertionSort_perm _).trans (passes_perm l)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem shellsortSedgewick_count (l : List Nat) (x : Nat) :
    (shellsortSedgewick l).count x = l.count x :=
  (shellsortSedgewick_perm l).count_eq x

/-- The result is the one ascending rearrangement of the input: any ascending `s` that is a
permutation of `l` is it. The reference cases are proved through this theorem, by deciding the two
hypotheses on concrete lists, never by evaluating the model. -/
theorem shellsortSedgewick_eq_of (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : s.Perm l) :
    shellsortSedgewick l = s :=
  List.Perm.eq_of_pairwise (fun _ _ _ _ h₁ h₂ => Nat.le_antisymm h₁ h₂)
    (shellsortSedgewick_sorted l) hs ((shellsortSedgewick_perm l).trans hp.symm)

end ShellsortSedgewick
