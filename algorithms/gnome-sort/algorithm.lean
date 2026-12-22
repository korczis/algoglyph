/-!
# Gnome sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`gnomeSort_sorted`), and each key comes out exactly as often as it went in (`gnomeSort_count`).

The gnome stands between the sorted prefix and the rest. Stepping forward takes the next key;
while the key before it is larger the two are exchanged and the gnome steps back. The model holds
the prefix reversed, nearest key first, so the key's walk back is `sink`: it passes every larger
key by one exchange each and stops at the first key not larger.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `gnomeSort_sorted`: the result is ascending, `Sorted (gnomeSort l)`, for every list `l`.
- `gnomeSort_perm`: the result is a permutation of the input.
- `gnomeSort_count`: every key comes out exactly as often as it went in, the property
  `fn check` tests by tallying.
- `eq_of_sorted_of_perm`: two ascending lists with the same keys are equal.
- `gnomeSort_eq`: the result is the one ascending rearrangement of the input, so `gnomeSort l = s` follows
  from `s` ascending and a permutation of `l`; `cases.lean` states each reference case with it.

Not proved:
- That `algorithm.rhai` computes this model: the script sorts integer keys in an array, the model
  is a function on lists of natural numbers, and no proof connects the two.
  `test/rhai-sorting-batch-01.test.ts` holds the script to its plate's kernel and its own
  `fn check` instead.
- The counts the result reports (`comparisons`, `exchanges`, `writes`): no theorem here states
  them.
-/

namespace GnomeSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Descending: the reversed prefix, nearest (largest) key first. -/
def Descending (l : List Nat) : Prop := l.Pairwise (· ≥ ·)

/-- The key `x` walks back through the reversed prefix by exchanges while the key before it is
larger. -/
def sink (x : Nat) : List Nat → List Nat
  | [] => [x]
  | y :: ys => if x < y then y :: sink x ys else x :: y :: ys

/-- Take the keys left to right, each walking back into the prefix; the prefix is the result. -/
def gnomeSort (l : List Nat) : List Nat :=
  (l.foldl (fun pre x => sink x pre) []).reverse

theorem sink_perm (x : Nat) (l : List Nat) : (sink x l).Perm (x :: l) := by
  induction l with
  | nil => exact List.Perm.refl _
  | cons y ys ih =>
    unfold sink
    split
    · exact (ih.cons y).trans (List.Perm.swap x y ys)
    · exact List.Perm.refl _

theorem sink_descending (x : Nat) (l : List Nat) (h : Descending l) :
    Descending (sink x l) := by
  induction l with
  | nil => simp [sink, Descending]
  | cons y ys ih =>
    simp only [Descending, List.pairwise_cons] at h
    unfold sink
    split
    · rename_i hxy
      simp only [Descending, List.pairwise_cons]
      refine ⟨?_, ih h.2⟩
      intro z hz
      have hz' := (sink_perm x ys).mem_iff.1 hz
      simp only [List.mem_cons] at hz'
      rcases hz' with rfl | hz'
      · omega
      · exact h.1 z hz'
    · rename_i hxy
      simp only [Descending, List.pairwise_cons]
      refine ⟨?_, h.1, h.2⟩
      intro z hz
      simp only [List.mem_cons] at hz
      rcases hz with rfl | hz
      · omega
      · have := h.1 z hz; omega

theorem foldl_perm (l pre : List Nat) :
    (l.foldl (fun pre x => sink x pre) pre).Perm (l.reverse ++ pre) := by
  induction l generalizing pre with
  | nil => simp
  | cons x xs ih =>
    simp only [List.foldl, List.reverse_cons, List.append_assoc, List.singleton_append]
    exact (ih (sink x pre)).trans ((List.Perm.refl _).append (sink_perm x pre))

theorem foldl_descending (l pre : List Nat) (h : Descending pre) :
    Descending (l.foldl (fun pre x => sink x pre) pre) := by
  induction l generalizing pre with
  | nil => exact h
  | cons x xs ih => exact ih _ (sink_descending x pre h)

/-- What `fn check` asserts first: the result is ascending. -/
theorem gnomeSort_sorted (l : List Nat) : Sorted (gnomeSort l) := by
  unfold gnomeSort Sorted
  rw [List.pairwise_reverse]
  exact foldl_descending l [] List.Pairwise.nil

/-- The result is a rearrangement of the input. -/
theorem gnomeSort_perm (l : List Nat) : (gnomeSort l).Perm l := by
  unfold gnomeSort
  refine (List.reverse_perm _).trans ?_
  simpa using (foldl_perm l []).trans (List.reverse_perm l |>.append (List.Perm.refl []))

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem gnomeSort_count (l : List Nat) (x : Nat) : (gnomeSort l).count x = l.count x :=
  (gnomeSort_perm l).count_eq x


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
and a permutation of `l`, `gnomeSort l = s`. Each case theorem of `cases.lean` is this with `decide`
checking the two premises on literal lists. -/
theorem gnomeSort_eq (l s : List Nat) (hs : s.Pairwise (· ≤ ·)) (hp : l.Perm s) : gnomeSort l = s :=
  eq_of_sorted_of_perm (gnomeSort_sorted l) hs ((gnomeSort_perm l).trans hp)

end GnomeSort
