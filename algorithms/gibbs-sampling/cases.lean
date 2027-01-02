import algorithms.«gibbs-sampling».algorithm

/-!
# Gibbs sampling, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/gibbs-sampling/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_along_the_diagonal`: Answers [[4, 1, 0], [1, 2, 2], [0, 1, 5]] 0 0 8 [7, 4, 6, 5, 2, 1] [0, 1, 1, 2, 2, 1] [1, 1, 2, 2, 2, 2] [1, 1, 2, 5, 5, 2] [5, 2, 5, 7, 6, 7]
- `case_apart`: Answers [[1, 3], [2, 6]] 0 0 8 [4, 4, 1, 2] [0, 1, 1, 0] [1, 1, 0, 0] [3, 2, 1, 1] [4, 3, 4, 3]
- `case_stuck`: Answers [[1, 0], [0, 1]] 0 0 4 [0, 2, 3, 3] [0, 0, 0, 0] [0, 0, 0, 0] [1, 1, 1, 1] [1, 1, 1, 1]
- `case_on_the_border`: Answers [[1, 1, 2]] 0 0 4 [1, 0, 2, 3, 0] [0, 0, 0, 0, 0] [1, 1, 2, 2, 0] [1, 1, 1, 1, 1] [4, 1, 2, 1, 4]
- `case_one_column`: Answers [[1], [2], [5]] 2 0 8 [7, 0, 3, 3, 6, 4] [2, 0, 0, 2, 2, 2] [0, 0, 0, 0, 0, 0] [1, 1, 1, 5, 1, 5] [1, 8, 1, 8, 1, 8]
- `case_over_a_gap`: Answers [[2, 0, 2], [0, 1, 0], [1, 0, 3]] 0 0 4 [2, 3, 0, 1, 3] [0, 2, 2, 0, 0] [2, 2, 0, 0, 2] [1, 3, 1, 2, 1] [2, 5, 4, 3, 2]
- `case_no_draw`: Answers [[5, 2], [1, 1]] 1 1 8 [] [] [] [] []

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.GibbsSampling

theorem case_along_the_diagonal : Answers [[4, 1, 0], [1, 2, 2], [0, 1, 5]] 0 0 8 [7, 4, 6, 5, 2, 1] [0, 1, 1, 2, 2, 1] [1, 1, 2, 2, 2, 2] [1, 1, 2, 5, 5, 2] [5, 2, 5, 7, 6, 7] := by unfold Answers; decide +kernel

theorem case_apart : Answers [[1, 3], [2, 6]] 0 0 8 [4, 4, 1, 2] [0, 1, 1, 0] [1, 1, 0, 0] [3, 2, 1, 1] [4, 3, 4, 3] := by unfold Answers; decide +kernel

theorem case_stuck : Answers [[1, 0], [0, 1]] 0 0 4 [0, 2, 3, 3] [0, 0, 0, 0] [0, 0, 0, 0] [1, 1, 1, 1] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_on_the_border : Answers [[1, 1, 2]] 0 0 4 [1, 0, 2, 3, 0] [0, 0, 0, 0, 0] [1, 1, 2, 2, 0] [1, 1, 1, 1, 1] [4, 1, 2, 1, 4] := by unfold Answers; decide +kernel

theorem case_one_column : Answers [[1], [2], [5]] 2 0 8 [7, 0, 3, 3, 6, 4] [2, 0, 0, 2, 2, 2] [0, 0, 0, 0, 0, 0] [1, 1, 1, 5, 1, 5] [1, 8, 1, 8, 1, 8] := by unfold Answers; decide +kernel

theorem case_over_a_gap : Answers [[2, 0, 2], [0, 1, 0], [1, 0, 3]] 0 0 4 [2, 3, 0, 1, 3] [0, 2, 2, 0, 0] [2, 2, 0, 0, 2] [1, 3, 1, 2, 1] [2, 5, 4, 3, 2] := by unfold Answers; decide +kernel

theorem case_no_draw : Answers [[5, 2], [1, 1]] 1 1 8 [] [] [] [] [] := by unfold Answers; decide +kernel

end Algoglyph.GibbsSampling
