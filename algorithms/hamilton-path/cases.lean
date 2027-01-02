import algorithms.«hamilton-path».algorithm

/-!
# Hamilton path, the verdicts of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/hamilton-path/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_vertex`: hasPath 1 (List.map edgeOf []) = true
- `case_line`: hasPath 4 (List.map edgeOf [[1, 0], [1, 2], [2, 3]]) = true
- `case_star`: hasPath 4 (List.map edgeOf [[0, 1], [0, 2], [0, 3]]) = false
- `case_star_unpruned`: hasPath 4 (List.map edgeOf [[0, 1], [0, 2], [0, 3]]) = false
- `case_two_pieces`: hasPath 6 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]]) = false
- `case_two_against_four`: hasPath 6 (List.map edgeOf [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5]]) = false
- `case_bow_tie`: hasPath 5 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]]) = true
- `case_steps_run_out`: hasPath 4 (List.map edgeOf [[0, 1], [1, 2], [2, 3]]) = true
- `case_four_by_four`: hasPath 16 (List.map edgeOf [[0, 1], [0, 4], [1, 2], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 8], [5, 6], [5, 9], [6, 7], [6, 10], [7, 11], [8, 9], [8, 12], [9, 10], [9, 13], [10, 11], [10, 14], [11, 15], [12, 13], [13, 14], [14, 15]]) = true

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace HamiltonPath

theorem case_one_vertex : hasPath 1 (List.map edgeOf []) = true := by decide +kernel

theorem case_line : hasPath 4 (List.map edgeOf [[1, 0], [1, 2], [2, 3]]) = true := by decide +kernel

theorem case_star : hasPath 4 (List.map edgeOf [[0, 1], [0, 2], [0, 3]]) = false := by decide +kernel

theorem case_star_unpruned : hasPath 4 (List.map edgeOf [[0, 1], [0, 2], [0, 3]]) = false := by decide +kernel

theorem case_two_pieces : hasPath 6 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]]) = false := by decide +kernel

theorem case_two_against_four : hasPath 6 (List.map edgeOf [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5]]) = false := by decide +kernel

theorem case_bow_tie : hasPath 5 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2]]) = true := by decide +kernel

theorem case_steps_run_out : hasPath 4 (List.map edgeOf [[0, 1], [1, 2], [2, 3]]) = true := by decide +kernel

theorem case_four_by_four : hasPath 16 (List.map edgeOf [[0, 1], [0, 4], [1, 2], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 8], [5, 6], [5, 9], [6, 7], [6, 10], [7, 11], [8, 9], [8, 12], [9, 10], [9, 13], [10, 11], [10, 14], [11, 15], [12, 13], [13, 14], [14, 15]]) = true := by decide +kernel

end HamiltonPath
