/-!
# Heapsort, in Lean 4

Heapsort is a priority-queue sort: after the construction, each of its n − 1 removals takes the
largest key left and puts it at the end of the array, in front of the keys already placed. `hsort`
is that removal phase with the priority queue as a list: `takeMax` finds the largest key left by
one scan, `hsort` removes it and places it after everything smaller, until no key is left. What the
binary heap of `algorithm.rhai` adds is only the cost of finding the maximum, lg n comparisons
instead of a scan; the keys removed, and the order they come out in, are the same.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `takeMax_mem` and `le_takeMax`: the key a removal takes is one of the keys left, and no key left
  is larger.
- `hsort_perm`: the output is a permutation of the input, `(hsort l).Perm l`.
- `hsort_sorted`: the output is ascending, `(hsort l).Pairwise (· ≤ ·)`, for every list `l`.
- `hsort_count`: every key comes out exactly as often as it went in, the property the script's
  `fn check` tests by tallying each key against its run in the sorted list.
- `hsort_length`: the output has the input's length.
- The reference cases of `cases.json`, stated in the derived `cases.lean`: on each of them `hsort`
  returns the expected sorted list.

Not proved:
- That `algorithm.rhai` computes `hsort`: the script sorts an array of 64-bit integers in place
  through a binary heap, sinking keys by exchanges, and no proof connects it to this list
  definition. The package tests and the independent oracle compare its output with a reference
  sort and a reference heapsort instead.
- The heap: that the construction leaves every parent at least as large as its children, or that a
  sink restores the heap property after a removal. Neither the array layout nor the sink is
  modelled here.
- The counts in the result: the bound of 2n⌊lg n⌋ comparisons, the construction's bound of
  2n − 2ν(n) − e₂(n), and the exchange and write counts are checked by the oracle, not proved.
-/

namespace Algoglyph.Heapsort

/-- The list is ascending. -/
def Sorted (l : List Int) : Prop := l.Pairwise (· ≤ ·)

/-- The largest of `m` and the keys of `l`: one scan, as a removal's choice of the maximum. -/
def takeMax (m : Int) : List Int → Int
  | [] => m
  | y :: ys => takeMax (max m y) ys

/-- The removal phase with `fuel` removals left: take the maximum, sort the rest, place it last. -/
def removals : Nat → List Int → List Int
  | 0, _ => []
  | _, [] => []
  | k + 1, x :: xs =>
    let m := takeMax x xs
    removals k ((x :: xs).erase m) ++ [m]

/-- Heapsort as the priority-queue sort it implements: one removal per key. -/
def hsort (l : List Int) : List Int := removals l.length l

theorem takeMax_mem (m : Int) (l : List Int) : takeMax m l ∈ m :: l := by
  induction l generalizing m with
  | nil => simp [takeMax]
  | cons y ys ih =>
    simp only [takeMax]
    rcases List.mem_cons.mp (ih (max m y)) with h | h
    · rw [h]
      rcases Int.le_total m y with hmy | hmy
      · rw [Int.max_eq_right hmy]; simp
      · rw [Int.max_eq_left hmy]; simp
    · simp [h]

theorem le_takeMax_self (m : Int) (l : List Int) : m ≤ takeMax m l := by
  induction l generalizing m with
  | nil => simp [takeMax]
  | cons y ys ih =>
    simp only [takeMax]
    exact Int.le_trans (Int.le_max_left m y) (ih _)

theorem le_takeMax (m : Int) (l : List Int) : ∀ z ∈ l, z ≤ takeMax m l := by
  induction l generalizing m with
  | nil => simp
  | cons y ys ih =>
    intro z hz
    simp only [takeMax]
    rcases List.mem_cons.mp hz with rfl | hz
    · exact Int.le_trans (Int.le_max_right m z) (le_takeMax_self _ _)
    · exact ih _ z hz

theorem removals_perm (k : Nat) (l : List Int) (h : l.length ≤ k) : (removals k l).Perm l := by
  induction k generalizing l with
  | zero =>
    have : l = [] := List.eq_nil_of_length_eq_zero (by omega)
    subst this; simp [removals]
  | succ k ih =>
    match l, h with
    | [], _ => simp [removals]
    | x :: xs, h =>
      simp only [removals]
      have hm := takeMax_mem x xs
      have hlen : ((x :: xs).erase (takeMax x xs)).length ≤ k := by
        rw [List.length_erase_of_mem hm]; simp at h ⊢; omega
      refine ((ih _ hlen).append_right [takeMax x xs]).trans ?_
      exact (List.perm_append_singleton _ _).trans (List.perm_cons_erase hm).symm

theorem removals_sorted (k : Nat) (l : List Int) : Sorted (removals k l) := by
  induction k generalizing l with
  | zero => exact List.Pairwise.nil
  | succ k ih =>
    match l with
    | [] => exact List.Pairwise.nil
    | x :: xs =>
      simp only [removals]
      unfold Sorted
      rw [List.pairwise_append]
      refine ⟨ih _, List.pairwise_singleton _ _, fun a ha b hb => ?_⟩
      rw [List.mem_singleton] at hb
      subst hb
      have ha' : a ∈ x :: xs := List.mem_of_mem_erase ((removals_sub k _) a ha)
      rcases List.mem_cons.mp ha' with rfl | ha'
      · exact le_takeMax_self _ _
      · exact le_takeMax _ _ a ha'
where
  removals_sub (k : Nat) (l : List Int) : ∀ z ∈ removals k l, z ∈ l := by
    induction k generalizing l with
    | zero => simp [removals]
    | succ k ih =>
      match l with
      | [] => simp [removals]
      | x :: xs =>
        intro z hz
        simp only [removals, List.mem_append, List.mem_singleton] at hz
        rcases hz with hz | rfl
        · exact List.mem_of_mem_erase (ih _ z hz)
        · exact takeMax_mem x xs

theorem hsort_perm (l : List Int) : (hsort l).Perm l :=
  removals_perm l.length l (Nat.le_refl _)

theorem hsort_sorted (l : List Int) : Sorted (hsort l) :=
  removals_sorted l.length l

/-- What `fn check` asserts by tallying: every key comes out exactly as often as it went in. -/
theorem hsort_count (l : List Int) (x : Int) : (hsort l).count x = l.count x :=
  (hsort_perm l).count_eq x

theorem hsort_length (l : List Int) : (hsort l).length = l.length :=
  (hsort_perm l).length_eq

end Algoglyph.Heapsort
