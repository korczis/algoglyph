import algorithms.«binary-search».algorithm

/-!
# Binary search, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/binary-search/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty_list`: (search ([] : List Int).toArray 5 0 ([] : List Int).length).isSome = false ∧ probes ([] : List Int).toArray 5 0 ([] : List Int).length = 0
- `case_single_hit`: (search ([7] : List Int).toArray 7 0 ([7] : List Int).length).isSome = true ∧ probes ([7] : List Int).toArray 7 0 ([7] : List Int).length = 1
- `case_single_miss_below`: (search ([7] : List Int).toArray 3 0 ([7] : List Int).length).isSome = false ∧ probes ([7] : List Int).toArray 3 0 ([7] : List Int).length = 1
- `case_single_miss_above`: (search ([7] : List Int).toArray 9 0 ([7] : List Int).length).isSome = false ∧ probes ([7] : List Int).toArray 9 0 ([7] : List Int).length = 1
- `case_hit_at_the_first_middle`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 19 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 19 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 1
- `case_first_key`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 2 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 2 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4
- `case_last_key`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 47 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 47 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4
- `case_below_all`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 1 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 1 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4
- `case_above_all`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 48 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 48 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4
- `case_between_two_keys`: (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 24 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 24 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4
- `case_duplicates`: (search ([1, 2, 2, 2, 3] : List Int).toArray 2 0 ([1, 2, 2, 2, 3] : List Int).length).isSome = true ∧ probes ([1, 2, 2, 2, 3] : List Int).toArray 2 0 ([1, 2, 2, 2, 3] : List Int).length = 1

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BinarySearch

theorem case_empty_list : (search ([] : List Int).toArray 5 0 ([] : List Int).length).isSome = false ∧ probes ([] : List Int).toArray 5 0 ([] : List Int).length = 0 := by decide +kernel

theorem case_single_hit : (search ([7] : List Int).toArray 7 0 ([7] : List Int).length).isSome = true ∧ probes ([7] : List Int).toArray 7 0 ([7] : List Int).length = 1 := by decide +kernel

theorem case_single_miss_below : (search ([7] : List Int).toArray 3 0 ([7] : List Int).length).isSome = false ∧ probes ([7] : List Int).toArray 3 0 ([7] : List Int).length = 1 := by decide +kernel

theorem case_single_miss_above : (search ([7] : List Int).toArray 9 0 ([7] : List Int).length).isSome = false ∧ probes ([7] : List Int).toArray 9 0 ([7] : List Int).length = 1 := by decide +kernel

theorem case_hit_at_the_first_middle : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 19 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 19 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 1 := by decide +kernel

theorem case_first_key : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 2 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 2 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4 := by decide +kernel

theorem case_last_key : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 47 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = true ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 47 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4 := by decide +kernel

theorem case_below_all : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 1 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 1 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4 := by decide +kernel

theorem case_above_all : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 48 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 48 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4 := by decide +kernel

theorem case_between_two_keys : (search ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 24 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length).isSome = false ∧ probes ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).toArray 24 0 ([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47] : List Int).length = 4 := by decide +kernel

theorem case_duplicates : (search ([1, 2, 2, 2, 3] : List Int).toArray 2 0 ([1, 2, 2, 2, 3] : List Int).length).isSome = true ∧ probes ([1, 2, 2, 2, 3] : List Int).toArray 2 0 ([1, 2, 2, 2, 3] : List Int).length = 1 := by decide +kernel

end Algoglyph.BinarySearch
