/-!
# Exchange sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`exchangeSort_sorted`), and each key comes out exactly as often as it went in
(`exchangeSort_count`).

Position i is compared with every later position j, and the two keys are exchanged whenever the
later one is smaller. `pass` is that inner loop on a list: it holds the key at position i, and a
smaller later key takes its place there while the held one goes to the later position. After the
pass the held key is the smallest, and the rest is sorted the same way.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `exchangeSort_sorted`: the result is ascending, `Sorted (exchangeSort l)`, for every list `l`.
- `exchangeSort_perm`: the result is a permutation of the input.
- `exchangeSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `exchangeSort_eq`: the result is the one ascending rearrangement of the input, so `exchangeSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `writes`): no theorem here states
  them.
-/

namespace ExchangeSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The inner loop: the key held at position i against each later key, exchanged with a smaller
one; returns the key left at position i and the later keys as the loop leaves them. -/
def pass (x : Nat) : List Nat → Nat × List Nat
  | [] => (x, [])
  | y :: ys =>
    if y < x then ((pass y ys).1, x :: (pass y ys).2)
    else ((pass x ys).1, y :: (pass x ys).2)

theorem pass_length (x : Nat) (l : List Nat) : (pass x l).2.length = l.length := by
  induction l generalizing x with
  | nil => rfl
  | cons y ys ih => simp only [pass]; split <;> simp [ih]

theorem pass_perm (x : Nat) (l : List Nat) : ((pass x l).1 :: (pass x l).2).Perm (x :: l) := by
  induction l generalizing x with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    simp only [pass]
    split
    · exact (List.Perm.swap x (pass y ys).1 (pass y ys).2).trans ((ih y).cons x)
    · exact (List.Perm.swap y (pass x ys).1 (pass x ys).2).trans
        (((ih x).cons y).trans (List.Perm.swap x y ys))

theorem pass_min (x : Nat) (l : List Nat) : ∀ z ∈ x :: l, (pass x l).1 ≤ z := by
  induction l generalizing x with
  | nil => intro z hz; simp_all [pass]
  | cons y ys ih =>
    intro z hz
    simp only [pass]
    split
    · rename_i h
      have hy := ih y y (List.mem_cons_self ..)
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · omega
      · exact hy
      · exact ih y z (List.mem_cons_of_mem _ hz)
    · rename_i h
      have hx := ih x x (List.mem_cons_self ..)
      simp only [List.mem_cons] at hz
      rcases hz with rfl | rfl | hz
      · exact hx
      · omega
      · exact ih x z (List.mem_cons_of_mem _ hz)

theorem pass_le (x : Nat) (l : List Nat) : ∀ z ∈ (pass x l).2, (pass x l).1 ≤ z := fun z hz =>
  pass_min x l z ((pass_perm x l).mem_iff.1 (List.mem_cons_of_mem _ hz))

/-- Each position in turn: run the inner loop, keep the key it leaves there, sort the rest. -/
def exchangeSort : List Nat → List Nat
  | [] => []
  | x :: xs => (pass x xs).1 :: exchangeSort (pass x xs).2
termination_by l => l.length
decreasing_by rw [pass_length]; simp

/-- The result is a rearrangement of the input. -/
theorem exchangeSort_perm (l : List Nat) : (exchangeSort l).Perm l := by
  induction l using exchangeSort.induct with
  | case1 => simp [exchangeSort]
  | case2 x xs ih =>
    rw [exchangeSort]
    exact (ih.cons _).trans (pass_perm x xs)

/-- What `fn check` asserts first: the result is ascending. -/
theorem exchangeSort_sorted (l : List Nat) : Sorted (exchangeSort l) := by
  induction l using exchangeSort.induct with
  | case1 => simp [exchangeSort, Sorted]
  | case2 x xs ih =>
    rw [exchangeSort]
    simp only [Sorted, List.pairwise_cons]
    exact ⟨fun z hz => pass_le x xs z ((exchangeSort_perm _).mem_iff.1 hz), ih⟩

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem exchangeSort_count (l : List Nat) (x : Nat) :
    (exchangeSort l).count x = l.count x :=
  (exchangeSort_perm l).count_eq x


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
and a permutation of `l`, `exchangeSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem exchangeSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : exchangeSort l = s :=
  eq_of_sorted_of_perm (exchangeSort_sorted l) hs ((exchangeSort_perm l).trans hp)

end ExchangeSort
