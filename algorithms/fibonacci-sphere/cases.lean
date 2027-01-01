import algorithms.«fibonacci-sphere».algorithm

/-!
# Fibonacci sphere layout, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/fibonacci-sphere/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: (order 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]], searches 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]], examined 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]]) = ([0, 1, 3, 4, 2, 5, 6, 7, 8, 9, 10, 11], 2, 26)
- `case_two_points`: (order 2 0 [[0, 1]], searches 2 0 [[0, 1]], examined 2 0 [[0, 1]]) = ([0, 1], 1, 2)
- `case_start_in_the_middle`: (order 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], searches 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], examined 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) = ([3, 2, 4, 1, 5, 0, 6], 1, 12)
- `case_path_from_its_end`: (order 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], searches 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], examined 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) = ([0, 1, 2, 3, 4, 5, 6], 1, 12)
- `case_rows_decide_ties`: (order 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]], searches 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]], examined 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]]) = ([0, 5, 4, 3, 2, 1], 1, 10)
- `case_pieces_from_the_smallest`: (order 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]], searches 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]], examined 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]]) = ([6, 5, 4, 0, 1, 2, 3], 3, 8)
- `case_vertex_without_an_edge`: (order 4 1 [[1, 3], [3, 0]], searches 4 1 [[1, 3], [3, 0]], examined 4 1 [[1, 3], [3, 0]]) = ([1, 3, 0, 2], 2, 4)
- `case_every_pair_an_edge`: (order 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], searches 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], examined 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]) = ([2, 0, 1, 3, 4], 1, 20)
- `case_loop_and_double_edge`: (order 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]], searches 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]], examined 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]]) = ([0, 1, 2], 1, 7)
- `case_first_of_two_equal_rows`: (order 3 0 [[0, 1], [0, 2], [0, 1]], searches 3 0 [[0, 1], [0, 2], [0, 1]], examined 3 0 [[0, 1], [0, 2], [0, 1]]) = ([0, 1, 2], 1, 6)
- `case_a_ring_of_sixteen`: (order 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]], searches 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]], examined 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]]) = ([0, 1, 15, 2, 14, 3, 13, 4, 12, 5, 11, 6, 10, 7, 9, 8], 1, 32)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace FibonacciSphere

theorem case_reference_request : (order 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]], searches 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]], examined 12 0 [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8], [9, 10], [10, 11], [11, 9]]) = ([0, 1, 3, 4, 2, 5, 6, 7, 8, 9, 10, 11], 2, 26) := by decide +kernel

theorem case_two_points : (order 2 0 [[0, 1]], searches 2 0 [[0, 1]], examined 2 0 [[0, 1]]) = ([0, 1], 1, 2) := by decide +kernel

theorem case_start_in_the_middle : (order 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], searches 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], examined 7 3 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) = ([3, 2, 4, 1, 5, 0, 6], 1, 12) := by decide +kernel

theorem case_path_from_its_end : (order 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], searches 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], examined 7 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) = ([0, 1, 2, 3, 4, 5, 6], 1, 12) := by decide +kernel

theorem case_rows_decide_ties : (order 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]], searches 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]], examined 6 0 [[0, 5], [4, 0], [0, 3], [2, 0], [0, 1]]) = ([0, 5, 4, 3, 2, 1], 1, 10) := by decide +kernel

theorem case_pieces_from_the_smallest : (order 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]], searches 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]], examined 7 6 [[5, 6], [4, 5], [0, 1], [3, 2]]) = ([6, 5, 4, 0, 1, 2, 3], 3, 8) := by decide +kernel

theorem case_vertex_without_an_edge : (order 4 1 [[1, 3], [3, 0]], searches 4 1 [[1, 3], [3, 0]], examined 4 1 [[1, 3], [3, 0]]) = ([1, 3, 0, 2], 2, 4) := by decide +kernel

theorem case_every_pair_an_edge : (order 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], searches 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], examined 5 2 [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]) = ([2, 0, 1, 3, 4], 1, 20) := by decide +kernel

theorem case_loop_and_double_edge : (order 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]], searches 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]], examined 3 0 [[0, 0], [0, 1], [1, 0], [1, 2]]) = ([0, 1, 2], 1, 7) := by decide +kernel

theorem case_first_of_two_equal_rows : (order 3 0 [[0, 1], [0, 2], [0, 1]], searches 3 0 [[0, 1], [0, 2], [0, 1]], examined 3 0 [[0, 1], [0, 2], [0, 1]]) = ([0, 1, 2], 1, 6) := by decide +kernel

theorem case_a_ring_of_sixteen : (order 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]], searches 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]], examined 16 0 [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0]]) = ([0, 1, 15, 2, 14, 3, 13, 4, 12, 5, 11, 6, 10, 7, 9, 8], 1, 32) := by decide +kernel

end FibonacciSphere
