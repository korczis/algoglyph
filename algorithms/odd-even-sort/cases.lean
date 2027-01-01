import algorithms.«odd-even-sort».algorithm

/-!
# Odd-even transposition sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/odd-even-sort/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: oddEvenSort [] = []
- `case_single`: oddEvenSort [5] = [5]
- `case_pair_reversed`: oddEvenSort [2, 1] = [1, 2]
- `case_sorted_eight`: oddEvenSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: oddEvenSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: oddEvenSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: oddEvenSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: oddEvenSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: oddEvenSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_odd_seven`: oddEvenSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace OddEvenSort

theorem case_empty : oddEvenSort [] = [] := by decide +kernel

theorem case_single : oddEvenSort [5] = [5] := by decide +kernel

theorem case_pair_reversed : oddEvenSort [2, 1] = [1, 2] := by decide +kernel

theorem case_sorted_eight : oddEvenSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by decide +kernel

theorem case_reversed_eight : oddEvenSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by decide +kernel

theorem case_reference_twelve : oddEvenSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := by decide +kernel

theorem case_ties : oddEvenSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := by decide +kernel

theorem case_all_equal : oddEvenSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := by decide +kernel

theorem case_turtle : oddEvenSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by decide +kernel

theorem case_odd_seven : oddEvenSort [7, 3, 6, 1, 5, 2, 4] = [1, 2, 3, 4, 5, 6, 7] := by decide +kernel

end OddEvenSort
