import algorithms.«depth-first-search».algorithm

/-!
# Depth-first search, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/depth-first-search/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: answer 1 0 true (edges []) = ([0], [0], 0)
- `case_directed_path`: answer 3 0 true (edges [[0, 1], [1, 2]]) = ([0, 1, 2], [2, 1, 0], 0)
- `case_start_inside_a_path`: answer 3 1 true (edges [[0, 1], [1, 2]]) = ([2, 0, 1], [2, 1, 0], 0)
- `case_directed_ring`: answer 3 0 true (edges [[0, 1], [1, 2], [2, 0]]) = ([0, 1, 2], [2, 1, 0], 1)
- `case_undirected_ring`: answer 3 0 false (edges [[0, 1], [1, 2], [2, 0]]) = ([0, 1, 2], [2, 1, 0], 1)
- `case_undirected_double_edge`: answer 2 0 false (edges [[0, 1], [0, 1]]) = ([0, 1], [1, 0], 1)
- `case_loop`: answer 1 0 true (edges [[0, 0]]) = ([0], [0], 1)
- `case_edge_order_decides`: answer 3 0 true (edges [[0, 2], [0, 1]]) = ([0, 2, 1], [2, 1, 0], 0)
- `case_no_edges`: answer 3 2 false (edges []) = ([1, 2, 0], [1, 2, 0], 0)
- `case_reference_graph`: answer 8 0 true (edges [[0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5]]) = ([0, 1, 6, 2, 3, 4, 5, 7], [6, 4, 5, 3, 2, 1, 0, 7], 2)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace DepthFirstSearch

theorem case_one_vertex : answer 1 0 true (edges []) = ([0], [0], 0) := by decide

theorem case_directed_path : answer 3 0 true (edges [[0, 1], [1, 2]]) = ([0, 1, 2], [2, 1, 0], 0) := by decide

theorem case_start_inside_a_path : answer 3 1 true (edges [[0, 1], [1, 2]]) = ([2, 0, 1], [2, 1, 0], 0) := by decide

theorem case_directed_ring : answer 3 0 true (edges [[0, 1], [1, 2], [2, 0]]) = ([0, 1, 2], [2, 1, 0], 1) := by decide

theorem case_undirected_ring : answer 3 0 false (edges [[0, 1], [1, 2], [2, 0]]) = ([0, 1, 2], [2, 1, 0], 1) := by decide

theorem case_undirected_double_edge : answer 2 0 false (edges [[0, 1], [0, 1]]) = ([0, 1], [1, 0], 1) := by decide

theorem case_loop : answer 1 0 true (edges [[0, 0]]) = ([0], [0], 1) := by decide

theorem case_edge_order_decides : answer 3 0 true (edges [[0, 2], [0, 1]]) = ([0, 2, 1], [2, 1, 0], 0) := by decide

theorem case_no_edges : answer 3 2 false (edges []) = ([1, 2, 0], [1, 2, 0], 0) := by decide

theorem case_reference_graph : answer 8 0 true (edges [[0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5]]) = ([0, 1, 6, 2, 3, 4, 5, 7], [6, 4, 5, 3, 2, 1, 0, 7], 2) := by decide

end DepthFirstSearch
