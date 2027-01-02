import algorithms.«simple-closed-path».algorithm

/-!
# Simple closed path, the polygons of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/simple-closed-path/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_square`: closedPath (List.map pointOf [[4, 4], [0, 0], [0, 4], [4, 0]]) = List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]]
- `case_dent`: closedPath (List.map pointOf [[0, 0], [4, 0], [4, 4], [2, 1], [0, 4]]) = List.map pointOf [[0, 0], [4, 0], [2, 1], [4, 4], [0, 4]]
- `case_two_on_the_first_ray`: closedPath (List.map pointOf [[0, 0], [2, 0], [1, 0], [0, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 2]]
- `case_three_on_the_last_ray`: closedPath (List.map pointOf [[0, 0], [2, 0], [0, 1], [0, 3], [0, 2]]) = List.map pointOf [[0, 0], [2, 0], [0, 3], [0, 2], [0, 1]]
- `case_two_rays_only`: closedPath (List.map pointOf [[0, 0], [1, 0], [2, 0], [1, 1], [2, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [2, 2], [1, 1]]
- `case_lattice`: closedPath (List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [2, 2], [1, 2], [0, 2], [0, 1]]
- `case_largest_coordinates`: closedPath (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [99999999, 100000000], [0, -100000000]]) = List.map pointOf [[-100000000, -100000000], [0, -100000000], [100000000, 100000000], [99999999, 100000000]]
- `case_nine_points`: closedPath (List.map pointOf [[6, 3], [1, 1], [3, 4], [7, 0], [3, 0], [-1, 2], [3, 2], [5, 0], [1, 3]]) = List.map pointOf [[3, 0], [5, 0], [7, 0], [6, 3], [3, 2], [3, 4], [1, 3], [-1, 2], [1, 1]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace SimpleClosedPath

theorem case_square : closedPath (List.map pointOf [[4, 4], [0, 0], [0, 4], [4, 0]]) = List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]] := by decide +kernel

theorem case_dent : closedPath (List.map pointOf [[0, 0], [4, 0], [4, 4], [2, 1], [0, 4]]) = List.map pointOf [[0, 0], [4, 0], [2, 1], [4, 4], [0, 4]] := by decide +kernel

theorem case_two_on_the_first_ray : closedPath (List.map pointOf [[0, 0], [2, 0], [1, 0], [0, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 2]] := by decide +kernel

theorem case_three_on_the_last_ray : closedPath (List.map pointOf [[0, 0], [2, 0], [0, 1], [0, 3], [0, 2]]) = List.map pointOf [[0, 0], [2, 0], [0, 3], [0, 2], [0, 1]] := by decide +kernel

theorem case_two_rays_only : closedPath (List.map pointOf [[0, 0], [1, 0], [2, 0], [1, 1], [2, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [2, 2], [1, 1]] := by decide +kernel

theorem case_lattice : closedPath (List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) = List.map pointOf [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [2, 2], [1, 2], [0, 2], [0, 1]] := by decide +kernel

theorem case_largest_coordinates : closedPath (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [99999999, 100000000], [0, -100000000]]) = List.map pointOf [[-100000000, -100000000], [0, -100000000], [100000000, 100000000], [99999999, 100000000]] := by decide +kernel

theorem case_nine_points : closedPath (List.map pointOf [[6, 3], [1, 1], [3, 4], [7, 0], [3, 0], [-1, 2], [3, 2], [5, 0], [1, 3]]) = List.map pointOf [[3, 0], [5, 0], [7, 0], [6, 3], [3, 2], [3, 4], [1, 3], [-1, 2], [1, 1]] := by decide +kernel

end SimpleClosedPath
