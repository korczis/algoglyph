import algorithms.«cycle-sort».algorithm

/-!
# Cycle sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/cycle-sort/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: cycleSort [[]] = [[]]
- `case_single`: cycleSort [[5]] = [[5]]
- `case_pair_reversed`: cycleSort [[2, 1]] = [[1, 2]]
- `case_sorted_eight`: cycleSort [[1, 2, 3, 4, 5, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]]
- `case_reversed_eight`: cycleSort [[8, 7, 6, 5, 4, 3, 2, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8]]
- `case_reference_twelve`: cycleSort [[29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7]] = [[5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]]
- `case_ties`: cycleSort [[3, 1, 3, 2, 1, 3]] = [[1, 1, 2, 3, 3, 3]]
- `case_all_equal`: cycleSort [[4, 4, 4, 4, 4]] = [[4, 4, 4, 4, 4]]
- `case_turtle`: cycleSort [[2, 3, 4, 5, 6, 7, 8, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8]]
- `case_one_cycle`: cycleSort [[2, 3, 4, 5, 1]] = [[1, 2, 3, 4, 5]]
- `case_two_swaps`: cycleSort [[2, 1, 4, 3]] = [[1, 2, 3, 4]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace CycleSort

theorem case_empty : cycleSort [[]] = [[]] := by apply cycleSort_eq <;> decide

theorem case_single : cycleSort [[5]] = [[5]] := by apply cycleSort_eq <;> decide

theorem case_pair_reversed : cycleSort [[2, 1]] = [[1, 2]] := by apply cycleSort_eq <;> decide

theorem case_sorted_eight : cycleSort [[1, 2, 3, 4, 5, 6, 7, 8]] = [[1, 2, 3, 4, 5, 6, 7, 8]] := by apply cycleSort_eq <;> decide

theorem case_reversed_eight : cycleSort [[8, 7, 6, 5, 4, 3, 2, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8]] := by apply cycleSort_eq <;> decide

theorem case_reference_twelve : cycleSort [[29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7]] = [[5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]] := by apply cycleSort_eq <;> decide

theorem case_ties : cycleSort [[3, 1, 3, 2, 1, 3]] = [[1, 1, 2, 3, 3, 3]] := by apply cycleSort_eq <;> decide

theorem case_all_equal : cycleSort [[4, 4, 4, 4, 4]] = [[4, 4, 4, 4, 4]] := by apply cycleSort_eq <;> decide

theorem case_turtle : cycleSort [[2, 3, 4, 5, 6, 7, 8, 1]] = [[1, 2, 3, 4, 5, 6, 7, 8]] := by apply cycleSort_eq <;> decide

theorem case_one_cycle : cycleSort [[2, 3, 4, 5, 1]] = [[1, 2, 3, 4, 5]] := by apply cycleSort_eq <;> decide

theorem case_two_swaps : cycleSort [[2, 1, 4, 3]] = [[1, 2, 3, 4]] := by apply cycleSort_eq <;> decide

end CycleSort
