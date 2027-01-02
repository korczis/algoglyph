import algorithms.«shaker-sort».algorithm

/-!
# Cocktail shaker sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/shaker-sort/cases.json: never edited.
Each reference case is stated to Lean. `shakerSort_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: shakerSort [] = []
- `case_single`: shakerSort [5] = [5]
- `case_pair_reversed`: shakerSort [2, 1] = [1, 2]
- `case_sorted_eight`: shakerSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: shakerSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: shakerSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: shakerSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: shakerSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: shakerSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_turtle_and_hare`: shakerSort [8, 2, 3, 4, 5, 6, 7, 1] = [1, 2, 3, 4, 5, 6, 7, 8]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace ShakerSort

theorem case_empty : shakerSort [] = [] := by apply shakerSort_eq <;> decide

theorem case_single : shakerSort [5] = [5] := by apply shakerSort_eq <;> decide

theorem case_pair_reversed : shakerSort [2, 1] = [1, 2] := by apply shakerSort_eq <;> decide

theorem case_sorted_eight : shakerSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply shakerSort_eq <;> decide

theorem case_reversed_eight : shakerSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply shakerSort_eq <;> decide

theorem case_reference_twelve : shakerSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := by apply shakerSort_eq <;> decide

theorem case_ties : shakerSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := by apply shakerSort_eq <;> decide

theorem case_all_equal : shakerSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := by apply shakerSort_eq <;> decide

theorem case_turtle : shakerSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply shakerSort_eq <;> decide

theorem case_turtle_and_hare : shakerSort [8, 2, 3, 4, 5, 6, 7, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply shakerSort_eq <;> decide

end ShakerSort
