/-!
# Cocktail shaker sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`shakerSort_sorted`), and each key comes out exactly as often as it went in
(`shakerSort_count`).

A forward pass (`bpass`) carries the largest key of the window to its right end and a backward
pass (`back`) the smallest to its left end; the window then shrinks from both sides. The array
kernel shrinks each side to its pass's last exchange, which skips keys already in order: it saves
comparisons, and the model, which shrinks by one key a side, leaves the same keys.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `shakerSort_sorted`: the result is ascending, `Sorted (shakerSort l)`, for every list `l`.
- `shakerSort_perm`: the result is a permutation of the input.
- `shakerSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `shakerSort_eq`: the result is the one ascending rearrangement of the input, so `shakerSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `passes`, `writes`): no theorem here
  states them.
-/

namespace ShakerSort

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


/-- The backward pass over `x :: l`, from the right: the smallest key travels left, exchanged
past every larger key. Returns that key and the keys left behind it. -/
def back (x : Nat) : List Nat → Nat × List Nat
  | [] => (x, [])
  | y :: ys =>
    if (back y ys).1 < x then ((back y ys).1, x :: (back y ys).2)
    else (x, (back y ys).1 :: (back y ys).2)

theorem back_length (x : Nat) (l : List Nat) : (back x l).2.length = l.length := by
  induction l generalizing x with
  | nil => rfl
  | cons y ys ih => simp only [back]; split <;> simp [ih]

theorem back_perm (x : Nat) (l : List Nat) : ((back x l).1 :: (back x l).2).Perm (x :: l) := by
  induction l generalizing x with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    simp only [back]
    split
    · exact (List.Perm.swap x (back y ys).1 (back y ys).2).trans ((ih y).cons x)
    · exact (ih y).cons x

theorem back_min (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, (back x l).1 ≤ z := by
  induction l generalizing x with
  | nil => intro z hz; simp_all [back]
  | cons y ys ih =>
    intro z hz
    have hm := ih y
    simp only [back]
    split <;> dsimp only
    · rename_i h
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · omega
      · exact hm _ (List.mem_cons_self ..)
      · exact hm z (List.mem_cons_of_mem _ hz)
    · rename_i h
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · omega
      · have := hm z (List.mem_cons_self ..); omega
      · have := hm z (List.mem_cons_of_mem _ hz); omega

theorem back_le (x : Nat) (l : List Nat) : ∀ z ∈ (back x l).2, (back x l).1 ≤ z :=
  fun z hz => back_min x l z ((back_perm x l).mem_iff.1 (List.mem_cons_of_mem _ hz))

set_option linter.unusedVariables false in
/-- A forward pass, then a backward pass over what it left; the two keys they carried go to the
ends, and the keys between are sorted the same way. -/
def shakerSort : List Nat → List Nat
  | [] => []
  | x :: xs =>
    match h : (bpass x xs).1 with
    | [] => [(bpass x xs).2.1]
    | y :: ys => (back y ys).1 :: shakerSort (back y ys).2 ++ [(bpass x xs).2.1]
termination_by l => l.length
decreasing_by
  have := bpass_length x xs
  rw [h] at this
  simp only [List.length_cons] at this
  rw [back_length]
  simp only [List.length_cons]
  omega

/-- The result is a rearrangement of the input. -/
theorem shakerSort_perm (l : List Nat) : (shakerSort l).Perm l := by
  induction l using shakerSort.induct with
  | case1 => simp [shakerSort]
  | case2 x xs h =>
    rw [shakerSort]
    split
    · rename_i h'
      have := bpass_perm x xs
      rw [h'] at this
      exact this
    · rename_i y ys h'
      rw [h] at h'
      simp at h'
  | case3 x xs y ys h ih =>
    rw [shakerSort]
    split
    · rename_i h'
      rw [h] at h'
      simp at h'
    · rename_i y' ys' h'
      rw [h] at h'
      simp only [List.cons.injEq] at h'
      obtain ⟨rfl, rfl⟩ := h'
      have hp := bpass_perm x xs
      rw [h] at hp
      refine List.Perm.trans ?_ hp
      exact (((ih.cons _).trans (back_perm y ys)).append (List.Perm.refl _))

/-- What `fn check` asserts first: the result is ascending. -/
theorem shakerSort_sorted (l : List Nat) : Sorted (shakerSort l) := by
  induction l using shakerSort.induct with
  | case1 => simp [shakerSort, Sorted]
  | case2 x xs h =>
    rw [shakerSort]
    split
    · simp [Sorted]
    · rename_i y ys h'
      rw [h] at h'
      simp at h'
  | case3 x xs y ys h ih =>
    rw [shakerSort]
    split
    · rename_i h'
      rw [h] at h'
      simp at h'
    · rename_i y' ys' h'
      rw [h] at h'
      simp only [List.cons.injEq] at h'
      obtain ⟨rfl, rfl⟩ := h'
      have hmax : ∀ z ∈ y :: ys, z ≤ (bpass x xs).2.1 := by
        intro z hz
        rw [← h] at hz
        exact bpass_le x xs z hz
      have hmid : ∀ z ∈ shakerSort (back y ys).2, z ∈ y :: ys := fun z hz =>
        (back_perm y ys).mem_iff.1 (List.mem_cons_of_mem _ ((shakerSort_perm _).mem_iff.1 hz))
      simp only [Sorted, List.cons_append, List.pairwise_cons, List.pairwise_append,
        List.mem_append, List.mem_cons]
      refine ⟨?_, ih, by simp, ?_⟩
      · intro z hz
        rcases hz with hz | hz
        · exact back_le y ys z ((shakerSort_perm _).mem_iff.1 hz)
        · simp at hz
          subst hz
          exact hmax _ ((back_perm y ys).mem_iff.1 (List.mem_cons_self ..))
      · intro a ha b hb
        simp at hb
        subst hb
        exact hmax a (hmid a ha)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem shakerSort_count (l : List Nat) (x : Nat) : (shakerSort l).count x = l.count x :=
  (shakerSort_perm l).count_eq x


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
and a permutation of `l`, `shakerSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem shakerSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : shakerSort l = s :=
  eq_of_sorted_of_perm (shakerSort_sorted l) hs ((shakerSort_perm l).trans hp)

end ShakerSort
