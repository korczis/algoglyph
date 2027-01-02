import algorithms.«cic-decimator».algorithm

/-!
# The CIC decimation filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/cic-decimator/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_constant_fills_up`: Answers 4 1 2 [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] [10, 16, 16, 16]
- `case_one_moving_sum`: Answers 2 1 1 [1, 2, 3, 4, 5, 6] [3, 7, 11]
- `case_a_longer_reach`: Answers 2 2 1 [1, 2, 3, 4, 5, 6, 7, 8] [3, 10, 18, 26]
- `case_overflow_on_the_way`: Answers 2 1 1 [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] [6, 6, 6, 6, 6, 6]
- `case_three_stages`: Answers 3 1 3 [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] [6, 3, 0, 0]
- `case_a_tone_at_the_new_rate`: Answers 4 1 1 [5, 0, -5, 0, 5, 0, -5, 0] [0, 0]
- `case_no_decimation`: Answers 1 1 3 [3, -1, 4, -1, 5] [3, -1, 4, -1, 5]
- `case_two_stages_two_back`: Answers 2 2 2 [2, -3, 5, 7, -1, 4, -6, 0, 3, 3] [1, 16, 38, 24, 2]
- `case_samples_left_over`: Answers 3 1 1 [4, 4, 4, 9, 9] [12]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CicDecimator

theorem case_a_constant_fills_up : Answers 4 1 2 [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] [10, 16, 16, 16] := by unfold Answers; decide +kernel

theorem case_one_moving_sum : Answers 2 1 1 [1, 2, 3, 4, 5, 6] [3, 7, 11] := by unfold Answers; decide +kernel

theorem case_a_longer_reach : Answers 2 2 1 [1, 2, 3, 4, 5, 6, 7, 8] [3, 10, 18, 26] := by unfold Answers; decide +kernel

theorem case_overflow_on_the_way : Answers 2 1 1 [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3] [6, 6, 6, 6, 6, 6] := by unfold Answers; decide +kernel

theorem case_three_stages : Answers 3 1 3 [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] [6, 3, 0, 0] := by unfold Answers; decide +kernel

theorem case_a_tone_at_the_new_rate : Answers 4 1 1 [5, 0, -5, 0, 5, 0, -5, 0] [0, 0] := by unfold Answers; decide +kernel

theorem case_no_decimation : Answers 1 1 3 [3, -1, 4, -1, 5] [3, -1, 4, -1, 5] := by unfold Answers; decide +kernel

theorem case_two_stages_two_back : Answers 2 2 2 [2, -3, 5, 7, -1, 4, -6, 0, 3, 3] [1, 16, 38, 24, 2] := by unfold Answers; decide +kernel

theorem case_samples_left_over : Answers 3 1 1 [4, 4, 4, 9, 9] [12] := by unfold Answers; decide +kernel

end Algoglyph.CicDecimator
