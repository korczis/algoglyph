import algorithms.«lms-adaptive-filter».algorithm

/-!
# LMS adaptive filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/lms-adaptive-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_weights`: Answers 2 [1, 4] [1, 0, -1, 2, 1, -1] [2, 1, -2, 3, 4, -1] [2, 1, -3, 3, 21, 3] [1, 1, 2, 2, 8, 32] [289, 155] [128, 128]
- `case_one_gain`: Answers 1 [1, 2] [1, 1, 1, 1] [2, 2, 2, 2] [2, 1, 1, 1] [1, 1, 2, 4] [15] [8]
- `case_at_the_edge`: Answers 1 [2, 1] [1, 1, 1, 1] [1, 1, 1, 1] [1, -1, 1, -1] [1, 1, 1, 1] [0] [1]
- `case_right_at_once`: Answers 1 [1, 1] [1, -1, 1] [3, -3, 3] [3, 0, 0] [1, 1, 1] [3] [1]
- `case_no_step`: Answers 2 [0, 1] [1, 2, 3] [1, 1, 1] [1, 1, 1] [1, 1, 1] [0, 0] [1, 1]
- `case_a_path`: Answers 3 [1, 2] [1, 0, 0, 1, 0, 0, -1, 0] [2, -1, 1, 2, -1, 1, -2, 1] [2, -1, 1, 1, -1, 1, -1, 1] [1, 1, 1, 1, 2, 2, 2, 4] [7, -7, 3] [4, 8, 4]
- `case_silence`: Answers 2 [1, 3] [0, 0, 1] [5, 5, 5] [5, 5, 5] [1, 1, 1] [5, 0] [3, 1]
- `case_more_taps_than_samples`: Answers 4 [1, 10] [2, 1] [1, 0] [1, -1] [1, 5] [9, -1, 0, 0] [50, 25, 1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.LmsAdaptiveFilter

theorem case_two_weights : Answers 2 [1, 4] [1, 0, -1, 2, 1, -1] [2, 1, -2, 3, 4, -1] [2, 1, -3, 3, 21, 3] [1, 1, 2, 2, 8, 32] [289, 155] [128, 128] := by unfold Answers; decide +kernel

theorem case_one_gain : Answers 1 [1, 2] [1, 1, 1, 1] [2, 2, 2, 2] [2, 1, 1, 1] [1, 1, 2, 4] [15] [8] := by unfold Answers; decide +kernel

theorem case_at_the_edge : Answers 1 [2, 1] [1, 1, 1, 1] [1, 1, 1, 1] [1, -1, 1, -1] [1, 1, 1, 1] [0] [1] := by unfold Answers; decide +kernel

theorem case_right_at_once : Answers 1 [1, 1] [1, -1, 1] [3, -3, 3] [3, 0, 0] [1, 1, 1] [3] [1] := by unfold Answers; decide +kernel

theorem case_no_step : Answers 2 [0, 1] [1, 2, 3] [1, 1, 1] [1, 1, 1] [1, 1, 1] [0, 0] [1, 1] := by unfold Answers; decide +kernel

theorem case_a_path : Answers 3 [1, 2] [1, 0, 0, 1, 0, 0, -1, 0] [2, -1, 1, 2, -1, 1, -2, 1] [2, -1, 1, 1, -1, 1, -1, 1] [1, 1, 1, 1, 2, 2, 2, 4] [7, -7, 3] [4, 8, 4] := by unfold Answers; decide +kernel

theorem case_silence : Answers 2 [1, 3] [0, 0, 1] [5, 5, 5] [5, 5, 5] [1, 1, 1] [5, 0] [3, 1] := by unfold Answers; decide +kernel

theorem case_more_taps_than_samples : Answers 4 [1, 10] [2, 1] [1, 0] [1, -1] [1, 5] [9, -1, 0, 0] [50, 25, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.LmsAdaptiveFilter
