import algorithms.«articulation-points».algorithm

/-!
# Articulation points, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/articulation-points/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: cuts 1 (ConnectedComponents.edges []) = []
- `case_one_edge`: cuts 2 (ConnectedComponents.edges [[0, 1]]) = []
- `case_path_of_three`: cuts 3 (ConnectedComponents.edges [[0, 1], [1, 2]]) = [1]
- `case_triangle`: cuts 3 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0]]) = []
- `case_two_triangles_share_a_vertex`: cuts 5 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]]) = [2]
- `case_star_from_its_centre`: cuts 4 (ConnectedComponents.edges [[0, 1], [0, 2], [0, 3]]) = [0]
- `case_star_from_a_leaf`: cuts 4 (ConnectedComponents.edges [[0, 1], [0, 2], [0, 3]]) = [0]
- `case_loop_and_double_edge`: cuts 2 (ConnectedComponents.edges [[0, 0], [0, 1], [1, 0]]) = []
- `case_reference_graph`: cuts 10 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [2, 3, 5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace ArticulationPoints

theorem case_one_vertex : cuts 1 (ConnectedComponents.edges []) = [] := by decide

theorem case_one_edge : cuts 2 (ConnectedComponents.edges [[0, 1]]) = [] := by decide

theorem case_path_of_three : cuts 3 (ConnectedComponents.edges [[0, 1], [1, 2]]) = [1] := by decide

theorem case_triangle : cuts 3 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0]]) = [] := by decide

theorem case_two_triangles_share_a_vertex : cuts 5 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]]) = [2] := by decide

theorem case_star_from_its_centre : cuts 4 (ConnectedComponents.edges [[0, 1], [0, 2], [0, 3]]) = [0] := by decide

theorem case_star_from_a_leaf : cuts 4 (ConnectedComponents.edges [[0, 1], [0, 2], [0, 3]]) = [0] := by decide

theorem case_loop_and_double_edge : cuts 2 (ConnectedComponents.edges [[0, 0], [0, 1], [1, 0]]) = [] := by decide

theorem case_reference_graph : cuts 10 (ConnectedComponents.edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [2, 3, 5] := by decide

end ArticulationPoints
