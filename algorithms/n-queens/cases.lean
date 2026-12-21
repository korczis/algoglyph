import algorithms.«n-queens».algorithm

/-!
# n queens, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/n-queens/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_board_one`: solutions 1 = 1 ∧ firstSolution 1 = [[0]]
- `case_board_two`: solutions 2 = 0 ∧ firstSolution 2 = [[]]
- `case_board_three`: solutions 3 = 0 ∧ firstSolution 3 = [[]]
- `case_board_four`: solutions 4 = 2 ∧ firstSolution 4 = [[1, 3, 0, 2]]
- `case_board_five`: solutions 5 = 10 ∧ firstSolution 5 = [[0, 2, 4, 1, 3]]
- `case_board_six`: solutions 6 = 4 ∧ firstSolution 6 = [[1, 3, 5, 0, 2, 4]]
- `case_board_seven`: solutions 7 = 40 ∧ firstSolution 7 = [[0, 2, 4, 6, 1, 3, 5]]
- `case_board_eight`: solutions 8 = 92 ∧ firstSolution 8 = [[0, 4, 7, 5, 2, 6, 1, 3]]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.NQueens

theorem case_board_one : solutions 1 = 1 ∧ firstSolution 1 = [[0]] := by decide +kernel

theorem case_board_two : solutions 2 = 0 ∧ firstSolution 2 = [[]] := by decide +kernel

theorem case_board_three : solutions 3 = 0 ∧ firstSolution 3 = [[]] := by decide +kernel

theorem case_board_four : solutions 4 = 2 ∧ firstSolution 4 = [[1, 3, 0, 2]] := by decide +kernel

theorem case_board_five : solutions 5 = 10 ∧ firstSolution 5 = [[0, 2, 4, 1, 3]] := by decide +kernel

theorem case_board_six : solutions 6 = 4 ∧ firstSolution 6 = [[1, 3, 5, 0, 2, 4]] := by decide +kernel

theorem case_board_seven : solutions 7 = 40 ∧ firstSolution 7 = [[0, 2, 4, 6, 1, 3, 5]] := by decide +kernel

theorem case_board_eight : solutions 8 = 92 ∧ firstSolution 8 = [[0, 4, 7, 5, 2, 6, 1, 3]] := by decide +kernel

end Algoglyph.NQueens
