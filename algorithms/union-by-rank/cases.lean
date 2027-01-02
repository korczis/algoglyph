import algorithms.«union-by-rank».algorithm

/-!
# Union by rank, the parents and ranks of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/union-by-rank/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_site`: onLists 1 [] = ([0], [0])
- `case_with_itself`: onLists 2 [[1, 1]] = ([0, 1], [0, 0])
- `case_one_connection`: onLists 2 [[0, 1]] = ([0, 0], [1, 0])
- `case_twice_the_same`: onLists 2 [[0, 1], [1, 0]] = ([0, 0], [1, 0])
- `case_chain`: onLists 6 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 5]] = ([0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0])
- `case_star`: onLists 5 [[0, 1], [0, 2], [0, 3], [0, 4]] = ([0, 0, 0, 0, 0], [1, 0, 0, 0, 0])
- `case_balanced_pairs`: onLists 8 [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [4, 6], [0, 4], [7, 3]] = ([0, 0, 0, 2, 0, 4, 4, 6], [3, 0, 1, 0, 2, 0, 1, 0])
- `case_small_under_large`: onLists 5 [[0, 1], [2, 0], [1, 3], [4, 3]] = ([0, 0, 0, 0, 0], [1, 0, 0, 0, 0])
- `case_two_sets_left`: onLists 6 [[0, 2], [2, 4], [1, 3], [3, 5], [0, 4]] = ([0, 1, 0, 1, 0, 1], [1, 1, 0, 0, 0, 0])
- `case_ten_sites`: onLists 10 [[4, 3], [3, 8], [6, 5], [9, 4], [2, 1], [8, 9], [5, 0], [7, 2], [6, 1], [1, 0], [6, 7]] = ([6, 2, 6, 4, 4, 6, 6, 2, 4, 4], [0, 0, 1, 0, 1, 0, 2, 0, 0, 0])

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.UnionByRank

theorem case_one_site : onLists 1 [] = ([0], [0]) := by decide +kernel

theorem case_with_itself : onLists 2 [[1, 1]] = ([0, 1], [0, 0]) := by decide +kernel

theorem case_one_connection : onLists 2 [[0, 1]] = ([0, 0], [1, 0]) := by decide +kernel

theorem case_twice_the_same : onLists 2 [[0, 1], [1, 0]] = ([0, 0], [1, 0]) := by decide +kernel

theorem case_chain : onLists 6 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 5]] = ([0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]) := by decide +kernel

theorem case_star : onLists 5 [[0, 1], [0, 2], [0, 3], [0, 4]] = ([0, 0, 0, 0, 0], [1, 0, 0, 0, 0]) := by decide +kernel

theorem case_balanced_pairs : onLists 8 [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [4, 6], [0, 4], [7, 3]] = ([0, 0, 0, 2, 0, 4, 4, 6], [3, 0, 1, 0, 2, 0, 1, 0]) := by decide +kernel

theorem case_small_under_large : onLists 5 [[0, 1], [2, 0], [1, 3], [4, 3]] = ([0, 0, 0, 0, 0], [1, 0, 0, 0, 0]) := by decide +kernel

theorem case_two_sets_left : onLists 6 [[0, 2], [2, 4], [1, 3], [3, 5], [0, 4]] = ([0, 1, 0, 1, 0, 1], [1, 1, 0, 0, 0, 0]) := by decide +kernel

theorem case_ten_sites : onLists 10 [[4, 3], [3, 8], [6, 5], [9, 4], [2, 1], [8, 9], [5, 0], [7, 2], [6, 1], [1, 0], [6, 7]] = ([6, 2, 6, 4, 4, 6, 6, 2, 4, 4], [0, 0, 1, 0, 1, 0, 2, 0, 0, 0]) := by decide +kernel

end Algoglyph.UnionByRank
