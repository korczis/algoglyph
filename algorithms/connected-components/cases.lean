import algorithms.«connected-components».algorithm

/-!
# Connected components, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/connected-components/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: components 1 (edges []) = [0] ∧ sizes 1 (edges []) = [1]
- `case_no_edges`: components 3 (edges []) = [0, 1, 2] ∧ sizes 3 (edges []) = [1, 1, 1]
- `case_edge_listed_backwards`: components 3 (edges [[2, 0]]) = [0, 1, 0] ∧ sizes 3 (edges [[2, 0]]) = [2, 1]
- `case_loop_and_double_edge`: components 2 (edges [[0, 0], [0, 1], [1, 0]]) = [0, 0] ∧ sizes 2 (edges [[0, 0], [0, 1], [1, 0]]) = [2]
- `case_joined_late`: components 4 (edges [[0, 3], [1, 2], [2, 3]]) = [0, 0, 0, 0] ∧ sizes 4 (edges [[0, 3], [1, 2], [2, 3]]) = [4]
- `case_interleaved_pieces`: components 6 (edges [[0, 2], [1, 3], [2, 4], [3, 5]]) = [0, 1, 0, 1, 0, 1] ∧ sizes 6 (edges [[0, 2], [1, 3], [2, 4], [3, 5]]) = [3, 3]
- `case_largest_not_first`: components 5 (edges [[1, 2], [2, 3], [3, 4]]) = [0, 1, 1, 1, 1] ∧ sizes 5 (edges [[1, 2], [2, 3], [3, 4]]) = [1, 4]
- `case_reference_graph`: components 10 (edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [0, 0, 0, 0, 0, 0, 0, 1, 1, 2] ∧ sizes 10 (edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [7, 2, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace ConnectedComponents

theorem case_one_vertex : components 1 (edges []) = [0] ∧ sizes 1 (edges []) = [1] := by decide

theorem case_no_edges : components 3 (edges []) = [0, 1, 2] ∧ sizes 3 (edges []) = [1, 1, 1] := by decide

theorem case_edge_listed_backwards : components 3 (edges [[2, 0]]) = [0, 1, 0] ∧ sizes 3 (edges [[2, 0]]) = [2, 1] := by decide

theorem case_loop_and_double_edge : components 2 (edges [[0, 0], [0, 1], [1, 0]]) = [0, 0] ∧ sizes 2 (edges [[0, 0], [0, 1], [1, 0]]) = [2] := by decide

theorem case_joined_late : components 4 (edges [[0, 3], [1, 2], [2, 3]]) = [0, 0, 0, 0] ∧ sizes 4 (edges [[0, 3], [1, 2], [2, 3]]) = [4] := by decide

theorem case_interleaved_pieces : components 6 (edges [[0, 2], [1, 3], [2, 4], [3, 5]]) = [0, 1, 0, 1, 0, 1] ∧ sizes 6 (edges [[0, 2], [1, 3], [2, 4], [3, 5]]) = [3, 3] := by decide

theorem case_largest_not_first : components 5 (edges [[1, 2], [2, 3], [3, 4]]) = [0, 1, 1, 1, 1] ∧ sizes 5 (edges [[1, 2], [2, 3], [3, 4]]) = [1, 4] := by decide

theorem case_reference_graph : components 10 (edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [0, 0, 0, 0, 0, 0, 0, 1, 1, 2] ∧ sizes 10 (edges [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8]]) = [7, 2, 1] := by decide

end ConnectedComponents
