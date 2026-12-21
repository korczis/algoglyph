import algorithms.«stooge-sort».algorithm

/-!
# Stooge sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/stooge-sort/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: stoogeSort [[]] = [[]] ∧ calls ([[]] : List Int).length = 0
- `case_single`: stoogeSort [[7]] = [[7]] ∧ calls ([[7]] : List Int).length = 0
- `case_two_descending`: stoogeSort [[2, 1]] = [[1, 2]] ∧ calls ([[2, 1]] : List Int).length = 1
- `case_three_rotated`: stoogeSort [[2, 3, 1]] = [[1, 2, 3]] ∧ calls ([[2, 3, 1]] : List Int).length = 4
- `case_sorted_ten`: stoogeSort [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] : List Int).length = 364
- `case_reversed_ten`: stoogeSort [[9, 8, 7, 6, 5, 4, 3, 2, 1, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[9, 8, 7, 6, 5, 4, 3, 2, 1, 0]] : List Int).length = 364
- `case_all_equal_eight`: stoogeSort [[4, 4, 4, 4, 4, 4, 4, 4]] = [[4, 4, 4, 4, 4, 4, 4, 4]] ∧ calls ([[4, 4, 4, 4, 4, 4, 4, 4]] : List Int).length = 121
- `case_thirds_rounded_up_witness`: stoogeSort [[0, 2, 1, 3]] = [[0, 1, 2, 3]] ∧ calls ([[0, 2, 1, 3]] : List Int).length = 13
- `case_reference_request`: stoogeSort [[9, 3, 7, 1, 8, 2, 6, 4, 5, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[9, 3, 7, 1, 8, 2, 6, 4, 5, 0]] : List Int).length = 364
- `case_negatives_and_repeats`: stoogeSort [[3, -1, 3, 0, -7, 3, 2, -1, 0]] = [[-7, -1, -1, 0, 0, 2, 3, 3, 3]] ∧ calls ([[3, -1, 3, 0, -7, 3, 2, -1, 0]] : List Int).length = 121
- `case_seeded_twenty_four`: stoogeSort [[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24]] = [[-47, -39, -39, -33, -32, -26, -22, -22, -20, -18, -6, 1, 3, 3, 9, 13, 16, 18, 24, 24, 27, 27, 31, 40]] ∧ calls ([[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24]] : List Int).length = 3280

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.StoogeSort

theorem case_empty : stoogeSort [[]] = [[]] ∧ calls ([[]] : List Int).length = 0 := by decide +kernel

theorem case_single : stoogeSort [[7]] = [[7]] ∧ calls ([[7]] : List Int).length = 0 := by decide +kernel

theorem case_two_descending : stoogeSort [[2, 1]] = [[1, 2]] ∧ calls ([[2, 1]] : List Int).length = 1 := by decide +kernel

theorem case_three_rotated : stoogeSort [[2, 3, 1]] = [[1, 2, 3]] ∧ calls ([[2, 3, 1]] : List Int).length = 4 := by decide +kernel

theorem case_sorted_ten : stoogeSort [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] : List Int).length = 364 := by decide +kernel

theorem case_reversed_ten : stoogeSort [[9, 8, 7, 6, 5, 4, 3, 2, 1, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[9, 8, 7, 6, 5, 4, 3, 2, 1, 0]] : List Int).length = 364 := by decide +kernel

theorem case_all_equal_eight : stoogeSort [[4, 4, 4, 4, 4, 4, 4, 4]] = [[4, 4, 4, 4, 4, 4, 4, 4]] ∧ calls ([[4, 4, 4, 4, 4, 4, 4, 4]] : List Int).length = 121 := by decide +kernel

theorem case_thirds_rounded_up_witness : stoogeSort [[0, 2, 1, 3]] = [[0, 1, 2, 3]] ∧ calls ([[0, 2, 1, 3]] : List Int).length = 13 := by decide +kernel

theorem case_reference_request : stoogeSort [[9, 3, 7, 1, 8, 2, 6, 4, 5, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]] ∧ calls ([[9, 3, 7, 1, 8, 2, 6, 4, 5, 0]] : List Int).length = 364 := by decide +kernel

theorem case_negatives_and_repeats : stoogeSort [[3, -1, 3, 0, -7, 3, 2, -1, 0]] = [[-7, -1, -1, 0, 0, 2, 3, 3, 3]] ∧ calls ([[3, -1, 3, 0, -7, 3, 2, -1, 0]] : List Int).length = 121 := by decide +kernel

theorem case_seeded_twenty_four : stoogeSort [[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24]] = [[-47, -39, -39, -33, -32, -26, -22, -22, -20, -18, -6, 1, 3, 3, 9, 13, 16, 18, 24, 24, 27, 27, 31, 40]] ∧ calls ([[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24]] : List Int).length = 3280 := by decide +kernel

end Algoglyph.StoogeSort
