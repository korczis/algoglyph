import algorithms.«rejection-sampling».algorithm

/-!
# Rejection sampling, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/rejection-sampling/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_tent`: Answers (0) (4) 2 [0, 2, 1] 8 [2, 2, 1, 6, 4, 7, 6, 4, 7, 7] [1, 0, 1, 1, 0] [1, 2, 3] [1, 1, 1] [5, 8]
- `case_all_kept`: Answers (0) (1) 1 [1, 1] 8 [2, 4, 6, 7, 0, 0] [1, 1, 1] [1, 3, 0] [4, 4, 1] [1, 1]
- `case_on_the_curve`: Answers (0) (1) 4 [0, 4] 4 [2, 2, 2, 1, 3, 3, 3, 2] [0, 1, 0, 1] [1, 3] [2, 4] [1, 2]
- `case_loose_box`: Answers (-2) (2) 4 [1, 1] 8 [2, 1, 4, 4, 6, 2, 7, 1] [1, 0, 0, 1] [-1, 3] [1, 2] [1, 4]
- `case_none_kept`: Answers (0) (2) 3 [1, 0, 1] 8 [4, 0, 2, 3, 6, 7] [0, 0, 0] [] [] [1, 6]
- `case_two_hills`: Answers (-4) (4) 3 [0, 3, 0, 3, 0] 16 [2, 3, 4, 15, 8, 1, 12, 15, 14, 9, 14, 7] [1, 1, 0, 1, 0, 1] [-3, -2, 2, 3] [1, 1, 1, 1] [1, 2]
- `case_no_try`: Answers (1) (3) 6 [5, 2] 8 [] [] [] [] [7, 12]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.RejectionSampling

theorem case_a_tent : Answers (0) (4) 2 [0, 2, 1] 8 [2, 2, 1, 6, 4, 7, 6, 4, 7, 7] [1, 0, 1, 1, 0] [1, 2, 3] [1, 1, 1] [5, 8] := by unfold Answers; decide +kernel

theorem case_all_kept : Answers (0) (1) 1 [1, 1] 8 [2, 4, 6, 7, 0, 0] [1, 1, 1] [1, 3, 0] [4, 4, 1] [1, 1] := by unfold Answers; decide +kernel

theorem case_on_the_curve : Answers (0) (1) 4 [0, 4] 4 [2, 2, 2, 1, 3, 3, 3, 2] [0, 1, 0, 1] [1, 3] [2, 4] [1, 2] := by unfold Answers; decide +kernel

theorem case_loose_box : Answers (-2) (2) 4 [1, 1] 8 [2, 1, 4, 4, 6, 2, 7, 1] [1, 0, 0, 1] [-1, 3] [1, 2] [1, 4] := by unfold Answers; decide +kernel

theorem case_none_kept : Answers (0) (2) 3 [1, 0, 1] 8 [4, 0, 2, 3, 6, 7] [0, 0, 0] [] [] [1, 6] := by unfold Answers; decide +kernel

theorem case_two_hills : Answers (-4) (4) 3 [0, 3, 0, 3, 0] 16 [2, 3, 4, 15, 8, 1, 12, 15, 14, 9, 14, 7] [1, 1, 0, 1, 0, 1] [-3, -2, 2, 3] [1, 1, 1, 1] [1, 2] := by unfold Answers; decide +kernel

theorem case_no_try : Answers (1) (3) 6 [5, 2] 8 [] [] [] [] [7, 12] := by unfold Answers; decide +kernel

end Algoglyph.RejectionSampling
