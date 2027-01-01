import algorithms.«dag-shortest-paths».algorithm

/-!
# Shortest paths in a DAG, the distances of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/dag-shortest-paths/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: onLists 1 0 [0] [] = ([[0, 0]], true)
- `case_nothing_reached`: onLists 3 2 [0, 1, 2] [[0, 1, 4], [1, 2, -1]] = ([[2, 0]], true)
- `case_negative_detour`: onLists 3 0 [0, 2, 1] [[0, 1, 4], [0, 2, 5], [2, 1, -3]] = ([[0, 0], [1, 2], [2, 5]], true)
- `case_parallel_edges`: onLists 2 0 [0, 1] [[0, 1, 3], [0, 1, -2], [0, 1, 1]] = ([[0, 0], [1, -2]], true)
- `case_tie`: onLists 4 0 [0, 1, 2, 3] [[0, 1, 1], [0, 2, 2], [1, 3, 2], [2, 3, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true)
- `case_numbers_against_the_order`: onLists 4 3 [3, 2, 1, 0] [[3, 2, 1], [2, 1, 1], [1, 0, 1]] = ([[0, 3], [1, 2], [2, 1], [3, 0]], true)
- `case_zero_weights`: onLists 3 0 [0, 1, 2] [[0, 1, 0], [1, 2, 0]] = ([[0, 0], [1, 0], [2, 0]], true)
- `case_heaviest_weights`: onLists 3 0 [0, 1, 2] [[0, 1, 1000000], [1, 2, -1000000]] = ([[0, 0], [1, 1000000], [2, 0]], true)
- `case_source_in_the_middle`: onLists 4 1 [0, 1, 2, 3] [[0, 1, 1], [1, 2, 2], [0, 2, -9], [2, 3, 3]] = ([[1, 0], [2, 2], [3, 5]], true)
- `case_seven_vertices`: onLists 7 1 [0, 1, 2, 4, 6, 3, 5] [[1, 4, 5], [1, 2, 3], [2, 4, -4], [2, 6, 7], [4, 3, 2], [6, 3, -6], [3, 5, 1], [4, 5, 9], [0, 2, 1]] = ([[1, 0], [2, 3], [3, 1], [4, -1], [5, 2], [6, 10]], true)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DagShortestPaths

theorem case_one_vertex : onLists 1 0 [0] [] = ([[0, 0]], true) := by decide +kernel

theorem case_nothing_reached : onLists 3 2 [0, 1, 2] [[0, 1, 4], [1, 2, -1]] = ([[2, 0]], true) := by decide +kernel

theorem case_negative_detour : onLists 3 0 [0, 2, 1] [[0, 1, 4], [0, 2, 5], [2, 1, -3]] = ([[0, 0], [1, 2], [2, 5]], true) := by decide +kernel

theorem case_parallel_edges : onLists 2 0 [0, 1] [[0, 1, 3], [0, 1, -2], [0, 1, 1]] = ([[0, 0], [1, -2]], true) := by decide +kernel

theorem case_tie : onLists 4 0 [0, 1, 2, 3] [[0, 1, 1], [0, 2, 2], [1, 3, 2], [2, 3, 1]] = ([[0, 0], [1, 1], [2, 2], [3, 3]], true) := by decide +kernel

theorem case_numbers_against_the_order : onLists 4 3 [3, 2, 1, 0] [[3, 2, 1], [2, 1, 1], [1, 0, 1]] = ([[0, 3], [1, 2], [2, 1], [3, 0]], true) := by decide +kernel

theorem case_zero_weights : onLists 3 0 [0, 1, 2] [[0, 1, 0], [1, 2, 0]] = ([[0, 0], [1, 0], [2, 0]], true) := by decide +kernel

theorem case_heaviest_weights : onLists 3 0 [0, 1, 2] [[0, 1, 1000000], [1, 2, -1000000]] = ([[0, 0], [1, 1000000], [2, 0]], true) := by decide +kernel

theorem case_source_in_the_middle : onLists 4 1 [0, 1, 2, 3] [[0, 1, 1], [1, 2, 2], [0, 2, -9], [2, 3, 3]] = ([[1, 0], [2, 2], [3, 5]], true) := by decide +kernel

theorem case_seven_vertices : onLists 7 1 [0, 1, 2, 4, 6, 3, 5] [[1, 4, 5], [1, 2, 3], [2, 4, -4], [2, 6, 7], [4, 3, 2], [6, 3, -6], [3, 5, 1], [4, 5, 9], [0, 2, 1]] = ([[1, 0], [2, 3], [3, 1], [4, -1], [5, 2], [6, 10]], true) := by decide +kernel

end Algoglyph.DagShortestPaths
