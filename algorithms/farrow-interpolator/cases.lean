import algorithms.«farrow-interpolator».algorithm

/-!
# Farrow variable fractional delay, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/farrow-interpolator/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_half`: Answers [16, 0, 0, 0, 0] [3, 3, 3, 3, 3] 2 [-1, 9, 9, -1, 0] [1, 1, 1, 1, 1]
- `case_whole`: Answers [3, 1, 4, 1, 5] [1, 2, 2, 3, 1] 1 [0, 0, 3, 3, 1] [1, 1, 1, 1, 1]
- `case_retuned`: Answers [0, 6, 12, 6, 0, -6] [4, 4, 5, 6, 7, 8] 4 [0, 0, 273, 39, 357, 6] [1, 1, 64, 4, 32, 1]
- `case_catching_up`: Answers [0, 1, 2, 3, 4, 5, 6] [8, 7, 6, 5, 4, 3, 2] 2 [0, 0, 0, 7, 2, 7, 5] [1, 1, 1, 16, 1, 2, 1]
- `case_cubic`: Answers [0, 1, 8, 27, 64, 125] [2, 2, 3, 3, 4, 3] 2 [0, 0, 1, 27, 8, 343] [1, 1, 16, 8, 1, 8]
- `case_fourth_power`: Answers [0, 1, 16, 81, 256] [2, 2, 2, 2, 3] 2 [0, 0, 1, 16, 77] [1, 1, 1, 1, 2]
- `case_turning`: Answers [8, -8, 8, -8, 8, -8] [4, 5, 4, 7, 9, 6] 4 [0, 7, -8, -9, 9, 0] [1, 1, 1, 2, 2, 1]
- `case_one_sample`: Answers [6] [4] 3 [-10] [27]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.FarrowInterpolator

theorem case_half : Answers [16, 0, 0, 0, 0] [3, 3, 3, 3, 3] 2 [-1, 9, 9, -1, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_whole : Answers [3, 1, 4, 1, 5] [1, 2, 2, 3, 1] 1 [0, 0, 3, 3, 1] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_retuned : Answers [0, 6, 12, 6, 0, -6] [4, 4, 5, 6, 7, 8] 4 [0, 0, 273, 39, 357, 6] [1, 1, 64, 4, 32, 1] := by unfold Answers; decide +kernel

theorem case_catching_up : Answers [0, 1, 2, 3, 4, 5, 6] [8, 7, 6, 5, 4, 3, 2] 2 [0, 0, 0, 7, 2, 7, 5] [1, 1, 1, 16, 1, 2, 1] := by unfold Answers; decide +kernel

theorem case_cubic : Answers [0, 1, 8, 27, 64, 125] [2, 2, 3, 3, 4, 3] 2 [0, 0, 1, 27, 8, 343] [1, 1, 16, 8, 1, 8] := by unfold Answers; decide +kernel

theorem case_fourth_power : Answers [0, 1, 16, 81, 256] [2, 2, 2, 2, 3] 2 [0, 0, 1, 16, 77] [1, 1, 1, 1, 2] := by unfold Answers; decide +kernel

theorem case_turning : Answers [8, -8, 8, -8, 8, -8] [4, 5, 4, 7, 9, 6] 4 [0, 7, -8, -9, 9, 0] [1, 1, 1, 2, 2, 1] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers [6] [4] 3 [-10] [27] := by unfold Answers; decide +kernel

end Algoglyph.FarrowInterpolator
