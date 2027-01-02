import algorithms.«ccw-intersection».algorithm

/-!
# Segment intersection, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/ccw-intersection/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: hits [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]] = [[0, 1], [0, 2], [0, 3], [0, 5], [1, 3], [1, 5]]
- `case_plain_crossing`: hits [[0, 0, 2, 2], [0, 2, 2, 0]] = [[0, 1]]
- `case_lines_cross_segments_do_not`: hits [[0, 0, 1, 0], [5, -1, 5, 1]] = []
- `case_touch_at_an_end`: hits [[0, 0, 4, 0], [2, 0, 2, 3]] = [[0, 1]]
- `case_shared_endpoint`: hits [[0, 0, 3, 0], [3, 0, 3, 3]] = [[0, 1]]
- `case_collinear_overlap`: hits [[0, 0, 4, 0], [3, 0, 9, 0]] = [[0, 1]]
- `case_collinear_one_point`: hits [[0, 0, 4, 0], [4, 0, 9, 0]] = [[0, 1]]
- `case_collinear_apart`: hits [[0, 0, 4, 0], [5, 0, 9, 0]] = []
- `case_parallel`: hits [[0, 0, 9, 3], [0, 1, 9, 4]] = []
- `case_same_segment_twice`: hits [[1, 1, 5, 2], [5, 2, 1, 1]] = [[0, 1]]
- `case_vertical_and_horizontal`: hits [[2, -5, 2, 5], [-5, 0, 5, 0]] = [[0, 1]]
- `case_miss_by_one_at_the_bound`: hits [[-100000000, -100000000, 100000000, 99999999], [99999999, 99999999, 100000000, 100000000]] = []
- `case_star_outline`: hits [[0, 10, 6, -8], [6, -8, -9, 3], [-9, 3, 9, 3], [9, 3, -6, -8], [-6, -8, 0, 10]] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]
- `case_square_outline`: hits [[0, 0, 4, 0], [4, 0, 4, 4], [4, 4, 0, 4], [0, 4, 0, 0]] = [[0, 1], [0, 3], [1, 2], [2, 3]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace CcwIntersection

theorem case_reference_request : hits [[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]] = [[0, 1], [0, 2], [0, 3], [0, 5], [1, 3], [1, 5]] := by decide +kernel

theorem case_plain_crossing : hits [[0, 0, 2, 2], [0, 2, 2, 0]] = [[0, 1]] := by decide +kernel

theorem case_lines_cross_segments_do_not : hits [[0, 0, 1, 0], [5, -1, 5, 1]] = [] := by decide +kernel

theorem case_touch_at_an_end : hits [[0, 0, 4, 0], [2, 0, 2, 3]] = [[0, 1]] := by decide +kernel

theorem case_shared_endpoint : hits [[0, 0, 3, 0], [3, 0, 3, 3]] = [[0, 1]] := by decide +kernel

theorem case_collinear_overlap : hits [[0, 0, 4, 0], [3, 0, 9, 0]] = [[0, 1]] := by decide +kernel

theorem case_collinear_one_point : hits [[0, 0, 4, 0], [4, 0, 9, 0]] = [[0, 1]] := by decide +kernel

theorem case_collinear_apart : hits [[0, 0, 4, 0], [5, 0, 9, 0]] = [] := by decide +kernel

theorem case_parallel : hits [[0, 0, 9, 3], [0, 1, 9, 4]] = [] := by decide +kernel

theorem case_same_segment_twice : hits [[1, 1, 5, 2], [5, 2, 1, 1]] = [[0, 1]] := by decide +kernel

theorem case_vertical_and_horizontal : hits [[2, -5, 2, 5], [-5, 0, 5, 0]] = [[0, 1]] := by decide +kernel

theorem case_miss_by_one_at_the_bound : hits [[-100000000, -100000000, 100000000, 99999999], [99999999, 99999999, 100000000, 100000000]] = [] := by decide +kernel

theorem case_star_outline : hits [[0, 10, 6, -8], [6, -8, -9, 3], [-9, 3, 9, 3], [9, 3, -6, -8], [-6, -8, 0, 10]] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] := by decide +kernel

theorem case_square_outline : hits [[0, 0, 4, 0], [4, 0, 4, 4], [4, 4, 0, 4], [0, 4, 0, 0]] = [[0, 1], [0, 3], [1, 2], [2, 3]] := by decide +kernel

end CcwIntersection
