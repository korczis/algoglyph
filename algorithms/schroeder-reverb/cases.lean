import algorithms.«schroeder-reverb».algorithm

/-!
# Schroeder reverberator, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/schroeder-reverb/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_combs`: Answers [2, 3] [] [1, 2] [0, 1] [8, 0, 0, 0, 0, 0, 0, 0] [8, 0, 1, 1, 1, 0, 1, 0] [1, 1, 1, 2, 4, 1, 8, 1]
- `case_one_comb_one_allpass`: Answers [2] [1] [1, 2] [1, 2] [16, 0, 0, 0, 0, 0, 0] [-8, 12, 4, 6, 5, 9, 1] [1, 1, 1, 1, 2, 4, 1]
- `case_one_curve`: Answers [2, 3, 4, 5] [] [1, 2] [0, 1] [4, 0, 0, 0, 0, 0, 0, 0, 0] [4, 0, 1, 1, 1, 1, 1, 0, 1] [1, 1, 4, 8, 8, 32, 32, 1, 128]
- `case_two_allpasses`: Answers [1] [1, 2] [1, 3] [1, 2] [1, 0, 0, 0, 0, 0] [1, -7, -95, 215, 673, 13739] [4, 24, 144, 864, 5184, 31104]
- `case_no_tail`: Answers [1, 4] [] [0, 1] [0, 1] [3, -1, 2] [3, -1, 2] [1, 1, 1]
- `case_a_tune`: Answers [1, 2] [2] [1, 2] [-1, 2] [2, -4, 6, 0, 8] [1, -7, 17, -37, 129] [1, 4, 4, 16, 16]
- `case_lines_too_long`: Answers [7, 9] [5, 6] [1, 2] [1, 2] [4, 8, -4] [1, 2, -1] [1, 1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.SchroederReverb

theorem case_two_combs : Answers [2, 3] [] [1, 2] [0, 1] [8, 0, 0, 0, 0, 0, 0, 0] [8, 0, 1, 1, 1, 0, 1, 0] [1, 1, 1, 2, 4, 1, 8, 1] := by unfold Answers; decide +kernel

theorem case_one_comb_one_allpass : Answers [2] [1] [1, 2] [1, 2] [16, 0, 0, 0, 0, 0, 0] [-8, 12, 4, 6, 5, 9, 1] [1, 1, 1, 1, 2, 4, 1] := by unfold Answers; decide +kernel

theorem case_one_curve : Answers [2, 3, 4, 5] [] [1, 2] [0, 1] [4, 0, 0, 0, 0, 0, 0, 0, 0] [4, 0, 1, 1, 1, 1, 1, 0, 1] [1, 1, 4, 8, 8, 32, 32, 1, 128] := by unfold Answers; decide +kernel

theorem case_two_allpasses : Answers [1] [1, 2] [1, 3] [1, 2] [1, 0, 0, 0, 0, 0] [1, -7, -95, 215, 673, 13739] [4, 24, 144, 864, 5184, 31104] := by unfold Answers; decide +kernel

theorem case_no_tail : Answers [1, 4] [] [0, 1] [0, 1] [3, -1, 2] [3, -1, 2] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_a_tune : Answers [1, 2] [2] [1, 2] [-1, 2] [2, -4, 6, 0, 8] [1, -7, 17, -37, 129] [1, 4, 4, 16, 16] := by unfold Answers; decide +kernel

theorem case_lines_too_long : Answers [7, 9] [5, 6] [1, 2] [1, 2] [4, 8, -4] [1, 2, -1] [1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.SchroederReverb
