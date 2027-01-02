import algorithms.«nlms-adaptive-filter».algorithm

/-!
# Normalised LMS, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/nlms-adaptive-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_soft`: Answers 2 [1, 2] [0, 1] [1, 0, -1, 2] [2, 1, -2, 3] [2, 1, -1, 1] [1, 1, 1, 2] [8, 9] [5, 20]
- `case_ten_times_as_loud`: Answers 2 [1, 2] [0, 1] [10, 0, -10, 20] [20, 10, -20, 30] [20, 10, -10, 5] [1, 1, 1, 1] [8, 9] [5, 20]
- `case_right_at_once`: Answers 1 [1, 1] [0, 1] [7, -3, 500] [14, -6, 1000] [14, 0, 0] [1, 1, 1] [2] [1]
- `case_mirrored`: Answers 1 [2, 1] [0, 1] [3, 3, 3, 3] [6, 6, 6, 6] [6, -6, 6, -6] [1, 1, 1, 1] [0] [1]
- `case_something_small`: Answers 1 [1, 1] [1, 1] [1, 1, 1] [4, 4, 4] [4, 2, 1] [1, 1, 1] [7] [2]
- `case_silence`: Answers 2 [1, 2] [0, 1] [0, 0, 2] [5, 5, 4] [5, 5, 4] [1, 1, 1] [1, 0] [1, 1]
- `case_no_share`: Answers 2 [0, 1] [0, 1] [1, 2, 3] [1, 1, 1] [1, 1, 1] [1, 1, 1] [0, 0] [1, 1]
- `case_more_taps_than_samples`: Answers 4 [1, 3] [0, 1] [2, 1] [1, 0] [1, -1] [1, 6] [7, -1, 0, 0] [45, 45, 1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.NlmsAdaptiveFilter

theorem case_soft : Answers 2 [1, 2] [0, 1] [1, 0, -1, 2] [2, 1, -2, 3] [2, 1, -1, 1] [1, 1, 1, 2] [8, 9] [5, 20] := by unfold Answers; decide +kernel

theorem case_ten_times_as_loud : Answers 2 [1, 2] [0, 1] [10, 0, -10, 20] [20, 10, -20, 30] [20, 10, -10, 5] [1, 1, 1, 1] [8, 9] [5, 20] := by unfold Answers; decide +kernel

theorem case_right_at_once : Answers 1 [1, 1] [0, 1] [7, -3, 500] [14, -6, 1000] [14, 0, 0] [1, 1, 1] [2] [1] := by unfold Answers; decide +kernel

theorem case_mirrored : Answers 1 [2, 1] [0, 1] [3, 3, 3, 3] [6, 6, 6, 6] [6, -6, 6, -6] [1, 1, 1, 1] [0] [1] := by unfold Answers; decide +kernel

theorem case_something_small : Answers 1 [1, 1] [1, 1] [1, 1, 1] [4, 4, 4] [4, 2, 1] [1, 1, 1] [7] [2] := by unfold Answers; decide +kernel

theorem case_silence : Answers 2 [1, 2] [0, 1] [0, 0, 2] [5, 5, 4] [5, 5, 4] [1, 1, 1] [1, 0] [1, 1] := by unfold Answers; decide +kernel

theorem case_no_share : Answers 2 [0, 1] [0, 1] [1, 2, 3] [1, 1, 1] [1, 1, 1] [1, 1, 1] [0, 0] [1, 1] := by unfold Answers; decide +kernel

theorem case_more_taps_than_samples : Answers 4 [1, 3] [0, 1] [2, 1] [1, 0] [1, -1] [1, 6] [7, -1, 0, 0] [45, 45, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.NlmsAdaptiveFilter
