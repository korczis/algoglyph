import algorithms.«counting-sort».algorithm

/-!
# Key-indexed counting, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/counting-sort/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: csort 1 [[]] = [[]]
- `case_single`: csort 4 [[3]] = [[3]]
- `case_reference_request`: csort 6 [[3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3]] = [[0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5]]
- `case_range_one`: csort 1 [[0, 0, 0, 0, 0]] = [[0, 0, 0, 0, 0]]
- `case_reversed`: csort 8 [[7, 6, 5, 4, 3, 2, 1, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7]]
- `case_equal_keys_keep_order`: csort 3 [[2, 1, 2, 0, 1, 2, 0, 1, 2]] = [[0, 0, 1, 1, 1, 2, 2, 2, 2]]
- `case_sparse_wide_range`: csort 1024 [[1023, 0, 1023, 512]] = [[0, 512, 1023, 1023]]
- `case_seeded_forty_eight`: csort 10 [[7, 8, 1, 0, 3, 8, 3, 6, 3, 4, 3, 4, 7, 2, 9, 0, 1, 4, 1, 8, 7, 8, 1, 4, 1, 8, 5, 0, 3, 0, 9, 4, 5, 8, 3, 0, 5, 0, 1, 4, 3, 6, 1, 0, 9, 2, 5, 6]] = [[0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CountingSort

theorem case_empty : csort 1 [[]] = [[]] := by decide +kernel

theorem case_single : csort 4 [[3]] = [[3]] := by decide +kernel

theorem case_reference_request : csort 6 [[3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3]] = [[0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5]] := by decide +kernel

theorem case_range_one : csort 1 [[0, 0, 0, 0, 0]] = [[0, 0, 0, 0, 0]] := by decide +kernel

theorem case_reversed : csort 8 [[7, 6, 5, 4, 3, 2, 1, 0]] = [[0, 1, 2, 3, 4, 5, 6, 7]] := by decide +kernel

theorem case_equal_keys_keep_order : csort 3 [[2, 1, 2, 0, 1, 2, 0, 1, 2]] = [[0, 0, 1, 1, 1, 2, 2, 2, 2]] := by decide +kernel

theorem case_sparse_wide_range : csort 1024 [[1023, 0, 1023, 512]] = [[0, 512, 1023, 1023]] := by decide +kernel

theorem case_seeded_forty_eight : csort 10 [[7, 8, 1, 0, 3, 8, 3, 6, 3, 4, 3, 4, 7, 2, 9, 0, 1, 4, 1, 8, 7, 8, 1, 4, 1, 8, 5, 0, 3, 0, 9, 4, 5, 8, 3, 0, 5, 0, 1, 4, 3, 6, 1, 0, 9, 2, 5, 6]] = [[0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9]] := by decide +kernel

end Algoglyph.CountingSort
