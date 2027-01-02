import algorithms.«kosaraju-scc».algorithm

/-!
# Kosaraju, the components of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/kosaraju-scc/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: onLists 1 [] [0] = [[0]]
- `case_own_edge`: onLists 1 [[0, 0]] [0] = [[0]]
- `case_two_apart`: onLists 2 [] [0, 1] = [[1], [0]]
- `case_one_way`: onLists 2 [[0, 1]] [0, 1] = [[1], [0]]
- `case_both_ways`: onLists 2 [[0, 1], [1, 0]] [1, 0] = [[0, 1]]
- `case_ring`: onLists 4 [[0, 1], [1, 2], [2, 3], [3, 0]] [1, 2, 3, 0] = [[0, 1, 2, 3]]
- `case_ring_with_a_tail`: onLists 4 [[0, 1], [1, 2], [2, 0], [2, 3]] [1, 2, 0, 3] = [[3], [0, 1, 2]]
- `case_two_rings`: onLists 4 [[0, 1], [1, 0], [2, 3], [3, 2], [1, 2]] [1, 0, 3, 2] = [[2, 3], [0, 1]]
- `case_repeated_edge`: onLists 2 [[0, 1], [0, 1], [1, 0]] [1, 0] = [[0, 1]]
- `case_acyclic`: onLists 4 [[0, 1], [0, 2], [1, 3], [2, 3]] [0, 1, 2, 3] = [[3], [2], [1], [0]]
- `case_nine_vertices`: onLists 9 [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 3], [5, 4], [5, 6], [6, 7], [7, 5], [1, 6], [8, 8]] [1, 2, 0, 6, 7, 5, 4, 3, 8] = [[8], [3, 4], [5, 6, 7], [0, 1, 2]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.KosarajuScc

theorem case_one_vertex : onLists 1 [] [0] = [[0]] := by decide +kernel

theorem case_own_edge : onLists 1 [[0, 0]] [0] = [[0]] := by decide +kernel

theorem case_two_apart : onLists 2 [] [0, 1] = [[1], [0]] := by decide +kernel

theorem case_one_way : onLists 2 [[0, 1]] [0, 1] = [[1], [0]] := by decide +kernel

theorem case_both_ways : onLists 2 [[0, 1], [1, 0]] [1, 0] = [[0, 1]] := by decide +kernel

theorem case_ring : onLists 4 [[0, 1], [1, 2], [2, 3], [3, 0]] [1, 2, 3, 0] = [[0, 1, 2, 3]] := by decide +kernel

theorem case_ring_with_a_tail : onLists 4 [[0, 1], [1, 2], [2, 0], [2, 3]] [1, 2, 0, 3] = [[3], [0, 1, 2]] := by decide +kernel

theorem case_two_rings : onLists 4 [[0, 1], [1, 0], [2, 3], [3, 2], [1, 2]] [1, 0, 3, 2] = [[2, 3], [0, 1]] := by decide +kernel

theorem case_repeated_edge : onLists 2 [[0, 1], [0, 1], [1, 0]] [1, 0] = [[0, 1]] := by decide +kernel

theorem case_acyclic : onLists 4 [[0, 1], [0, 2], [1, 3], [2, 3]] [0, 1, 2, 3] = [[3], [2], [1], [0]] := by decide +kernel

theorem case_nine_vertices : onLists 9 [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 3], [5, 4], [5, 6], [6, 7], [7, 5], [1, 6], [8, 8]] [1, 2, 0, 6, 7, 5, 4, 3, 8] = [[8], [3, 4], [5, 6, 7], [0, 1, 2]] := by decide +kernel

end Algoglyph.KosarajuScc
