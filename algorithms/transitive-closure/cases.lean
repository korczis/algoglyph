import algorithms.«transitive-closure».algorithm

/-!
# Transitive closure, the lists of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/transitive-closure/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: onLists 1 [] = [[0]]
- `case_no_edges`: onLists 3 [] = [[0], [1], [2]]
- `case_own_edge`: onLists 2 [[1, 1]] = [[0], [1]]
- `case_repeated_edge`: onLists 2 [[0, 1], [0, 1]] = [[0, 1], [1]]
- `case_path_forward`: onLists 4 [[0, 1], [1, 2], [2, 3]] = [[0, 1, 2, 3], [1, 2, 3], [2, 3], [3]]
- `case_stops_against_the_order`: onLists 5 [[0, 3], [3, 2], [2, 1], [1, 4]] = [[0, 1, 2, 3, 4], [1, 4], [1, 2, 4], [1, 2, 3, 4], [4]]
- `case_cycle`: onLists 4 [[0, 2], [2, 1], [1, 3], [3, 0]] = [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3]]
- `case_two_components`: onLists 5 [[0, 1], [1, 0], [2, 3], [3, 4]] = [[0, 1], [0, 1], [2, 3, 4], [3, 4], [4]]
- `case_diamond`: onLists 4 [[0, 1], [0, 2], [1, 3], [2, 3]] = [[0, 1, 2, 3], [1, 3], [2, 3], [3]]
- `case_six_vertices`: onLists 6 [[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]] = [[0, 1, 3, 5], [1, 3, 5], [0, 1, 2, 3, 5], [1, 3, 5], [4], [1, 3, 5]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.TransitiveClosure

theorem case_one_vertex : onLists 1 [] = [[0]] := by decide +kernel

theorem case_no_edges : onLists 3 [] = [[0], [1], [2]] := by decide +kernel

theorem case_own_edge : onLists 2 [[1, 1]] = [[0], [1]] := by decide +kernel

theorem case_repeated_edge : onLists 2 [[0, 1], [0, 1]] = [[0, 1], [1]] := by decide +kernel

theorem case_path_forward : onLists 4 [[0, 1], [1, 2], [2, 3]] = [[0, 1, 2, 3], [1, 2, 3], [2, 3], [3]] := by decide +kernel

theorem case_stops_against_the_order : onLists 5 [[0, 3], [3, 2], [2, 1], [1, 4]] = [[0, 1, 2, 3, 4], [1, 4], [1, 2, 4], [1, 2, 3, 4], [4]] := by decide +kernel

theorem case_cycle : onLists 4 [[0, 2], [2, 1], [1, 3], [3, 0]] = [[0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 3]] := by decide +kernel

theorem case_two_components : onLists 5 [[0, 1], [1, 0], [2, 3], [3, 4]] = [[0, 1], [0, 1], [2, 3, 4], [3, 4], [4]] := by decide +kernel

theorem case_diamond : onLists 4 [[0, 1], [0, 2], [1, 3], [2, 3]] = [[0, 1, 2, 3], [1, 3], [2, 3], [3]] := by decide +kernel

theorem case_six_vertices : onLists 6 [[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]] = [[0, 1, 3, 5], [1, 3, 5], [0, 1, 2, 3, 5], [1, 3, 5], [4], [1, 3, 5]] := by decide +kernel

end Algoglyph.TransitiveClosure
