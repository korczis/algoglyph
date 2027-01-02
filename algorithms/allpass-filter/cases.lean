import algorithms.«allpass-filter».algorithm

/-!
# Allpass filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/allpass-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_click`: Answers 2 [1, 2] [16, 0, 0, 0, 0, 0, 0, 0] [-8, 0, 12, 0, 6, 0, 3, 0] [1, 1, 1, 1, 1, 1, 1, 1]
- `case_plain_delay`: Answers 2 [0, 1] [1, 2, 3, 4] [0, 0, 1, 2] [1, 1, 1, 1]
- `case_negative_gain`: Answers 1 [-1, 2] [1, 1, 1, 1, 1] [1, 5, 7, 17, 31] [2, 4, 8, 16, 32]
- `case_strong`: Answers 1 [9, 10] [1, 0, 0, 0, 1] [-9, 19, 171, 1539, -76149] [10, 100, 1000, 10000, 100000]
- `case_line_too_long`: Answers 5 [1, 4] [3, -1, 2] [-3, 1, -1] [4, 4, 2]
- `case_third`: Answers 3 [1, 3] [9, -3, 6, 0, 3, -9, 0, 0, 27] [-3, 1, -2, 8, -11, 25, 8, 16, -137] [1, 1, 1, 1, 3, 3, 3, 9, 9]
- `case_alternating`: Answers 2 [3, 5] [1, -1, 1, -1, 1, -1] [-3, 3, 1, -1, 53, -53] [5, 5, 25, 25, 125, 125]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.AllpassFilter

theorem case_a_click : Answers 2 [1, 2] [16, 0, 0, 0, 0, 0, 0, 0] [-8, 0, 12, 0, 6, 0, 3, 0] [1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_plain_delay : Answers 2 [0, 1] [1, 2, 3, 4] [0, 0, 1, 2] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_negative_gain : Answers 1 [-1, 2] [1, 1, 1, 1, 1] [1, 5, 7, 17, 31] [2, 4, 8, 16, 32] := by unfold Answers; decide +kernel

theorem case_strong : Answers 1 [9, 10] [1, 0, 0, 0, 1] [-9, 19, 171, 1539, -76149] [10, 100, 1000, 10000, 100000] := by unfold Answers; decide +kernel

theorem case_line_too_long : Answers 5 [1, 4] [3, -1, 2] [-3, 1, -1] [4, 4, 2] := by unfold Answers; decide +kernel

theorem case_third : Answers 3 [1, 3] [9, -3, 6, 0, 3, -9, 0, 0, 27] [-3, 1, -2, 8, -11, 25, 8, 16, -137] [1, 1, 1, 1, 3, 3, 3, 9, 9] := by unfold Answers; decide +kernel

theorem case_alternating : Answers 2 [3, 5] [1, -1, 1, -1, 1, -1] [-3, 3, 1, -1, 53, -53] [5, 5, 25, 25, 125, 125] := by unfold Answers; decide +kernel

end Algoglyph.AllpassFilter
