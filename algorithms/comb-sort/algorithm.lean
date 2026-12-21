/-!
# Comb sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`combSort_sorted`), and each key comes out exactly as often as it went in (`combSort_count`).

Bubble passes over keys a gap apart (`combPass`, by exchanges on an array) for the gaps
n → ⌊10g/13⌋ → … while they exceed 1; once the gap is 1 the passes go on until one exchanges
nothing, which is bubble sort with its early stop (`bubbleSort`). That last phase alone makes the
result ascending; every pass only exchanges keys.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `combSort_sorted`: the result is ascending, `Sorted (combSort l)`, for every list `l`.
- `combSort_perm`: the result is a permutation of the input.
- `combSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `combSort_eq`: the result is the one ascending rearrangement of the input, so `combSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `gaps`, `passes`, `writes`): no
  theorem here states them.
-/

namespace CombSort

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

theorem bubbleSort_perm (l : List Nat) : (bubbleSort l).Perm l := by
  induction l using bubbleSort.induct with
  | case1 => simp [bubbleSort]
  | case2 x xs h ih =>
    rw [bubbleSort]; simp only [h, ↓reduceIte]
    exact (ih.append (List.Perm.refl _)).trans (bpass_perm x xs)
  | case3 x xs h =>
    rw [bubbleSort]; simp only [h, Bool.false_eq_true, ↓reduceIte]
    exact List.Perm.refl _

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

/-- One pass with gap `g`: each key against the key `g` after it, exchanged when larger. -/
def combPass (g : Nat) (a : Array Nat) : Array Nat :=
  (List.range (a.size - g)).foldl
    (fun a i => if h : i + g < a.size then
      if a[i + g] < a[i] then a.swap i (i + g) (by omega) h else a else a) a

/-- The gaps above 1: each ⌊10g/13⌋ of the one before, from `g`. -/
def gaps : Nat → Nat → List Nat
  | 0, _ => []
  | fuel + 1, g => if g * 10 / 13 ≤ 1 then [] else g * 10 / 13 :: gaps fuel (g * 10 / 13)

/-- The passes with gaps above 1, on the keys as an array. -/
def passes (l : List Nat) : List Nat :=
  ((gaps l.length l.length).foldl (fun a g => combPass g a) l.toArray).toList

/-- The gapped passes, then passes with gap 1 until one exchanges nothing. -/
def combSort (l : List Nat) : List Nat := bubbleSort (passes l)

theorem combPass_perm (g : Nat) (a : Array Nat) : (combPass g a).Perm a := by
  unfold combPass
  generalize List.range (a.size - g) = is
  induction is generalizing a with
  | nil => exact Array.Perm.refl a
  | cons i is ih =>
    simp only [List.foldl]
    refine (ih _).trans ?_
    split
    · split
      · exact Array.swap_perm _ _
      · exact Array.Perm.refl a
    · exact Array.Perm.refl a

theorem passes_perm (l : List Nat) : (passes l).Perm l := by
  unfold passes
  suffices h : ∀ (gs : List Nat) (a : Array Nat), (gs.foldl (fun a g => combPass g a) a).Perm a by
    simpa using (h (gaps l.length l.length) l.toArray).toList
  intro gs
  induction gs with
  | nil => intro a; exact Array.Perm.refl a
  | cons g gs ih => intro a; exact (ih _).trans (combPass_perm g a)

/-- What `fn check` asserts first: the result is ascending. -/
theorem combSort_sorted (l : List Nat) : Sorted (combSort l) := bubbleSort_sorted _

/-- The result is a rearrangement of the input. -/
theorem combSort_perm (l : List Nat) : (combSort l).Perm l :=
  (bubbleSort_perm _).trans (passes_perm l)

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem combSort_count (l : List Nat) (x : Nat) : (combSort l).count x = l.count x :=
  (combSort_perm l).count_eq x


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
and a permutation of `l`, `combSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem combSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : combSort l = s :=
  eq_of_sorted_of_perm (combSort_sorted l) hs ((combSort_perm l).trans hp)

end CombSort
