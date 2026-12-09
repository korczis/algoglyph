/-!
# Odd-even transposition sort

A functional model of `algorithm.rhai` on lists of natural numbers, in Lean 4 core (no Mathlib),
and the two properties its `fn check` asserts of every result: the keys come out ascending
(`oddEvenSort_sorted`), and each key comes out exactly as often as it went in
(`oddEvenSort_count`).

A round compare-exchanges disjoint neighbouring pairs: the odd round the pairs (1, 2), (3, 4), …,
the even round (0, 1), (2, 3), …. The kernel stops after an odd and an even round without an
exchange; the model runs n pairs of rounds, which covers the n rounds that always suffice
(Habermann 1972). That n rounds sort every input is the theorem this file leaves unproved (an
explicit `sorry` in `oddEvenSort_sorted`); that a round only rearranges the keys is proved.
-/

namespace OddEvenSort

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- The pairs (0, 1), (2, 3), … of the list, each put in order. -/
def evenRound : List Nat → List Nat
  | x :: y :: rest => min x y :: max x y :: evenRound rest
  | l => l

/-- The pairs (1, 2), (3, 4), … of the list: the first key stays, the rest is an even round. -/
def oddRound : List Nat → List Nat
  | [] => []
  | x :: rest => x :: evenRound rest

/-- n times an odd round and then an even one. -/
def oddEvenSort (l : List Nat) : List Nat :=
  (List.range l.length).foldl (fun a _ => evenRound (oddRound a)) l

theorem evenRound_perm (l : List Nat) : (evenRound l).Perm l := by
  induction l using evenRound.induct with
  | case1 x y rest ih =>
    rw [evenRound]
    refine (ih.cons _ |>.cons _).trans ?_
    by_cases h : x ≤ y
    · rw [Nat.min_eq_left h, Nat.max_eq_right h]
    · rw [Nat.min_eq_right (by omega), Nat.max_eq_left (by omega)]
      exact List.Perm.swap x y rest
  | case2 l h =>
    rw [evenRound]
    exact h

theorem oddRound_perm (l : List Nat) : (oddRound l).Perm l := by
  cases l with
  | nil => exact List.Perm.refl _
  | cons x rest => exact (evenRound_perm rest).cons x

/-- The result is a rearrangement of the input. -/
theorem oddEvenSort_perm (l : List Nat) : (oddEvenSort l).Perm l := by
  unfold oddEvenSort
  generalize List.range l.length = rs
  induction rs generalizing l with
  | nil => exact List.Perm.refl _
  | cons r rs ih =>
    simp only [List.foldl]
    exact (ih _).trans ((evenRound_perm _).trans (oddRound_perm l))

/-- What `fn check` asserts first: the result is ascending. Not proved here: it is the theorem
that n rounds of odd-even transposition sort any n keys (Habermann 1972; by the 0-1 principle). -/
theorem oddEvenSort_sorted (l : List Nat) : Sorted (oddEvenSort l) := by
  sorry

/-- What `fn check` asserts second: every key comes out exactly as often as it went in. -/
theorem oddEvenSort_count (l : List Nat) (x : Nat) : (oddEvenSort l).count x = l.count x :=
  (oddEvenSort_perm l).count_eq x

end OddEvenSort
