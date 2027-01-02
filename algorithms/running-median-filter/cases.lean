import algorithms.«running-median-filter».algorithm

/-!
# Running median, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/running-median-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_clicks_and_a_step`: Answers 1 [1, 2, 30, 1, 2, 9, 10, -20, 9, 10] [1, 2, 2, 2, 2, 9, 9, 9, 9, 10]
- `case_two_in_a_row`: Answers 2 [0, 0, 0, 7, 7, 0, 0, 0] [0, 0, 0, 0, 0, 0, 0, 0]
- `case_two_of_three`: Answers 1 [0, 0, 0, 7, 7, 0, 0, 0] [0, 0, 0, 7, 7, 0, 0, 0]
- `case_a_ramp`: Answers 2 [1, 2, 3, 4, 5, 6] [1, 2, 3, 4, 5, 6]
- `case_a_peak_is_cut`: Answers 1 [0, 1, 2, 3, 2, 1, 0] [0, 1, 2, 2, 2, 1, 0]
- `case_a_square_wave_too_fast`: Answers 1 [1, -1, 1, -1, 1, -1] [1, 1, -1, 1, -1, -1]
- `case_itself`: Answers 0 [4, -4, 9] [4, -4, 9]
- `case_wider_than_the_signal`: Answers 3 [5, 1, 3] [5, 3, 3]
- `case_equal_values`: Answers 1 [2, 2, 1, 2, 2, 3, 3, 2] [2, 2, 2, 2, 2, 3, 3, 2]
- `case_one_sample`: Answers 2 [-6] [-6]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.RunningMedianFilter

theorem case_clicks_and_a_step : Answers 1 [1, 2, 30, 1, 2, 9, 10, -20, 9, 10] [1, 2, 2, 2, 2, 9, 9, 9, 9, 10] := by unfold Answers; decide +kernel

theorem case_two_in_a_row : Answers 2 [0, 0, 0, 7, 7, 0, 0, 0] [0, 0, 0, 0, 0, 0, 0, 0] := by unfold Answers; decide +kernel

theorem case_two_of_three : Answers 1 [0, 0, 0, 7, 7, 0, 0, 0] [0, 0, 0, 7, 7, 0, 0, 0] := by unfold Answers; decide +kernel

theorem case_a_ramp : Answers 2 [1, 2, 3, 4, 5, 6] [1, 2, 3, 4, 5, 6] := by unfold Answers; decide +kernel

theorem case_a_peak_is_cut : Answers 1 [0, 1, 2, 3, 2, 1, 0] [0, 1, 2, 2, 2, 1, 0] := by unfold Answers; decide +kernel

theorem case_a_square_wave_too_fast : Answers 1 [1, -1, 1, -1, 1, -1] [1, 1, -1, 1, -1, -1] := by unfold Answers; decide +kernel

theorem case_itself : Answers 0 [4, -4, 9] [4, -4, 9] := by unfold Answers; decide +kernel

theorem case_wider_than_the_signal : Answers 3 [5, 1, 3] [5, 3, 3] := by unfold Answers; decide +kernel

theorem case_equal_values : Answers 1 [2, 2, 1, 2, 2, 3, 3, 2] [2, 2, 2, 2, 2, 3, 3, 2] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers 2 [-6] [-6] := by unfold Answers; decide +kernel

end Algoglyph.RunningMedianFilter
