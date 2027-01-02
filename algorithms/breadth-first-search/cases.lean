import algorithms.«breadth-first-search».algorithm

/-!
# Breadth-first search on a grid, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/breadth-first-search/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_start_is_goal`: cost (grid 1 1 []) (cell [0, 0]) (cell [0, 0]) = 0
- `case_corridor`: cost (grid 4 1 []) (cell [0, 0]) (cell [3, 0]) = 3
- `case_walled_off`: cost (grid 3 1 [[1, 0]]) (cell [0, 0]) (cell [2, 0]) = -1
- `case_right_before_down`: cost (grid 2 2 []) (cell [0, 0]) (cell [1, 1]) = 2
- `case_left_before_up`: cost (grid 2 2 []) (cell [1, 1]) (cell [0, 0]) = 2
- `case_detour`: cost (grid 3 3 [[1, 0], [1, 1]]) (cell [0, 0]) (cell [2, 0]) = 6
- `case_wall_listed_twice`: cost (grid 3 2 [[1, 0], [1, 0]]) (cell [0, 0]) (cell [2, 0]) = 4
- `case_round_the_wall`: cost (grid 5 4 [[2, 0], [2, 1], [2, 2]]) (cell [0, 0]) (cell [4, 0]) = 10

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace BreadthFirstSearch

theorem case_start_is_goal : cost (grid 1 1 []) (cell [0, 0]) (cell [0, 0]) = 0 := by decide

theorem case_corridor : cost (grid 4 1 []) (cell [0, 0]) (cell [3, 0]) = 3 := by decide

theorem case_walled_off : cost (grid 3 1 [[1, 0]]) (cell [0, 0]) (cell [2, 0]) = -1 := by decide

theorem case_right_before_down : cost (grid 2 2 []) (cell [0, 0]) (cell [1, 1]) = 2 := by decide

theorem case_left_before_up : cost (grid 2 2 []) (cell [1, 1]) (cell [0, 0]) = 2 := by decide

theorem case_detour : cost (grid 3 3 [[1, 0], [1, 1]]) (cell [0, 0]) (cell [2, 0]) = 6 := by decide

theorem case_wall_listed_twice : cost (grid 3 2 [[1, 0], [1, 0]]) (cell [0, 0]) (cell [2, 0]) = 4 := by decide

theorem case_round_the_wall : cost (grid 5 4 [[2, 0], [2, 1], [2, 2]]) (cell [0, 0]) (cell [4, 0]) = 10 := by decide

end BreadthFirstSearch
