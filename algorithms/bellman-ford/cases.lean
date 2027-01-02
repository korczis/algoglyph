import algorithms.«bellman-ford».algorithm

/-!
# Bellman–Ford, the distances of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bellman-ford/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_alone`: onLists 1 0 [] = ([[0, 0]], true)
- `case_worst_order`: onLists 4 0 [[2, 3, 1], [1, 2, 1], [0, 1, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true)
- `case_best_order`: onLists 4 0 [[0, 1, 1], [1, 2, 1], [2, 3, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true)
- `case_detour_pays`: onLists 3 0 [[0, 1, 4], [0, 2, 5], [2, 1, -3]] = ([[0, 0], [1, 2], [2, 5]], true)
- `case_out_of_reach`: onLists 3 0 [[0, 1, 4], [2, 1, 1]] = ([[0, 0], [1, 4]], true)
- `case_parallel_edges_and_a_loop`: onLists 2 0 [[0, 1, 5], [0, 1, -2], [1, 1, 0]] = ([[0, 0], [1, -2]], true)
- `case_zero_cycle`: onLists 3 1 [[0, 1, 2], [1, 2, -3], [2, 0, 1]] = ([[0, -2], [1, 0], [2, -3]], true)
- `case_negative_loop`: onLists 2 0 [[0, 1, 1], [1, 1, -1]] = ([[0, 0], [1, -1]], false)
- `case_negative_cycle`: onLists 4 0 [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 1, -3]] = ([[0, 0], [1, -3], [2, -1], [3, 0]], false)
- `case_negative_cycle_out_of_reach`: onLists 4 0 [[0, 1, 2], [2, 3, 1], [3, 2, -5]] = ([[0, 0], [1, 2]], true)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BellmanFord

theorem case_alone : onLists 1 0 [] = ([[0, 0]], true) := by decide +kernel

theorem case_worst_order : onLists 4 0 [[2, 3, 1], [1, 2, 1], [0, 1, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true) := by decide +kernel

theorem case_best_order : onLists 4 0 [[0, 1, 1], [1, 2, 1], [2, 3, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true) := by decide +kernel

theorem case_detour_pays : onLists 3 0 [[0, 1, 4], [0, 2, 5], [2, 1, -3]] = ([[0, 0], [1, 2], [2, 5]], true) := by decide +kernel

theorem case_out_of_reach : onLists 3 0 [[0, 1, 4], [2, 1, 1]] = ([[0, 0], [1, 4]], true) := by decide +kernel

theorem case_parallel_edges_and_a_loop : onLists 2 0 [[0, 1, 5], [0, 1, -2], [1, 1, 0]] = ([[0, 0], [1, -2]], true) := by decide +kernel

theorem case_zero_cycle : onLists 3 1 [[0, 1, 2], [1, 2, -3], [2, 0, 1]] = ([[0, -2], [1, 0], [2, -3]], true) := by decide +kernel

theorem case_negative_loop : onLists 2 0 [[0, 1, 1], [1, 1, -1]] = ([[0, 0], [1, -1]], false) := by decide +kernel

theorem case_negative_cycle : onLists 4 0 [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 1, -3]] = ([[0, 0], [1, -3], [2, -1], [3, 0]], false) := by decide +kernel

theorem case_negative_cycle_out_of_reach : onLists 4 0 [[0, 1, 2], [2, 3, 1], [3, 2, -5]] = ([[0, 0], [1, 2]], true) := by decide +kernel

end Algoglyph.BellmanFord
