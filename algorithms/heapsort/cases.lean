import algorithms.«heapsort».algorithm

/-!
# Heapsort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/heapsort/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: hsort [[]] = [[]]
- `case_single`: hsort [[7]] = [[7]]
- `case_two_descending`: hsort [[9, 4]] = [[4, 9]]
- `case_reversed_twelve`: hsort [[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]]
- `case_sorted_eight`: hsort [[1, 2, 3, 4, 5, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]]
- `case_all_equal_ten`: hsort [[5, 5, 5, 5, 5, 5, 5, 5, 5, 5]] = [[5, 5, 5, 5, 5, 5, 5, 5, 5, 5]]
- `case_worst_construction_eight`: hsort [[1, 2, 3, 5, 4, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]]
- `case_reference_request`: hsort [[19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27]] = [[2, 3, 7, 8, 11, 14, 19, 25, 27, 30, 36, 42]]
- `case_negatives_and_repeats`: hsort [[3, -1, 3, 0, -7, 3, 2, -1, 0]] = [[-7, -1, -1, 0, 0, 2, 3, 3, 3]]
- `case_seeded_forty`: hsort [[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24, 11, -2, 45, -20, -17, 30, 29, 4, 35, 18, 13, -40, 15, -50, -39, -16]] = [[-50, -47, -40, -39, -39, -39, -33, -32, -26, -22, -22, -20, -20, -18, -17, -16, -6, -2, 1, 3, 3, 4, 9, 11, 13, 13, 15, 16, 18, 18, 24, 24, 27, 27, 29, 30, 31, 35, 40, 45]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Heapsort

theorem case_empty : hsort [[]] = [[]] := by decide +kernel

theorem case_single : hsort [[7]] = [[7]] := by decide +kernel

theorem case_two_descending : hsort [[9, 4]] = [[4, 9]] := by decide +kernel

theorem case_reversed_twelve : hsort [[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]] := by decide +kernel

theorem case_sorted_eight : hsort [[1, 2, 3, 4, 5, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]] := by decide +kernel

theorem case_all_equal_ten : hsort [[5, 5, 5, 5, 5, 5, 5, 5, 5, 5]] = [[5, 5, 5, 5, 5, 5, 5, 5, 5, 5]] := by decide +kernel

theorem case_worst_construction_eight : hsort [[1, 2, 3, 5, 4, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]] := by decide +kernel

theorem case_reference_request : hsort [[19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27]] = [[2, 3, 7, 8, 11, 14, 19, 25, 27, 30, 36, 42]] := by decide +kernel

theorem case_negatives_and_repeats : hsort [[3, -1, 3, 0, -7, 3, 2, -1, 0]] = [[-7, -1, -1, 0, 0, 2, 3, 3, 3]] := by decide +kernel

theorem case_seeded_forty : hsort [[27, -22, -39, 40, 3, -22, -47, 16, 3, -26, 13, 24, -33, -18, 9, -20, 31, -6, -39, -32, 27, 18, 1, 24, 11, -2, 45, -20, -17, 30, 29, 4, 35, 18, 13, -40, 15, -50, -39, -16]] = [[-50, -47, -40, -39, -39, -39, -33, -32, -26, -22, -22, -20, -20, -18, -17, -16, -6, -2, 1, 3, 3, 4, 9, 11, 13, 13, 15, 16, 18, 18, 24, 24, 27, 27, 29, 30, 31, 35, 40, 45]] := by decide +kernel

end Algoglyph.Heapsort
