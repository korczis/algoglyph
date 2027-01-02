import algorithms.«bridges».algorithm

/-!
# Bridges, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bridges/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: bridges (ConnectedComponents.edges []) = []
- `case_one_edge`: bridges (ConnectedComponents.edges [[0, 1]]) = [0]
- `case_triangle`: bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0]]) = []
- `case_double_edge_then_bridge`: bridges (ConnectedComponents.edges [[0, 1], [1, 0], [1, 2]]) = [2]
- `case_loop_beside_a_bridge`: bridges (ConnectedComponents.edges [[0, 0], [0, 1]]) = [1]
- `case_path`: bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 3]]) = [0, 1, 2]
- `case_two_triangles`: bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]]) = [3]
- `case_start_in_the_second_piece`: bridges (ConnectedComponents.edges [[0, 1], [2, 3], [3, 4], [4, 2]]) = [0]
- `case_reference_graph`: bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [3, 7, 8]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Bridges

theorem case_one_vertex : bridges (ConnectedComponents.edges []) = [] := by decide

theorem case_one_edge : bridges (ConnectedComponents.edges [[0, 1]]) = [0] := by decide

theorem case_triangle : bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0]]) = [] := by decide

theorem case_double_edge_then_bridge : bridges (ConnectedComponents.edges [[0, 1], [1, 0], [1, 2]]) = [2] := by decide

theorem case_loop_beside_a_bridge : bridges (ConnectedComponents.edges [[0, 0], [0, 1]]) = [1] := by decide

theorem case_path : bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 3]]) = [0, 1, 2] := by decide

theorem case_two_triangles : bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]]) = [3] := by decide

theorem case_start_in_the_second_piece : bridges (ConnectedComponents.edges [[0, 1], [2, 3], [3, 4], [4, 2]]) = [0] := by decide

theorem case_reference_graph : bridges (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [3, 7, 8] := by decide

end Bridges
