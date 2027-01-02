import algorithms.«gnome-sort».algorithm

/-!
# Gnome sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/gnome-sort/cases.json: never edited.
Each reference case is stated to Lean. `gnomeSort_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: gnomeSort [] = []
- `case_single`: gnomeSort [5] = [5]
- `case_pair_reversed`: gnomeSort [2, 1] = [1, 2]
- `case_sorted_eight`: gnomeSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: gnomeSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: gnomeSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: gnomeSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: gnomeSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: gnomeSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_new_minimum_twice`: gnomeSort [5, 4, 3] = [3, 4, 5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace GnomeSort

theorem case_empty : gnomeSort [] = [] := by apply gnomeSort_eq <;> decide

theorem case_single : gnomeSort [5] = [5] := by apply gnomeSort_eq <;> decide

theorem case_pair_reversed : gnomeSort [2, 1] = [1, 2] := by apply gnomeSort_eq <;> decide

theorem case_sorted_eight : gnomeSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply gnomeSort_eq <;> decide

theorem case_reversed_eight : gnomeSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply gnomeSort_eq <;> decide

theorem case_reference_twelve : gnomeSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := by apply gnomeSort_eq <;> decide

theorem case_ties : gnomeSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := by apply gnomeSort_eq <;> decide

theorem case_all_equal : gnomeSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := by apply gnomeSort_eq <;> decide

theorem case_turtle : gnomeSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply gnomeSort_eq <;> decide

theorem case_new_minimum_twice : gnomeSort [5, 4, 3] = [3, 4, 5] := by apply gnomeSort_eq <;> decide

end GnomeSort
