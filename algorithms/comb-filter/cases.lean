import algorithms.«comb-filter».algorithm

/-!
# Comb filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/comb-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_ringing_click`: Answers 2 [0, 1] [1, 2] [16, 0, 0, 0, 0, 0, 0, 0] [16, 0, 8, 0, 4, 0, 2, 0] [1, 1, 1, 1, 1, 1, 1, 1]
- `case_one_echo`: Answers 3 [3, 4] [0, 1] [4, 0, 0, 0, 0] [4, 0, 0, 3, 0] [1, 1, 1, 1, 1]
- `case_constant_cancelled`: Answers 2 [-1, 1] [0, 1] [1, 1, 1, 1, 1] [1, 1, 0, 0, 0] [1, 1, 1, 1, 1]
- `case_undone`: Answers 1 [-1, 2] [1, 2] [1, 2, 3, 4] [1, 2, 3, 4] [1, 1, 1, 1]
- `case_negative_feedback`: Answers 1 [0, 1] [-1, 3] [9, 0, 0, 0] [9, -3, 1, -1] [1, 1, 1, 3]
- `case_both`: Answers 2 [1, 2] [1, 4] [8, -4, 2, 0, 6, 0] [8, -4, 8, -3, 9, -3] [1, 1, 1, 1, 1, 4]
- `case_line_too_long`: Answers 5 [1, 1] [1, 2] [3, -1, 2] [3, -1, 2] [1, 1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CombFilter

theorem case_ringing_click : Answers 2 [0, 1] [1, 2] [16, 0, 0, 0, 0, 0, 0, 0] [16, 0, 8, 0, 4, 0, 2, 0] [1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_one_echo : Answers 3 [3, 4] [0, 1] [4, 0, 0, 0, 0] [4, 0, 0, 3, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_constant_cancelled : Answers 2 [-1, 1] [0, 1] [1, 1, 1, 1, 1] [1, 1, 0, 0, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_undone : Answers 1 [-1, 2] [1, 2] [1, 2, 3, 4] [1, 2, 3, 4] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_negative_feedback : Answers 1 [0, 1] [-1, 3] [9, 0, 0, 0] [9, -3, 1, -1] [1, 1, 1, 3] := by unfold Answers; decide +kernel

theorem case_both : Answers 2 [1, 2] [1, 4] [8, -4, 2, 0, 6, 0] [8, -4, 8, -3, 9, -3] [1, 1, 1, 1, 1, 4] := by unfold Answers; decide +kernel

theorem case_line_too_long : Answers 5 [1, 1] [1, 2] [3, -1, 2] [3, -1, 2] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.CombFilter
