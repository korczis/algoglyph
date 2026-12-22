/-!
# Bubble sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`bubbleSort_sorted`), and each key comes out exactly as often as it went in (`bubbleSort_count`).

A pass exchanges every adjacent pair out of order (`bpass`): it carries the largest key of its
window to the window's end, and the next pass stops before it. The sort stops after a pass that
exchanges nothing, which proves the keys sorted (`bpass_quiet`).

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `bubbleSort_sorted`: the result is ascending, `Sorted (bubbleSort l)`, for every list `l`.
- `bubbleSort_perm`: the result is a permutation of the input.
- `bubbleSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `bubbleSort_eq`: the result is the one ascending rearrangement of the input, so `bubbleSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `passes`, `writes`): no theorem here
  states them.
-/

namespace BubbleSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- One pass from the left, carrying `x`: of each adjacent pair the smaller stays and the larger
goes on. Returns the keys left behind, the key carried to the end (the largest) and whether any
pair was exchanged. -/
def bpass (x : Nat) : List Nat → List Nat × Nat × Bool
  | [] => ([], x, false)
  | y :: ys =>
    if y < x then (y :: (bpass x ys).1, (bpass x ys).2.1, true)
    else (x :: (bpass y ys).1, (bpass y ys).2.1, (bpass y ys).2.2)

theorem bpass_length (x : Nat) (l : List Nat) : (bpass x l).1.length = l.length := by
  induction l generalizing x with
  | nil => rfl
  | cons y ys ih => simp only [bpass]; split <;> simp [ih]

theorem bpass_perm (x : Nat) (l : List Nat) :
    ((bpass x l).1 ++ [(bpass x l).2.1]).Perm (x :: l) := by
  induction l generalizing x with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    simp only [bpass]
    split
    · exact ((ih x).cons y).trans (List.Perm.swap x y ys)
    · exact (ih y).cons x

theorem bpass_max (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, z ≤ (bpass x l).2.1 := by
  induction l generalizing x with
  | nil => intro z hz; simp_all [bpass]
  | cons y ys ih =>
    intro z hz
    simp only [bpass]
    split <;> dsimp only
    · rename_i h
      have hx := ih x x (List.mem_cons_self ..)
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · exact hx
      · omega
      · exact ih x z (List.mem_cons_of_mem _ hz)
    · rename_i h
      have hy := ih y y (List.mem_cons_self ..)
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · omega
      · exact hy
      · exact ih y z (List.mem_cons_of_mem _ hz)

theorem bpass_le (x : Nat) (l : List Nat) : ∀ z ∈ (bpass x l).1, z ≤ (bpass x l).2.1 :=
  fun z hz => bpass_max x l z ((bpass_perm x l).mem_iff.1 (List.mem_append_left _ hz))

/-- A pass that exchanges nothing found every adjacent pair in order: the keys are sorted. -/
theorem bpass_quiet (x : Nat) (l : List Nat) (h : (bpass x l).2.2 = false) :
    Sorted (x :: l) := by
  induction l generalizing x with
  | nil => simp [Sorted]
  | cons y ys ih =>
    simp only [bpass] at h
    split at h
    · simp at h
    · rename_i hxy
      have hs := ih y h
      simp only [Sorted, List.pairwise_cons] at hs ⊢
      refine ⟨?_, hs.1, hs.2⟩
      intro z hz
      simp only [List.mem_cons] at hz
      rcases hz with rfl | hz
      · omega
      · have := hs.1 z hz; omega

/-- Passes until one exchanges nothing; each pass leaves the largest key of its window at the
window's end, and the next pass stops before it. -/
def bubbleSort : List Nat → List Nat
  | [] => []
  | x :: xs =>
    if (bpass x xs).2.2 then bubbleSort (bpass x xs).1 ++ [(bpass x xs).2.1] else x :: xs
termination_by l => l.length
decreasing_by rw [bpass_length]; simp

/-- The result is a rearrangement of the input. -/
theorem bubbleSort_perm (l : List Nat) : (bubbleSort l).Perm l := by
  induction l using bubbleSort.induct with
  | case1 => simp [bubbleSort]
  | case2 x xs h ih =>
    rw [bubbleSort]; simp only [h, ↓reduceIte]
    exact (ih.append (List.Perm.refl _)).trans (bpass_perm x xs)
  | case3 x xs h =>
    rw [bubbleSort]; simp only [h, Bool.false_eq_true, ↓reduceIte]
    exact List.Perm.refl _

/-- What `fn check` asserts first: the result is ascending. -/
theorem bubbleSort_sorted (l : List Nat) : Sorted (bubbleSort l) := by
  induction l using bubbleSort.induct with
  | case1 => simp [bubbleSort, Sorted]
  | case2 x xs h ih =>
    rw [bubbleSort]; simp only [h, ↓reduceIte]
    simp only [Sorted, List.pairwise_append, List.pairwise_cons, List.mem_cons]
    refine ⟨ih, by simp, ?_⟩
    intro a ha b hb
    simp at hb
    subst hb
    exact bpass_le x xs a ((bubbleSort_perm _).mem_iff.1 ha)
  | case3 x xs h =>
    rw [bubbleSort]; simp only [h, Bool.false_eq_true, ↓reduceIte]
    exact bpass_quiet x xs (by simpa using h)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem bubbleSort_count (l : List Nat) (x : Nat) : (bubbleSort l).count x = l.count x :=
  (bubbleSort_perm l).count_eq x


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
and a permutation of `l`, `bubbleSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem bubbleSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : bubbleSort l = s :=
  eq_of_sorted_of_perm (bubbleSort_sorted l) hs ((bubbleSort_perm l).trans hp)

end BubbleSort
