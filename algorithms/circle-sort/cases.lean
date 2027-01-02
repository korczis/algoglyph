import algorithms.«circle-sort».algorithm

/-!
# Circle sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/circle-sort/cases.json: never edited.
Each reference case is stated to Lean. `circleSort_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: circleSort [] = []
- `case_single`: circleSort [5] = [5]
- `case_pair_reversed`: circleSort [2, 1] = [1, 2]
- `case_sorted_eight`: circleSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: circleSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: circleSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: circleSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: circleSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: circleSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_odd_seven`: circleSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7]
- `case_shuffled_sixteen`: circleSort [15, 3, 9, 0, 12, 6, 14, 1, 8, 11, 2, 13, 5, 10, 4, 7] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace CircleSort

theorem case_empty : circleSort [] = [] := circleSort_eq (by decide +kernel)

theorem case_single : circleSort [5] = [5] := circleSort_eq (by decide +kernel)

theorem case_pair_reversed : circleSort [2, 1] = [1, 2] := circleSort_eq (by decide +kernel)

theorem case_sorted_eight : circleSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := circleSort_eq (by decide +kernel)

theorem case_reversed_eight : circleSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := circleSort_eq (by decide +kernel)

theorem case_reference_twelve : circleSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := circleSort_eq (by decide +kernel)

theorem case_ties : circleSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := circleSort_eq (by decide +kernel)

theorem case_all_equal : circleSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := circleSort_eq (by decide +kernel)

theorem case_turtle : circleSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := circleSort_eq (by decide +kernel)

theorem case_odd_seven : circleSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7] := circleSort_eq (by decide +kernel)

theorem case_shuffled_sixteen : circleSort [15, 3, 9, 0, 12, 6, 14, 1, 8, 11, 2, 13, 5, 10, 4, 7] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] := circleSort_eq (by decide +kernel)

end CircleSort
