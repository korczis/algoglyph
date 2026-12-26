/-!
# Sort Tapestry

The check of `algorithm.rhai` in Lean 4 core (no Mathlib). The package sorts one row of keys with
each of the tapestry's algorithms, and its `fn check` accepts a row's result when it is
ascending and holds every key of the input exactly as often. Here that check is a computable
function (`checkRow`) and `checkRow_iff` proves it accepts exactly the results that are sorted
and a permutation of the input: no unsorted result and no lost, gained or duplicated key passes.

This file states no sorting theorem for the algorithms themselves: those belong to the
entries the tapestry overviews. The batch that wrote this file proves them for the bubble,
cocktail shaker, insertion, selection and comb sorts in their own files (the tapestry's variants
count differently but leave the same keys); Shell with Ciura's gaps, Lomuto quicksort, heapsort,
bottom-up merge sort and LSD radix sort have none here.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `checkRow_iff`: the check accepts a row exactly when it is ascending and every key comes out as
  often as it went in.
- `ascending_iff`: the pairwise reading of a row is `Sorted`.
- `sameKeys_iff`: the two-way tally is equality of every key's count.
- `accepted_alone`: a row the check accepts is the only one it accepts for that input, so all ten
  algorithms that pass it leave the very same row.

Not proved:
- That the `fn check` of `algorithm.rhai` computes `checkRow`: the script reads arrays of integers
  and no proof connects it to this list definition.
- That any of the tapestry's algorithms sorts, or the comparisons and writes each row reports.
-/

namespace SortTapestry

/-- Ascending: every key is at most every key after it. -/
def Sorted (l : List Nat) : Prop := l.Pairwise (· ≤ ·)

/-- Every key at most the next one, pair by pair, as the package's `ascending` reads a row. -/
def ascending : List Nat → Bool
  | x :: y :: rest => decide (x ≤ y) && ascending (y :: rest)
  | _ => true

/-- Every key of the input occurs in the row as often as in the input, and every key of the row
as often as in the input. -/
def sameKeys (a s : List Nat) : Bool :=
  a.all (fun x => s.count x == a.count x) && s.all (fun x => s.count x == a.count x)

/-- What `fn check` asks of one row: the result `s` of sorting the input `a`. -/
def checkRow (a s : List Nat) : Bool := ascending s && sameKeys a s

theorem ascending_iff (s : List Nat) : ascending s = true ↔ Sorted s := by
  induction s with
  | nil => simp [ascending, Sorted]
  | cons x rest ih =>
    cases rest with
    | nil => simp [ascending, Sorted]
    | cons y rest =>
      simp only [ascending, Bool.and_eq_true, decide_eq_true_eq, ih]
      simp only [Sorted, List.pairwise_cons, List.mem_cons]
      constructor
      · rintro ⟨hxy, hy, hrest⟩
        refine ⟨?_, hy, hrest⟩
        intro z hz
        rcases hz with rfl | hz
        · exact hxy
        · exact Nat.le_trans hxy (hy z hz)
      · rintro ⟨hx, hy, hrest⟩
        exact ⟨hx y (Or.inl rfl), hy, hrest⟩

theorem sameKeys_iff (a s : List Nat) : sameKeys a s = true ↔ ∀ x, s.count x = a.count x := by
  simp only [sameKeys, Bool.and_eq_true, List.all_eq_true, beq_iff_eq]
  constructor
  · rintro ⟨ha, hs⟩ x
    by_cases hxa : x ∈ a
    · exact ha x hxa
    · by_cases hxs : x ∈ s
      · exact hs x hxs
      · rw [List.count_eq_zero_of_not_mem hxa, List.count_eq_zero_of_not_mem hxs]
  · intro h
    exact ⟨fun x _ => h x, fun x _ => h x⟩

/-- The check accepts a row exactly when it is ascending and a rearrangement of the input. -/
theorem checkRow_iff (a s : List Nat) :
    checkRow a s = true ↔ Sorted s ∧ ∀ x, s.count x = a.count x := by
  simp only [checkRow, Bool.and_eq_true, ascending_iff, sameKeys_iff]

/-- The check accepts `s` for the input `a`, and no other row. -/
def Only (a s : List Nat) : Prop := checkRow a s = true ∧ ∀ t, checkRow a t = true → t = s

theorem accepted_alone {a s : List Nat} (h : checkRow a s = true) : Only a s := by
  refine ⟨h, fun t ht => ?_⟩
  obtain ⟨hs, cs⟩ := (checkRow_iff a s).1 h
  obtain ⟨hr, ct⟩ := (checkRow_iff a t).1 ht
  have same : t.Perm s := List.perm_iff_count.2 fun x => by rw [ct x, cs x]
  exact same.eq_of_pairwise (fun x y _ _ hxy hyx => Nat.le_antisymm hxy hyx) hr hs

end SortTapestry
