import algorithms.«quicksort».algorithm

/-!
# Quicksort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/quicksort/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: quicksort [] = []
- `case_single`: quicksort [5] = [5]
- `case_sorted_eight`: quicksort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_six`: quicksort [6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6]
- `case_duplicates`: quicksort [3, 1, 3, 2, 3, 1, 2, 3] = [1, 1, 2, 2, 3, 3, 3, 3]
- `case_negatives`: quicksort [0, -5, 7, -5, 12, -1] = [-5, -5, -1, 0, 7, 12]
- `case_reference_example`: quicksort [44, 75, 23, 43, 55, 12, 64, 77, 33, 18, 61, 50] = [12, 18, 23, 33, 43, 44, 50, 55, 61, 64, 75, 77]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Quicksort

theorem case_empty : quicksort [] = [] := by decide +kernel

theorem case_single : quicksort [5] = [5] := by decide +kernel

theorem case_sorted_eight : quicksort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by decide +kernel

theorem case_reversed_six : quicksort [6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6] := by decide +kernel

theorem case_duplicates : quicksort [3, 1, 3, 2, 3, 1, 2, 3] = [1, 1, 2, 2, 3, 3, 3, 3] := by decide +kernel

theorem case_negatives : quicksort [0, -5, 7, -5, 12, -1] = [-5, -5, -1, 0, 7, 12] := by decide +kernel

theorem case_reference_example : quicksort [44, 75, 23, 43, 55, 12, 64, 77, 33, 18, 61, 50] = [12, 18, 23, 33, 43, 44, 50, 55, 61, 64, 75, 77] := by decide +kernel

end Algoglyph.Quicksort
