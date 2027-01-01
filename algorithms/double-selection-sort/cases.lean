import algorithms.«double-selection-sort».algorithm

/-!
# Double selection sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/double-selection-sort/cases.json: never edited.
Each reference case is stated to Lean. `doubleSelectionSort_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: doubleSelectionSort [] = []
- `case_single`: doubleSelectionSort [5] = [5]
- `case_pair_reversed`: doubleSelectionSort [2, 1] = [1, 2]
- `case_sorted_eight`: doubleSelectionSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: doubleSelectionSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: doubleSelectionSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: doubleSelectionSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: doubleSelectionSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: doubleSelectionSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_odd_seven`: doubleSelectionSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7]
- `case_max_at_low_end`: doubleSelectionSort [9, 1, 5, 3, 7] = [1, 3, 5, 7, 9]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace DoubleSelectionSort

theorem case_empty : doubleSelectionSort [] = [] := by apply doubleSelectionSort_eq <;> decide

theorem case_single : doubleSelectionSort [5] = [5] := by apply doubleSelectionSort_eq <;> decide

theorem case_pair_reversed : doubleSelectionSort [2, 1] = [1, 2] := by apply doubleSelectionSort_eq <;> decide

theorem case_sorted_eight : doubleSelectionSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply doubleSelectionSort_eq <;> decide

theorem case_reversed_eight : doubleSelectionSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply doubleSelectionSort_eq <;> decide

theorem case_reference_twelve : doubleSelectionSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := by apply doubleSelectionSort_eq <;> decide

theorem case_ties : doubleSelectionSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := by apply doubleSelectionSort_eq <;> decide

theorem case_all_equal : doubleSelectionSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := by apply doubleSelectionSort_eq <;> decide

theorem case_turtle : doubleSelectionSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply doubleSelectionSort_eq <;> decide

theorem case_odd_seven : doubleSelectionSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7] := by apply doubleSelectionSort_eq <;> decide

theorem case_max_at_low_end : doubleSelectionSort [9, 1, 5, 3, 7] = [1, 3, 5, 7, 9] := by apply doubleSelectionSort_eq <;> decide

end DoubleSelectionSort
