import algorithms.«tpdf-dither».algorithm

/-!
# TPDF dither, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/tpdf-dither/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_lost`: Answers 0 8 8 [0, 2, 3, 2, 0, -2, -3, -2] [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] [0, 0, 0, 0, 0, 0, 0, 0] [0, 1] [17, 256]
- `case_one_in_four`: Answers 1 8 8 [2, 2, 2, 2] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 0, 1] [0, 1] [3, 16]
- `case_on_a_level`: Answers 1 8 8 [8, 8, 8, 8] [1, 0, 3, 0, 5, 0, 7, 0] [1, 1, 1, 1] [0, 1] [0, 1]
- `case_half_way`: Answers 1 8 8 [4, 4, 4, 4] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 1, 1] [0, 1] [1, 4]
- `case_triangle_on_a_level`: Answers 2 8 8 [8, 8, 8, 8] [1, 1, 7, 7, 1, 7, 3, 5] [0, 2, 1, 1] [0, 1] [1, 2]
- `case_triangle_between`: Answers 2 6 6 [2, 2, 2, 2, 2, 2, 2, 2, 2] [1, 1, 1, 3, 1, 5, 3, 1, 3, 3, 3, 5, 5, 1, 5, 3, 5, 5] [0, 0, 0, 0, 0, 1, 0, 1, 1] [0, 1] [2, 9]
- `case_below_nought`: Answers 2 4 6 [-7, -5] [1, 2, 3, 0] [-1, -1] [0, 1] [1, 16]
- `case_a_half_goes_up`: Answers 0 2 2 [1, -1, 3] [0, 0, 1, 1, 0, 1] [1, 0, 2] [1, 2] [1, 4]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.TpdfDither

theorem case_lost : Answers 0 8 8 [0, 2, 3, 2, 0, -2, -3, -2] [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] [0, 0, 0, 0, 0, 0, 0, 0] [0, 1] [17, 256] := by unfold Answers; decide +kernel

theorem case_one_in_four : Answers 1 8 8 [2, 2, 2, 2] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 0, 1] [0, 1] [3, 16] := by unfold Answers; decide +kernel

theorem case_on_a_level : Answers 1 8 8 [8, 8, 8, 8] [1, 0, 3, 0, 5, 0, 7, 0] [1, 1, 1, 1] [0, 1] [0, 1] := by unfold Answers; decide +kernel

theorem case_half_way : Answers 1 8 8 [4, 4, 4, 4] [1, 0, 3, 0, 5, 0, 7, 0] [0, 0, 1, 1] [0, 1] [1, 4] := by unfold Answers; decide +kernel

theorem case_triangle_on_a_level : Answers 2 8 8 [8, 8, 8, 8] [1, 1, 7, 7, 1, 7, 3, 5] [0, 2, 1, 1] [0, 1] [1, 2] := by unfold Answers; decide +kernel

theorem case_triangle_between : Answers 2 6 6 [2, 2, 2, 2, 2, 2, 2, 2, 2] [1, 1, 1, 3, 1, 5, 3, 1, 3, 3, 3, 5, 5, 1, 5, 3, 5, 5] [0, 0, 0, 0, 0, 1, 0, 1, 1] [0, 1] [2, 9] := by unfold Answers; decide +kernel

theorem case_below_nought : Answers 2 4 6 [-7, -5] [1, 2, 3, 0] [-1, -1] [0, 1] [1, 16] := by unfold Answers; decide +kernel

theorem case_a_half_goes_up : Answers 0 2 2 [1, -1, 3] [0, 0, 1, 1, 0, 1] [1, 0, 2] [1, 2] [1, 4] := by unfold Answers; decide +kernel

end Algoglyph.TpdfDither
