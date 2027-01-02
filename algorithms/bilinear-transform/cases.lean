import algorithms.«bilinear-transform».algorithm

/-!
# Bilinear transform, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bilinear-transform/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_pole`: Answers [1, 1] [1, 0] [1, 1] [1, 1] [2, 2] [1, 0] [1, 1]
- `case_one_pole_lower`: Answers [1, 3] [1, 0] [1, 1] [1, 1] [4, 4] [1, -1] [1, 2]
- `case_high_pass`: Answers [1, 2] [0, 1] [1, 1] [2, -2] [3, 3] [1, -1] [1, 3]
- `case_two_poles`: Answers [1, 2] [1, 0, 0] [1, 2, 1] [1, 2, 1] [9, 9, 9] [1, -2, 1] [1, 3, 9]
- `case_resonance`: Answers [1, 2] [0, 1, 0] [5, 1, 5] [2, 0, -2] [27, 1, 27] [1, -10, 23] [1, 9, 27]
- `case_notch`: Answers [2, 1] [1, 0, 1] [1, 1, 1] [5, 6, 5] [7, 7, 7] [1, 6, 3] [1, 7, 7]
- `case_three_poles`: Answers [1, 1] [1, 0, 0, 0] [1, 2, 2, 1] [1, 1, 1, 1] [6, 2, 2, 6] [1, 0, 1, 0] [1, 1, 3, 1]
- `case_integrator`: Answers [1, 2] [1, 0] [0, 1] [1, 1] [2, 2] [1, -1] [1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BilinearTransform

theorem case_one_pole : Answers [1, 1] [1, 0] [1, 1] [1, 1] [2, 2] [1, 0] [1, 1] := by unfold Answers; decide +kernel

theorem case_one_pole_lower : Answers [1, 3] [1, 0] [1, 1] [1, 1] [4, 4] [1, -1] [1, 2] := by unfold Answers; decide +kernel

theorem case_high_pass : Answers [1, 2] [0, 1] [1, 1] [2, -2] [3, 3] [1, -1] [1, 3] := by unfold Answers; decide +kernel

theorem case_two_poles : Answers [1, 2] [1, 0, 0] [1, 2, 1] [1, 2, 1] [9, 9, 9] [1, -2, 1] [1, 3, 9] := by unfold Answers; decide +kernel

theorem case_resonance : Answers [1, 2] [0, 1, 0] [5, 1, 5] [2, 0, -2] [27, 1, 27] [1, -10, 23] [1, 9, 27] := by unfold Answers; decide +kernel

theorem case_notch : Answers [2, 1] [1, 0, 1] [1, 1, 1] [5, 6, 5] [7, 7, 7] [1, 6, 3] [1, 7, 7] := by unfold Answers; decide +kernel

theorem case_three_poles : Answers [1, 1] [1, 0, 0, 0] [1, 2, 2, 1] [1, 1, 1, 1] [6, 2, 2, 6] [1, 0, 1, 0] [1, 1, 3, 1] := by unfold Answers; decide +kernel

theorem case_integrator : Answers [1, 2] [1, 0] [0, 1] [1, 1] [2, 2] [1, -1] [1, 1] := by unfold Answers; decide +kernel

end Algoglyph.BilinearTransform
