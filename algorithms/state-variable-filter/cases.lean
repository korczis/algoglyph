import algorithms.«state-variable-filter».algorithm

/-!
# State-variable filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/state-variable-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_quarter_rate`: Answers [1, 1] [1, 1, 1, 1] [1, 1, 1, 1] [4, 0, 0, 0] [4, 4, 4, 8, 0, -8, 8, -16, 8, -8, 0, 8] [3, 3, 3, 3, 1, 3, 9, 9, 9, 9, 1, 9]
- `case_constant`: Answers [2, 1] [1, 1, 1, 1] [1, 1, 1, 1] [10, 10, 10, 10] [5, 5, 5, 15, 5, -5, 10, 0, 0, 10, 0, 0] [2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1]
- `case_resonant`: Answers [1, 4] [1, 1, 1] [2, 2, 2] [4, 0, 0] [8, 16, 32, 272, 192, -320, 3440, -1216, -3136] [11, 11, 11, 121, 121, 121, 1331, 1331, 1331]
- `case_no_damping`: Answers [0, 1] [1, 1, 1, 1] [2, 2, 2, 2] [5, 0, 0, 0] [1, 2, 4, 16, 12, -16, 96, -28, -96, 176, -468, -176] [1, 1, 1, 5, 5, 5, 25, 25, 25, 125, 125, 125]
- `case_jumping`: Answers [1, 2] [1, 1, 2, 1] [1, 2, 1, 3] [6, 0, 3, -3] [12, 12, 12, 28, 8, -32, 18, -7, 1, 18, -222, -252] [5, 5, 5, 5, 5, 5, 5, 5, 10, 115, 115, 115]
- `case_not_driven`: Answers [1, 1] [0, 0, 0] [1, 1, 1] [3, -2, 7] [0, 0, 3, 0, 0, -2, 0, 0, 7] [1, 1, 1, 1, 1, 1, 1, 1, 1]
- `case_fastest_swing`: Answers [3, 2] [1, 1, 1, 1] [2, 2, 2, 2] [7, -7, 7, -7] [7, 7, 7, 49, -7, -63, 119, -49, 231, 161, -119, -847] [8, 4, 2, 32, 16, 8, 128, 64, 32, 512, 256, 128]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.StateVariableFilter

theorem case_quarter_rate : Answers [1, 1] [1, 1, 1, 1] [1, 1, 1, 1] [4, 0, 0, 0] [4, 4, 4, 8, 0, -8, 8, -16, 8, -8, 0, 8] [3, 3, 3, 3, 1, 3, 9, 9, 9, 9, 1, 9] := by unfold Answers; decide +kernel

theorem case_constant : Answers [2, 1] [1, 1, 1, 1] [1, 1, 1, 1] [10, 10, 10, 10] [5, 5, 5, 15, 5, -5, 10, 0, 0, 10, 0, 0] [2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_resonant : Answers [1, 4] [1, 1, 1] [2, 2, 2] [4, 0, 0] [8, 16, 32, 272, 192, -320, 3440, -1216, -3136] [11, 11, 11, 121, 121, 121, 1331, 1331, 1331] := by unfold Answers; decide +kernel

theorem case_no_damping : Answers [0, 1] [1, 1, 1, 1] [2, 2, 2, 2] [5, 0, 0, 0] [1, 2, 4, 16, 12, -16, 96, -28, -96, 176, -468, -176] [1, 1, 1, 5, 5, 5, 25, 25, 25, 125, 125, 125] := by unfold Answers; decide +kernel

theorem case_jumping : Answers [1, 2] [1, 1, 2, 1] [1, 2, 1, 3] [6, 0, 3, -3] [12, 12, 12, 28, 8, -32, 18, -7, 1, 18, -222, -252] [5, 5, 5, 5, 5, 5, 5, 5, 10, 115, 115, 115] := by unfold Answers; decide +kernel

theorem case_not_driven : Answers [1, 1] [0, 0, 0] [1, 1, 1] [3, -2, 7] [0, 0, 3, 0, 0, -2, 0, 0, 7] [1, 1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_fastest_swing : Answers [3, 2] [1, 1, 1, 1] [2, 2, 2, 2] [7, -7, 7, -7] [7, 7, 7, 49, -7, -63, 119, -49, 231, 161, -119, -847] [8, 4, 2, 32, 16, 8, 128, 64, 32, 512, 256, 128] := by unfold Answers; decide +kernel

end Algoglyph.StateVariableFilter
