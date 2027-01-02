import algorithms.«point-in-polygon».algorithm

/-!
# Point in polygon, the crossings of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/point-in-polygon/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_square`: List.map (crossings (List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]])) (List.map pointOf [[1, 2], [9, 2], [-3, 2]]) = [1, 0, 2]
- `case_vertex_on_the_ray`: List.map (crossings (List.map pointOf [[2, 0], [4, 2], [2, 4], [0, 2]])) (List.map pointOf [[2, 2]]) = [1]
- `case_ray_touches_a_tip`: List.map (crossings (List.map pointOf [[0, 0], [5, 0], [6, 2], [7, 0], [10, 0], [10, 4], [6, 4], [4, 2], [2, 4], [0, 4]])) (List.map pointOf [[1, 2], [5, 2], [-1, 2]]) = [3, 1, 4]
- `case_level_edge_on_the_ray`: List.map (crossings (List.map pointOf [[0, 0], [6, 0], [6, 4], [4, 4], [4, 2], [0, 2]])) (List.map pointOf [[1, 1], [-1, 2], [5, 2]]) = [1, 2, 1]
- `case_on_the_boundary`: List.map (crossings (List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]])) (List.map pointOf [[0, 2], [4, 2], [0, 0], [4, 4]]) = [1, 0, 1, 0]
- `case_star_in_one_line`: List.map (crossings (List.map pointOf [[0, 10], [6, -8], [-10, 3], [10, 3], [-6, -8]])) (List.map pointOf [[0, 0], [0, 7]]) = [2, 1]
- `case_clockwise`: List.map (crossings (List.map pointOf [[0, 4], [4, 4], [4, 0], [0, 0]])) (List.map pointOf [[1, 2], [9, 2]]) = [1, 0]
- `case_largest_coordinates`: List.map (crossings (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [-100000000, 100000000]])) (List.map pointOf [[99999998, 99999999], [99999999, 99999998]]) = [1, 0]
- `case_u_shape`: List.map (crossings (List.map pointOf [[0, 0], [8, 0], [8, 6], [6, 6], [6, 2], [2, 2], [2, 6], [0, 6]])) (List.map pointOf [[1, 3], [4, 4], [7, 5], [4, 1], [9, 2], [-1, 2], [4, 2]]) = [3, 2, 1, 1, 0, 4, 2]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace PointInPolygon

theorem case_square : List.map (crossings (List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]])) (List.map pointOf [[1, 2], [9, 2], [-3, 2]]) = [1, 0, 2] := by decide +kernel

theorem case_vertex_on_the_ray : List.map (crossings (List.map pointOf [[2, 0], [4, 2], [2, 4], [0, 2]])) (List.map pointOf [[2, 2]]) = [1] := by decide +kernel

theorem case_ray_touches_a_tip : List.map (crossings (List.map pointOf [[0, 0], [5, 0], [6, 2], [7, 0], [10, 0], [10, 4], [6, 4], [4, 2], [2, 4], [0, 4]])) (List.map pointOf [[1, 2], [5, 2], [-1, 2]]) = [3, 1, 4] := by decide +kernel

theorem case_level_edge_on_the_ray : List.map (crossings (List.map pointOf [[0, 0], [6, 0], [6, 4], [4, 4], [4, 2], [0, 2]])) (List.map pointOf [[1, 1], [-1, 2], [5, 2]]) = [1, 2, 1] := by decide +kernel

theorem case_on_the_boundary : List.map (crossings (List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]])) (List.map pointOf [[0, 2], [4, 2], [0, 0], [4, 4]]) = [1, 0, 1, 0] := by decide +kernel

theorem case_star_in_one_line : List.map (crossings (List.map pointOf [[0, 10], [6, -8], [-10, 3], [10, 3], [-6, -8]])) (List.map pointOf [[0, 0], [0, 7]]) = [2, 1] := by decide +kernel

theorem case_clockwise : List.map (crossings (List.map pointOf [[0, 4], [4, 4], [4, 0], [0, 0]])) (List.map pointOf [[1, 2], [9, 2]]) = [1, 0] := by decide +kernel

theorem case_largest_coordinates : List.map (crossings (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [-100000000, 100000000]])) (List.map pointOf [[99999998, 99999999], [99999999, 99999998]]) = [1, 0] := by decide +kernel

theorem case_u_shape : List.map (crossings (List.map pointOf [[0, 0], [8, 0], [8, 6], [6, 6], [6, 2], [2, 2], [2, 6], [0, 6]])) (List.map pointOf [[1, 3], [4, 4], [7, 5], [4, 1], [9, 2], [-1, 2], [4, 2]]) = [3, 2, 1, 1, 0, 4, 2] := by decide +kernel

end PointInPolygon
