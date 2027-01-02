import algorithms.«zero-phase-filtfilt».algorithm

/-!
# Forward-backward filtering, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/zero-phase-filtfilt/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_click`: Answers [1, 0, 0, -1, 0, 2] 0 [0, 0, 0, 64, 0, 0, 0] [0, 0, 0, 32, 16, 8, 4] [1, 1, 1, 1, 1, 1, 1] [85, 85, 85, 85, 21, 5, 2] [32, 16, 8, 4, 2, 1, 1]
- `case_constant`: Answers [1, 0, 0, -1, 0, 2] 1 [4, 4, 4, 4] [4, 4, 4, 4] [1, 1, 1, 1] [4, 4, 4, 4] [1, 1, 1, 1]
- `case_constant_from_silence`: Answers [1, 0, 0, -1, 0, 2] 0 [4, 4, 4, 4] [2, 3, 7, 15] [1, 1, 2, 4] [155, 91, 43, 15] [64, 32, 16, 8]
- `case_step`: Answers [1, 0, 0, -1, 0, 2] 1 [0, 0, 0, 8, 8, 8] [0, 0, 0, 4, 6, 7] [1, 1, 1, 1, 1, 1] [21, 21, 21, 21, 13, 7] [32, 16, 8, 4, 2, 1]
- `case_difference`: Answers [1, -1, 0, 0, 0, 1] 0 [1, 3, 2, 5] [1, 2, -1, 3] [1, 1, 1, 1] [-1, 3, -4, 3] [1, 1, 1, 1]
- `case_resonance`: Answers [2, 0, 0, 0, 1, 2] 0 [8, 0, 0, 0] [8, 0, -4, 0] [1, 1, 1, 1] [10, 0, -4, 0] [1, 1, 1, 1]
- `case_two_sections`: Answers [1, 1, 0, 0, 0, 2, 1, 0, 0, 1, 0, 2] 1 [6, 2, -4, 2] [2, 1, -1, 0] [1, 1, 1, 1] [11, 1, -1, 0] [16, 8, 4, 1]
- `case_one_sample`: Answers [1, 1, 1, -1, 1, 4] 1 [5] [15] [4] [45] [16]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.ZeroPhaseFiltfilt

theorem case_click : Answers [1, 0, 0, -1, 0, 2] 0 [0, 0, 0, 64, 0, 0, 0] [0, 0, 0, 32, 16, 8, 4] [1, 1, 1, 1, 1, 1, 1] [85, 85, 85, 85, 21, 5, 2] [32, 16, 8, 4, 2, 1, 1] := by unfold Answers; decide +kernel

theorem case_constant : Answers [1, 0, 0, -1, 0, 2] 1 [4, 4, 4, 4] [4, 4, 4, 4] [1, 1, 1, 1] [4, 4, 4, 4] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_constant_from_silence : Answers [1, 0, 0, -1, 0, 2] 0 [4, 4, 4, 4] [2, 3, 7, 15] [1, 1, 2, 4] [155, 91, 43, 15] [64, 32, 16, 8] := by unfold Answers; decide +kernel

theorem case_step : Answers [1, 0, 0, -1, 0, 2] 1 [0, 0, 0, 8, 8, 8] [0, 0, 0, 4, 6, 7] [1, 1, 1, 1, 1, 1] [21, 21, 21, 21, 13, 7] [32, 16, 8, 4, 2, 1] := by unfold Answers; decide +kernel

theorem case_difference : Answers [1, -1, 0, 0, 0, 1] 0 [1, 3, 2, 5] [1, 2, -1, 3] [1, 1, 1, 1] [-1, 3, -4, 3] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_resonance : Answers [2, 0, 0, 0, 1, 2] 0 [8, 0, 0, 0] [8, 0, -4, 0] [1, 1, 1, 1] [10, 0, -4, 0] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_two_sections : Answers [1, 1, 0, 0, 0, 2, 1, 0, 0, 1, 0, 2] 1 [6, 2, -4, 2] [2, 1, -1, 0] [1, 1, 1, 1] [11, 1, -1, 0] [16, 8, 4, 1] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers [1, 1, 1, -1, 1, 4] 1 [5] [15] [4] [45] [16] := by unfold Answers; decide +kernel

end Algoglyph.ZeroPhaseFiltfilt
