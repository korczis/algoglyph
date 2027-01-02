import algorithms.«inverse-transform-sampling».algorithm

/-!
# Inverse transform sampling, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/inverse-transform-sampling/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_three_bars`: Answers [0, 1, 2, 4] [1, 5, 2] 16 [1, 4, 8, 12, 14] [1, 6, 8, 2, 3] [2, 5, 5, 1, 1]
- `case_one_bar`: Answers [-1, 1] [1] 4 [0, 1, 2, 3] [-1, -1, 0, 1] [1, 2, 1, 2]
- `case_a_gap`: Answers [0, 1, 2, 3] [1, 0, 1] 8 [0, 3, 4, 5, 7] [0, 3, 2, 9, 11] [1, 4, 1, 4, 4]
- `case_uneven`: Answers [1, 2, 3, 4, 5, 6, 7] [1, 1, 1, 1, 1, 3] 8 [0, 1, 2, 3, 4, 5, 6, 7] [1, 2, 3, 4, 5, 6, 19, 20] [1, 1, 1, 1, 1, 1, 3, 3]
- `case_empty_ends`: Answers [-3, -2, 0, 5] [0, 4, 0] 16 [0, 1, 8, 15] [-2, -15, -1, -1] [1, 8, 1, 8]
- `case_steep`: Answers [0, 10, 11, 20] [1, 30, 1] 32 [0, 1, 2, 16, 30, 31] [0, 10, 301, 21, 329, 11] [1, 1, 30, 2, 30, 1]
- `case_thirds`: Answers [0, 1, 3] [3, 5] 8 [0, 1, 2, 3, 4, 7] [0, 1, 2, 1, 7, 13] [1, 3, 3, 1, 5, 5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.InverseTransformSampling

theorem case_three_bars : Answers [0, 1, 2, 4] [1, 5, 2] 16 [1, 4, 8, 12, 14] [1, 6, 8, 2, 3] [2, 5, 5, 1, 1] := by unfold Answers; decide +kernel

theorem case_one_bar : Answers [-1, 1] [1] 4 [0, 1, 2, 3] [-1, -1, 0, 1] [1, 2, 1, 2] := by unfold Answers; decide +kernel

theorem case_a_gap : Answers [0, 1, 2, 3] [1, 0, 1] 8 [0, 3, 4, 5, 7] [0, 3, 2, 9, 11] [1, 4, 1, 4, 4] := by unfold Answers; decide +kernel

theorem case_uneven : Answers [1, 2, 3, 4, 5, 6, 7] [1, 1, 1, 1, 1, 3] 8 [0, 1, 2, 3, 4, 5, 6, 7] [1, 2, 3, 4, 5, 6, 19, 20] [1, 1, 1, 1, 1, 1, 3, 3] := by unfold Answers; decide +kernel

theorem case_empty_ends : Answers [-3, -2, 0, 5] [0, 4, 0] 16 [0, 1, 8, 15] [-2, -15, -1, -1] [1, 8, 1, 8] := by unfold Answers; decide +kernel

theorem case_steep : Answers [0, 10, 11, 20] [1, 30, 1] 32 [0, 1, 2, 16, 30, 31] [0, 10, 301, 21, 329, 11] [1, 1, 30, 2, 30, 1] := by unfold Answers; decide +kernel

theorem case_thirds : Answers [0, 1, 3] [3, 5] 8 [0, 1, 2, 3, 4, 7] [0, 1, 2, 1, 7, 13] [1, 3, 3, 1, 5, 5] := by unfold Answers; decide +kernel

end Algoglyph.InverseTransformSampling
