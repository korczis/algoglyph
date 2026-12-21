/-!
# Double selection sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`doubleSelectionSort_sorted`), and each key comes out exactly as often as it went in
(`doubleSelectionSort_count`).

Each pass over the unsorted middle finds its smallest and its largest key and puts them at the
two ends. The list model takes the smallest out (`erase`), then the largest of what is left; the
array kernel finds both in one scan and exchanges them to the ends, which orders the middle
differently but leaves the same keys there, and the next pass again takes its extremes.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `doubleSelectionSort_sorted`: the result is ascending, `Sorted (doubleSelectionSort l)`, for every list `l`.
- `doubleSelectionSort_perm`: the result is a permutation of the input.
- `doubleSelectionSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `doubleSelectionSort_eq`: the result is the one ascending rearrangement of the input, so `doubleSelectionSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `passes`, `writes`): no theorem here
  states them.
-/

namespace DoubleSelectionSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The smallest of `x` and the keys of `l`, by one scan. -/
def minOf (x : Nat) : List Nat → Nat
  | [] => x
  | y :: ys => minOf (if y < x then y else x) ys

theorem minOf_mem (x : Nat) (l : List Nat) : minOf x l ∈ x :: l := by
  induction l generalizing x with
  | nil => simp [minOf]
  | cons y ys ih =>
    simp only [minOf]
    split
    · rcases List.mem_cons.1 (ih y) with h | h <;> simp [h]
    · rcases List.mem_cons.1 (ih x) with h | h <;> simp [h]

theorem minOf_le (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, minOf x l ≤ z := by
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

/-- The largest of `x` and the keys of `l`, by one scan. -/
def maxOf (x : Nat) : List Nat → Nat
  | [] => x
  | y :: ys => maxOf (if x < y then y else x) ys

theorem maxOf_mem (x : Nat) (l : List Nat) : maxOf x l ∈ x :: l := by
  induction l generalizing x with
  | nil => simp [maxOf]
  | cons y ys ih =>
    simp only [maxOf]
    split
    · rcases List.mem_cons.1 (ih y) with h | h <;> simp [h]
    · rcases List.mem_cons.1 (ih x) with h | h <;> simp [h]

theorem le_maxOf (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, z ≤ maxOf x l := by
  induction l generalizing x with
  | nil => simp [maxOf]
  | cons y ys ih =>
    intro z hz
    simp only [maxOf]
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

set_option linter.unusedVariables false in
/-- The smallest key first, the largest last, and the middle sorted the same way. -/
def doubleSelectionSort : List Nat → List Nat
  | [] => []
  | x :: xs =>
    match h : (x :: xs).erase (minOf x xs) with
    | [] => [minOf x xs]
    | y :: ys =>
      minOf x xs :: doubleSelectionSort ((y :: ys).erase (maxOf y ys)) ++ [maxOf y ys]
termination_by l => l.length
decreasing_by
  have h1 := List.length_erase_of_mem (minOf_mem x xs)
  have h2 := List.length_erase_of_mem (maxOf_mem y ys)
  rw [h] at h1
  rw [h2]
  simp only [List.length_cons] at h1 ⊢
  omega

/-- The result is a rearrangement of the input. -/
theorem doubleSelectionSort_perm (l : List Nat) : (doubleSelectionSort l).Perm l := by
  induction l using doubleSelectionSort.induct with
  | case1 => simp [doubleSelectionSort]
  | case2 x xs h =>
    rw [doubleSelectionSort]
    split
    · rename_i h'
      have := List.perm_cons_erase (minOf_mem x xs)
      rw [h'] at this
      exact this.symm
    · rename_i y ys h'
      rw [h] at h'
      simp at h'
  | case3 x xs y ys h ih =>
    rw [doubleSelectionSort]
    split
    · rename_i h'
      rw [h] at h'
      simp at h'
    · rename_i y' ys' h'
      rw [h] at h'
      simp only [List.cons.injEq] at h'
      obtain ⟨rfl, rfl⟩ := h'
      have hmin := List.perm_cons_erase (minOf_mem x xs)
      rw [h] at hmin
      have hmax := List.perm_cons_erase (maxOf_mem y ys)
      refine List.Perm.trans ?_ hmin.symm
      refine List.Perm.cons _ ?_
      refine List.Perm.trans ?_ hmax.symm
      refine (ih.append (List.Perm.refl _)).trans ?_
      exact List.perm_append_comm

/-- What `fn check` asserts first: the result is ascending. -/
theorem doubleSelectionSort_sorted (l : List Nat) : Sorted (doubleSelectionSort l) := by
  induction l using doubleSelectionSort.induct with
  | case1 => simp [doubleSelectionSort, Sorted]
  | case2 x xs h =>
    rw [doubleSelectionSort]
    split
    · simp [Sorted]
    · rename_i y ys h'
      rw [h] at h'
      simp at h'
  | case3 x xs y ys h ih =>
    rw [doubleSelectionSort]
    split
    · rename_i h'
      rw [h] at h'
      simp at h'
    · rename_i y' ys' h'
      rw [h] at h'
      simp only [List.cons.injEq] at h'
      obtain ⟨rfl, rfl⟩ := h'
      -- every key left after the smallest is taken out lies in the input
      have hin : ∀ z ∈ y :: ys, z ∈ x :: xs := fun z hz => by
        rw [← h] at hz
        exact List.mem_of_mem_erase hz
      have hmid : ∀ z ∈ doubleSelectionSort ((y :: ys).erase (maxOf y ys)), z ∈ y :: ys :=
        fun z hz => List.mem_of_mem_erase ((doubleSelectionSort_perm _).mem_iff.1 hz)
      simp only [Sorted, List.cons_append, List.pairwise_cons, List.pairwise_append,
        List.mem_append, List.mem_cons]
      refine ⟨?_, ih, by simp, ?_⟩
      · intro z hz
        rcases hz with hz | hz
        · exact minOf_le x xs z (hin z (hmid z hz))
        · simp at hz
          subst hz
          exact minOf_le x xs _ (hin _ (maxOf_mem y ys))
      · intro a ha b hb
        simp at hb
        subst hb
        exact le_maxOf y ys a (hmid a ha)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem doubleSelectionSort_count (l : List Nat) (x : Nat) :
    (doubleSelectionSort l).count x = l.count x :=
  (doubleSelectionSort_perm l).count_eq x


/-- Two ascending lists with the same keys are equal: the bridge from the two properties above to
one concrete output. -/
theorem eq_of_sorted_of_perm : ∀ {l₁ l₂ : List Nat}, Sorted l₁ → Sorted l₂ → l₁.Perm l₂ → l₁ = l₂
  | [], _, _, _, h => h.nil_eq
  | _ :: _, [], _, _, h => absurd h.length_eq (by simp)
  | a :: as, b :: bs, h₁, h₂, h => by
    simp only [Sorted, List.pairwise_cons] at h₁ h₂
    have ha : a ∈ b :: bs := h.mem_iff.1 (List.mem_cons_self ..)
    have hb : b ∈ a :: as := h.mem_iff.2 (List.mem_cons_self ..)
    have hab : a = b := by
      simp only [List.mem_cons] at ha hb
      rcases ha with ha | ha
      · exact ha
      · rcases hb with hb | hb
        · exact hb.symm
        · have := h₂.1 a ha; have := h₁.1 b hb; omega
    subst hab
    rw [eq_of_sorted_of_perm h₁.2 h₂.2 h.cons_inv]

/-- The result is the one ascending rearrangement of the input: for a list `s` that is ascending
and a permutation of `l`, `doubleSelectionSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem doubleSelectionSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : doubleSelectionSort l = s :=
  eq_of_sorted_of_perm (doubleSelectionSort_sorted l) hs ((doubleSelectionSort_perm l).trans hp)

end DoubleSelectionSort
