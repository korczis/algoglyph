import algorithms.«euler-tour».algorithm

/-!
# Euler tour, the odd vertices of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/euler-tour/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: total 1 (fun v => deg (pairs []) v % 2) = 0
- `case_triangle`: total 3 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0]]) v % 2) = 0
- `case_spliced_cycles`: total 7 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [4, 5], [5, 6], [6, 4]]) v % 2) = 0
- `case_open_path`: total 3 (fun v => deg (pairs [[0, 1], [1, 2]]) v % 2) = 2
- `case_open_path_from_the_middle`: total 3 (fun v => deg (pairs [[0, 1], [1, 2]]) v % 2) = 2
- `case_four_odd`: total 4 (fun v => deg (pairs [[0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [1, 3], [2, 3]]) v % 2) = 4
- `case_loop_and_double_edge`: total 2 (fun v => deg (pairs [[0, 0], [0, 1], [1, 0]]) v % 2) = 0
- `case_another_piece`: total 5 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0], [3, 4]]) v % 2) = 2

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace EulerTour

theorem case_one_vertex : total 1 (fun v => deg (pairs []) v % 2) = 0 := by decide +kernel

theorem case_triangle : total 3 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0]]) v % 2) = 0 := by decide +kernel

theorem case_spliced_cycles : total 7 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [4, 5], [5, 6], [6, 4]]) v % 2) = 0 := by decide +kernel

theorem case_open_path : total 3 (fun v => deg (pairs [[0, 1], [1, 2]]) v % 2) = 2 := by decide +kernel

theorem case_open_path_from_the_middle : total 3 (fun v => deg (pairs [[0, 1], [1, 2]]) v % 2) = 2 := by decide +kernel

theorem case_four_odd : total 4 (fun v => deg (pairs [[0, 1], [0, 1], [0, 2], [0, 2], [0, 3], [1, 3], [2, 3]]) v % 2) = 4 := by decide +kernel

theorem case_loop_and_double_edge : total 2 (fun v => deg (pairs [[0, 0], [0, 1], [1, 0]]) v % 2) = 0 := by decide +kernel

theorem case_another_piece : total 5 (fun v => deg (pairs [[0, 1], [1, 2], [2, 0], [3, 4]]) v % 2) = 2 := by decide +kernel

end EulerTour
