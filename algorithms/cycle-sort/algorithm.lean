/-!
# Cycle sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`cycleSort_sorted`), and each key comes out exactly as often as it went in (`cycleSort_count`).

Cycle sort writes every key straight to its final place: the number of smaller keys, moved past
the equal keys already placed there, and it follows each cycle of the permutation until it
closes. So the array it leaves holds, for each value v in increasing order, as many copies of v
as the input has, each run starting at the count of keys smaller than v. The model builds that
array (`spread`) from the counts; the cycles change only the order of the writes.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `cycleSort_sorted`: the result is ascending, `Sorted (cycleSort l)`, for every list `l`.
- `cycleSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `cycleSort_eq`: the result is the one ascending rearrangement of the input, so `cycleSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `cycles`, `writes`): no theorem here states them.
-/

namespace CycleSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The largest key, 0 for none. -/
def maxKey : List Nat → Nat
  | [] => 0
  | y :: ys => max y (maxKey ys)

/-- The values v, v + 1, …, v + k − 1, each repeated as often as `l` holds it: the places the
cycles write them to, in order. -/
def spread (l : List Nat) : Nat → Nat → List Nat
  | _, 0 => []
  | v, k + 1 => List.replicate (l.count v) v ++ spread l (v + 1) k

/-- Every value from 0 to the largest key, as often as the input holds it. -/
def cycleSort (l : List Nat) : List Nat := spread l 0 (maxKey l + 1)

theorem le_maxKey (l : List Nat) : ∀ z ∈ l, z ≤ maxKey l := by
  induction l with
  | nil => simp
  | cons y ys ih =>
    intro z hz
    simp only [List.mem_cons] at hz
    simp only [maxKey]
    rcases hz with rfl | hz
    · omega
    · have := ih z hz; omega

theorem spread_ge (l : List Nat) (v k : Nat) : ∀ z ∈ spread l v k, v ≤ z := by
  induction k generalizing v with
  | zero => simp [spread]
  | succ k ih =>
    intro z hz
    simp only [spread, List.mem_append, List.mem_replicate] at hz
    rcases hz with ⟨_, rfl⟩ | hz
    · exact Nat.le_refl _
    · have := ih (v + 1) z hz; omega

theorem spread_sorted (l : List Nat) (v k : Nat) : Sorted (spread l v k) := by
  induction k generalizing v with
  | zero => simp [spread, Sorted]
  | succ k ih =>
    simp only [Sorted, spread, List.pairwise_append, List.pairwise_replicate, List.mem_replicate]
    refine ⟨Or.inr (Nat.le_refl _), ih (v + 1), ?_⟩
    intro a ha b hb
    have := spread_ge l (v + 1) k b hb
    omega

theorem spread_count (l : List Nat) (v k x : Nat) :
    (spread l v k).count x = if v ≤ x ∧ x < v + k then l.count x else 0 := by
  induction k generalizing v with
  | zero => simp only [spread, List.count_nil]; split <;> omega
  | succ k ih =>
    simp only [spread, List.count_append, List.count_replicate, ih]
    by_cases hx : x = v
    · subst hx
      simp
      omega
    · have hb : (v == x) = false := by simp; omega
      simp only [hb, Bool.false_eq_true, ↓reduceIte, Nat.zero_add]
      by_cases h1 : v + 1 ≤ x ∧ x < v + 1 + k
      · have h2 : v ≤ x ∧ x < v + (k + 1) := by omega
        simp only [h1, h2, and_self, ↓reduceIte]
      · have h2 : ¬(v ≤ x ∧ x < v + (k + 1)) := by omega
        simp only [h1, h2, ↓reduceIte]

/-- What `fn check` asserts first: the result is ascending. -/
theorem cycleSort_sorted (l : List Nat) : Sorted (cycleSort l) := spread_sorted l 0 _

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem cycleSort_count (l : List Nat) (x : Nat) : (cycleSort l).count x = l.count x := by
  unfold cycleSort
  rw [spread_count]
  split
  · rfl
  · rename_i h
    have hx : x ∉ l := fun hm => h ⟨Nat.zero_le _, by have := le_maxKey l x hm; omega⟩
    exact (List.count_eq_zero_of_not_mem hx).symm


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
and a permutation of `l`, `cycleSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem cycleSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : cycleSort l = s :=
  eq_of_sorted_of_perm (cycleSort_sorted l) hs ((List.perm_iff_count.2 (fun x => cycleSort_count l x)).trans hp)

end CycleSort
