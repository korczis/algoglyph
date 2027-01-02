import algorithms.«graham-scan».algorithm

/-!
# Graham scan, the hulls of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/graham-scan/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_square_with_a_middle`: graham (List.map pointOf [[0, 0], [2, 0], [4, 0], [4, 4], [2, 2], [0, 4]]) = List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]]
- `case_triangle`: graham (List.map pointOf [[0, 0], [4, 0], [1, 3]]) = List.map pointOf [[0, 0], [4, 0], [1, 3]]
- `case_all_on_one_line`: graham (List.map pointOf [[2, 2], [0, 0], [1, 1], [3, 3]]) = List.map pointOf [[0, 0], [3, 3]]
- `case_level_line`: graham (List.map pointOf [[3, 0], [1, 0], [2, 0]]) = List.map pointOf [[1, 0], [3, 0]]
- `case_lattice`: graham (List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) = List.map pointOf [[0, 0], [2, 0], [2, 2], [0, 2]]
- `case_all_corners`: graham (List.map pointOf [[6, 3], [0, 3], [4, 0], [2, 6], [2, 0], [4, 6]]) = List.map pointOf [[2, 0], [4, 0], [6, 3], [4, 6], [2, 6], [0, 3]]
- `case_largest_coordinates`: graham (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [0, -1], [-100000000, 100000000]]) = List.map pointOf [[-100000000, -100000000], [0, -1], [100000000, 100000000], [-100000000, 100000000]]
- `case_thirteen_points`: graham (List.map pointOf [[3, 1], [0, 0], [4, 0], [8, 0], [10, 4], [8, 4], [8, 8], [4, 8], [0, 8], [0, 4], [4, 4], [2, 6], [6, 2]]) = List.map pointOf [[0, 0], [8, 0], [10, 4], [8, 8], [0, 8]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace GrahamScan

theorem case_square_with_a_middle : graham (List.map pointOf [[0, 0], [2, 0], [4, 0], [4, 4], [2, 2], [0, 4]]) = List.map pointOf [[0, 0], [4, 0], [4, 4], [0, 4]] := by decide +kernel

theorem case_triangle : graham (List.map pointOf [[0, 0], [4, 0], [1, 3]]) = List.map pointOf [[0, 0], [4, 0], [1, 3]] := by decide +kernel

theorem case_all_on_one_line : graham (List.map pointOf [[2, 2], [0, 0], [1, 1], [3, 3]]) = List.map pointOf [[0, 0], [3, 3]] := by decide +kernel

theorem case_level_line : graham (List.map pointOf [[3, 0], [1, 0], [2, 0]]) = List.map pointOf [[1, 0], [3, 0]] := by decide +kernel

theorem case_lattice : graham (List.map pointOf [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) = List.map pointOf [[0, 0], [2, 0], [2, 2], [0, 2]] := by decide +kernel

theorem case_all_corners : graham (List.map pointOf [[6, 3], [0, 3], [4, 0], [2, 6], [2, 0], [4, 6]]) = List.map pointOf [[2, 0], [4, 0], [6, 3], [4, 6], [2, 6], [0, 3]] := by decide +kernel

theorem case_largest_coordinates : graham (List.map pointOf [[-100000000, -100000000], [100000000, 100000000], [0, -1], [-100000000, 100000000]]) = List.map pointOf [[-100000000, -100000000], [0, -1], [100000000, 100000000], [-100000000, 100000000]] := by decide +kernel

theorem case_thirteen_points : graham (List.map pointOf [[3, 1], [0, 0], [4, 0], [8, 0], [10, 4], [8, 4], [8, 8], [4, 8], [0, 8], [0, 4], [4, 4], [2, 6], [6, 2]]) = List.map pointOf [[0, 0], [8, 0], [10, 4], [8, 8], [0, 8]] := by decide +kernel

end GrahamScan
