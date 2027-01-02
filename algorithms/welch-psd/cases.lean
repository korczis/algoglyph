import algorithms.«welch-psd».algorithm

/-!
# Welch's method, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/welch-psd/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_segments`: Answers 1 2 2 1 [2, 2] [1, 1, 3, 1] [5, 1] [1, 1]
- `case_a_swing`: Answers 2 4 2 1 [2, 2, 2, 2] [1, -1, 1, -1, 1, -1, 1, -1] [0, 0, 4] [1, 1, 1]
- `case_a_quarter_tone`: Answers 2 2 3 4 [2, 2, 2, 2] [2, 0, -2, 0, 2, 0, -2, 0] [0, 2, 0] [1, 1, 1]
- `case_hann_overlapping`: Answers 2 2 3 8 [0, 1, 2, 1] [1, 1, 3, 1, 0, -2, 1, 1] [11, 29, 13] [24, 36, 72]
- `case_a_quarter_hop`: Answers 2 1 4 2 [0, 1, 2, 1] [4, 1, -2, 0, 3, 5, -1] [275, 73, 91] [48, 8, 48]
- `case_the_rest_is_left`: Answers 2 4 1 1 [2, 2, 2, 2] [3, 1, 2, 2, 100] [16, 1, 1] [1, 1, 1]
- `case_hann_of_two`: Answers 1 1 3 1 [0, 2] [5, 1, 5, 3] [35, 35] [3, 3]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.WelchPsd

theorem case_two_segments : Answers 1 2 2 1 [2, 2] [1, 1, 3, 1] [5, 1] [1, 1] := by unfold Answers; decide +kernel

theorem case_a_swing : Answers 2 4 2 1 [2, 2, 2, 2] [1, -1, 1, -1, 1, -1, 1, -1] [0, 0, 4] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_a_quarter_tone : Answers 2 2 3 4 [2, 2, 2, 2] [2, 0, -2, 0, 2, 0, -2, 0] [0, 2, 0] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_hann_overlapping : Answers 2 2 3 8 [0, 1, 2, 1] [1, 1, 3, 1, 0, -2, 1, 1] [11, 29, 13] [24, 36, 72] := by unfold Answers; decide +kernel

theorem case_a_quarter_hop : Answers 2 1 4 2 [0, 1, 2, 1] [4, 1, -2, 0, 3, 5, -1] [275, 73, 91] [48, 8, 48] := by unfold Answers; decide +kernel

theorem case_the_rest_is_left : Answers 2 4 1 1 [2, 2, 2, 2] [3, 1, 2, 2, 100] [16, 1, 1] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_hann_of_two : Answers 1 1 3 1 [0, 2] [5, 1, 5, 3] [35, 35] [3, 3] := by unfold Answers; decide +kernel

end Algoglyph.WelchPsd
