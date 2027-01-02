import algorithms.«floyd-warshall».algorithm

/-!
# Floyd–Warshall, the matrices of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/floyd-warshall/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_alone`: onLists 1 1 [] = ([[0, 0, 0]], false)
- `case_no_edges`: onLists 2 2 [] = ([[0, 0, 0], [1, 1, 0]], false)
- `case_through_the_last_vertex`: onLists 3 3 [[0, 2, 4], [2, 1, -1], [0, 1, 9]] = ([[0, 0, 0], [0, 1, 3], [0, 2, 4], [1, 1, 0], [2, 1, -1], [2, 2, 0]], false)
- `case_one_way`: onLists 3 3 [[0, 1, 4], [1, 2, -1]] = ([[0, 0, 0], [0, 1, 4], [0, 2, 3], [1, 1, 0], [1, 2, -1], [2, 2, 0]], false)
- `case_parallel_edges_and_a_loop`: onLists 2 2 [[0, 1, 5], [0, 1, 2], [1, 1, 3]] = ([[0, 0, 0], [0, 1, 2], [1, 1, 0]], false)
- `case_zero_cycle`: onLists 3 3 [[0, 1, 2], [1, 2, -3], [2, 0, 1]] = ([[0, 0, 0], [0, 1, 2], [0, 2, -1], [1, 0, -2], [1, 1, 0], [1, 2, -3], [2, 0, 1], [2, 1, 3], [2, 2, 0]], false)
- `case_negative_loop`: onLists 2 0 [[0, 1, 1], [1, 1, -1]] = ([[0, 0, 0], [0, 1, 1], [1, 1, -1]], true)
- `case_negative_cycle`: onLists 3 2 [[0, 1, 1], [1, 2, -3], [2, 0, 1]] = ([[0, 0, 0], [0, 1, 1], [0, 2, -2], [1, 1, 0], [1, 2, -3], [2, 0, 1], [2, 1, 2], [2, 2, -1]], true)
- `case_five_vertices`: onLists 5 5 [[0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], [1, 4, 7], [2, 1, 4], [3, 0, 2], [3, 2, -5], [4, 3, 6]] = ([[0, 0, 0], [0, 1, 1], [0, 2, -3], [0, 3, 2], [0, 4, -4], [1, 0, 3], [1, 1, 0], [1, 2, -4], [1, 3, 1], [1, 4, -1], [2, 0, 7], [2, 1, 4], [2, 2, 0], [2, 3, 5], [2, 4, 3], [3, 0, 2], [3, 1, -1], [3, 2, -5], [3, 3, 0], [3, 4, -2], [4, 0, 8], [4, 1, 5], [4, 2, 1], [4, 3, 6], [4, 4, 0]], false)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.FloydWarshall

theorem case_alone : onLists 1 1 [] = ([[0, 0, 0]], false) := by decide +kernel

theorem case_no_edges : onLists 2 2 [] = ([[0, 0, 0], [1, 1, 0]], false) := by decide +kernel

theorem case_through_the_last_vertex : onLists 3 3 [[0, 2, 4], [2, 1, -1], [0, 1, 9]] = ([[0, 0, 0], [0, 1, 3], [0, 2, 4], [1, 1, 0], [2, 1, -1], [2, 2, 0]], false) := by decide +kernel

theorem case_one_way : onLists 3 3 [[0, 1, 4], [1, 2, -1]] = ([[0, 0, 0], [0, 1, 4], [0, 2, 3], [1, 1, 0], [1, 2, -1], [2, 2, 0]], false) := by decide +kernel

theorem case_parallel_edges_and_a_loop : onLists 2 2 [[0, 1, 5], [0, 1, 2], [1, 1, 3]] = ([[0, 0, 0], [0, 1, 2], [1, 1, 0]], false) := by decide +kernel

theorem case_zero_cycle : onLists 3 3 [[0, 1, 2], [1, 2, -3], [2, 0, 1]] = ([[0, 0, 0], [0, 1, 2], [0, 2, -1], [1, 0, -2], [1, 1, 0], [1, 2, -3], [2, 0, 1], [2, 1, 3], [2, 2, 0]], false) := by decide +kernel

theorem case_negative_loop : onLists 2 0 [[0, 1, 1], [1, 1, -1]] = ([[0, 0, 0], [0, 1, 1], [1, 1, -1]], true) := by decide +kernel

theorem case_negative_cycle : onLists 3 2 [[0, 1, 1], [1, 2, -3], [2, 0, 1]] = ([[0, 0, 0], [0, 1, 1], [0, 2, -2], [1, 1, 0], [1, 2, -3], [2, 0, 1], [2, 1, 2], [2, 2, -1]], true) := by decide +kernel

theorem case_five_vertices : onLists 5 5 [[0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], [1, 4, 7], [2, 1, 4], [3, 0, 2], [3, 2, -5], [4, 3, 6]] = ([[0, 0, 0], [0, 1, 1], [0, 2, -3], [0, 3, 2], [0, 4, -4], [1, 0, 3], [1, 1, 0], [1, 2, -4], [1, 3, 1], [1, 4, -1], [2, 0, 7], [2, 1, 4], [2, 2, 0], [2, 3, 5], [2, 4, 3], [3, 0, 2], [3, 1, -1], [3, 2, -5], [3, 3, 0], [3, 4, -2], [4, 0, 8], [4, 1, 5], [4, 2, 1], [4, 3, 6], [4, 4, 0]], false) := by decide +kernel

end Algoglyph.FloydWarshall
