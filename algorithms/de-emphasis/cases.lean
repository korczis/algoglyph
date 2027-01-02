import algorithms.«de-emphasis».algorithm

/-!
# De-emphasis, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/de-emphasis/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_step`: Answers 0 1 1 [1, 1, 1, 1] [1, 3, 7, 15]
- `case_one_kick`: Answers 0 3 1 [4, 0, 0, 0, 0] [4, 12, 36, 108, 324]
- `case_the_station_on_a_step`: Answers 1 3 1 [0, 1, 1, 1, 0, 0] [0, 4, 1, 1, -3, 0]
- `case_the_receiver_after_it`: Answers 0 3 1 [0, 4, 1, 1, -3, 0] [0, 16, 64, 256, 0, 0]
- `case_the_american_constant`: Answers 0 6 1 [7, -7, 14, 0, 7] [7, -7, 644, 3864, 39991]
- `case_shorter_than_a_sample`: Answers 0 1 2 [3, 3, -3, 6] [6, 24, -30, 294]
- `case_the_station_shorter_than_a_sample`: Answers 1 1 2 [2, 4, -2, 0] [6, 10, -10, 2]
- `case_the_fastest_alternation`: Answers 1 3 1 [1, -1, 1, -1] [4, -7, 7, -7]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DeEmphasis

theorem case_a_step : Answers 0 1 1 [1, 1, 1, 1] [1, 3, 7, 15] := by unfold Answers; decide +kernel

theorem case_one_kick : Answers 0 3 1 [4, 0, 0, 0, 0] [4, 12, 36, 108, 324] := by unfold Answers; decide +kernel

theorem case_the_station_on_a_step : Answers 1 3 1 [0, 1, 1, 1, 0, 0] [0, 4, 1, 1, -3, 0] := by unfold Answers; decide +kernel

theorem case_the_receiver_after_it : Answers 0 3 1 [0, 4, 1, 1, -3, 0] [0, 16, 64, 256, 0, 0] := by unfold Answers; decide +kernel

theorem case_the_american_constant : Answers 0 6 1 [7, -7, 14, 0, 7] [7, -7, 644, 3864, 39991] := by unfold Answers; decide +kernel

theorem case_shorter_than_a_sample : Answers 0 1 2 [3, 3, -3, 6] [6, 24, -30, 294] := by unfold Answers; decide +kernel

theorem case_the_station_shorter_than_a_sample : Answers 1 1 2 [2, 4, -2, 0] [6, 10, -10, 2] := by unfold Answers; decide +kernel

theorem case_the_fastest_alternation : Answers 1 3 1 [1, -1, 1, -1] [4, -7, 7, -7] := by unfold Answers; decide +kernel

end Algoglyph.DeEmphasis
