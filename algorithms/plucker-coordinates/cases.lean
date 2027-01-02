import algorithms.«plucker-coordinates».algorithm

/-!
# Plücker line coordinates, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/plucker-coordinates/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_request`: (sides [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]], relations [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]]) = ([120, -120, 0, 0, 0, -48, -24, -42, -84, -24, -210, 84, 56, 0, 0], ["counterclockwise", "clockwise", "meet", "parallel", "same", "clockwise", "clockwise", "clockwise", "clockwise", "clockwise", "clockwise", "counterclockwise", "counterclockwise", "meet", "parallel"])
- `case_unit_turn`: (sides [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0]], relations [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0]]) = ([1], ["counterclockwise"])
- `case_turned_around`: (sides [[0, 0, 0, 0, 0, 1], [1, 1, 0, 1, 0, 0]], relations [[0, 0, 0, 0, 0, 1], [1, 1, 0, 1, 0, 0]]) = ([-1], ["clockwise"])
- `case_both_reversed`: (sides [[0, 0, 1, 0, 0, 0], [1, 1, 0, 1, 0, 0]], relations [[0, 0, 1, 0, 0, 0], [1, 1, 0, 1, 0, 0]]) = ([1], ["counterclockwise"])
- `case_longer_pieces`: (sides [[0, 0, -1, 0, 0, 2], [1, -4, 0, 1, 1, 0]], relations [[0, 0, -1, 0, 0, 2], [1, -4, 0, 1, 1, 0]]) = ([15], ["counterclockwise"])
- `case_meet_beyond_the_points`: (sides [[0, 0, 0, 1, 0, 0], [10, 7, 7, 10, 8, 8]], relations [[0, 0, 0, 1, 0, 0], [10, 7, 7, 10, 8, 8]]) = ([0], ["meet"])
- `case_meet_off_the_grid`: (sides [[0, 0, 0, 1, 1, 1], [1, 0, 0, 0, 1, 1]], relations [[0, 0, 0, 1, 1, 1], [1, 0, 0, 0, 1, 1]]) = ([0], ["meet"])
- `case_meet_at_a_given_point`: (sides [[2, 3, 5, 0, 0, 0], [2, 3, 5, 9, 3, 5], [-1, 4, 5, 2, 3, 5]], relations [[2, 3, 5, 0, 0, 0], [2, 3, 5, 9, 3, 5], [-1, 4, 5, 2, 3, 5]]) = ([0, 0, 0], ["meet", "meet", "meet"])
- `case_parallel_other_way`: (sides [[0, 0, 0, 1, 2, 3], [5, 9, 13, 1, 1, 1]], relations [[0, 0, 0, 1, 2, 3], [5, 9, 13, 1, 1, 1]]) = ([0], ["parallel"])
- `case_same_line_other_points`: (sides [[1, 1, 1, 3, 5, 7], [6, 11, 16, 0, -1, -2]], relations [[1, 1, 1, 3, 5, 7], [6, 11, 16, 0, -1, -2]]) = ([0], ["same"])
- `case_same_line_through_the_origin`: (sides [[0, 0, 0, 0, 2, 0], [0, -7, 0, 0, 5, 0]], relations [[0, 0, 0, 0, 2, 0], [0, -7, 0, 0, 5, 0]]) = ([0], ["same"])
- `case_parallel_to_one_through_the_origin`: (sides [[0, 0, 0, 0, 2, 0], [1, 0, 0, 1, 1, 0]], relations [[0, 0, 0, 0, 2, 0], [1, 0, 0, 1, 1, 0]]) = ([0], ["parallel"])
- `case_miss_by_one_at_the_bound`: (sides [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 49999]], relations [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 49999]]) = ([10000000000], ["counterclockwise"])
- `case_meet_at_the_bound`: (sides [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 50000]], relations [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 50000]]) = ([0], ["meet"])
- `case_largest_side`: (sides [[-50000, -50000, -50000, 50000, 50000, -50000], [50000, -50000, 50000, -50000, 50000, 50000]], relations [[-50000, -50000, -50000, 50000, 50000, -50000], [50000, -50000, 50000, -50000, 50000, 50000]]) = ([-2000000000000000], ["clockwise"])

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace PluckerCoordinates

theorem case_reference_request : (sides [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]], relations [[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]]) = ([120, -120, 0, 0, 0, -48, -24, -42, -84, -24, -210, 84, 56, 0, 0], ["counterclockwise", "clockwise", "meet", "parallel", "same", "clockwise", "clockwise", "clockwise", "clockwise", "clockwise", "clockwise", "counterclockwise", "counterclockwise", "meet", "parallel"]) := by decide +kernel

theorem case_unit_turn : (sides [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0]], relations [[0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0]]) = ([1], ["counterclockwise"]) := by decide +kernel

theorem case_turned_around : (sides [[0, 0, 0, 0, 0, 1], [1, 1, 0, 1, 0, 0]], relations [[0, 0, 0, 0, 0, 1], [1, 1, 0, 1, 0, 0]]) = ([-1], ["clockwise"]) := by decide +kernel

theorem case_both_reversed : (sides [[0, 0, 1, 0, 0, 0], [1, 1, 0, 1, 0, 0]], relations [[0, 0, 1, 0, 0, 0], [1, 1, 0, 1, 0, 0]]) = ([1], ["counterclockwise"]) := by decide +kernel

theorem case_longer_pieces : (sides [[0, 0, -1, 0, 0, 2], [1, -4, 0, 1, 1, 0]], relations [[0, 0, -1, 0, 0, 2], [1, -4, 0, 1, 1, 0]]) = ([15], ["counterclockwise"]) := by decide +kernel

theorem case_meet_beyond_the_points : (sides [[0, 0, 0, 1, 0, 0], [10, 7, 7, 10, 8, 8]], relations [[0, 0, 0, 1, 0, 0], [10, 7, 7, 10, 8, 8]]) = ([0], ["meet"]) := by decide +kernel

theorem case_meet_off_the_grid : (sides [[0, 0, 0, 1, 1, 1], [1, 0, 0, 0, 1, 1]], relations [[0, 0, 0, 1, 1, 1], [1, 0, 0, 0, 1, 1]]) = ([0], ["meet"]) := by decide +kernel

theorem case_meet_at_a_given_point : (sides [[2, 3, 5, 0, 0, 0], [2, 3, 5, 9, 3, 5], [-1, 4, 5, 2, 3, 5]], relations [[2, 3, 5, 0, 0, 0], [2, 3, 5, 9, 3, 5], [-1, 4, 5, 2, 3, 5]]) = ([0, 0, 0], ["meet", "meet", "meet"]) := by decide +kernel

theorem case_parallel_other_way : (sides [[0, 0, 0, 1, 2, 3], [5, 9, 13, 1, 1, 1]], relations [[0, 0, 0, 1, 2, 3], [5, 9, 13, 1, 1, 1]]) = ([0], ["parallel"]) := by decide +kernel

theorem case_same_line_other_points : (sides [[1, 1, 1, 3, 5, 7], [6, 11, 16, 0, -1, -2]], relations [[1, 1, 1, 3, 5, 7], [6, 11, 16, 0, -1, -2]]) = ([0], ["same"]) := by decide +kernel

theorem case_same_line_through_the_origin : (sides [[0, 0, 0, 0, 2, 0], [0, -7, 0, 0, 5, 0]], relations [[0, 0, 0, 0, 2, 0], [0, -7, 0, 0, 5, 0]]) = ([0], ["same"]) := by decide +kernel

theorem case_parallel_to_one_through_the_origin : (sides [[0, 0, 0, 0, 2, 0], [1, 0, 0, 1, 1, 0]], relations [[0, 0, 0, 0, 2, 0], [1, 0, 0, 1, 1, 0]]) = ([0], ["parallel"]) := by decide +kernel

theorem case_miss_by_one_at_the_bound : (sides [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 49999]], relations [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 49999]]) = ([10000000000], ["counterclockwise"]) := by decide +kernel

theorem case_meet_at_the_bound : (sides [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 50000]], relations [[-50000, -50000, -50000, 50000, 50000, 50000], [50000, -50000, -50000, -50000, 50000, 50000]]) = ([0], ["meet"]) := by decide +kernel

theorem case_largest_side : (sides [[-50000, -50000, -50000, 50000, 50000, -50000], [50000, -50000, 50000, -50000, 50000, 50000]], relations [[-50000, -50000, -50000, 50000, 50000, -50000], [50000, -50000, 50000, -50000, 50000, 50000]]) = ([-2000000000000000], ["clockwise"]) := by decide +kernel

end PluckerCoordinates
