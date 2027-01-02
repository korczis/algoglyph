import algorithms.«savitzky-golay».algorithm

/-!
# Savitzky-Golay filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/savitzky-golay/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_wrong_in_a_parabola`: Answers 2 2 7 [0, 1, 4, 9, 16, 35, 36, 49, 64] [[0, 0, 7], [13, -12, 17], [18, 55, 2], [57, 82, -3], [130, 69, 2]] [0, 7, 28, 57, 136, 209, 276, 355, 438]
- `case_running_mean`: Answers 1 0 3 [0, 0, 1, 4, 1, 0, 0] [[1], [5], [6], [5], [1]] [1, 1, 5, 6, 5, 1, 1]
- `case_a_line_through_three`: Answers 1 1 6 [1, 2, 6, 3] [[3, 15], [19, 3]] [3, 18, 22, 25]
- `case_a_cubic_is_kept`: Answers 2 2 5 [-27, -8, -1, 0, 1, 8, 27] [[-129, 92, -15], [-34, 17, 0], [1, -28, 15]] [-129, -52, -5, 0, 5, 52, 129]
- `case_a_cubic_fitted`: Answers 2 3 420 [1, 0, 0, 5, 0, 0, 2] [[534, -2825, 2220, -385], [-180, 1200, -300, 0], [108, 3690, -2550, 420]] [534, -456, 684, 1020, 648, -432, 948]
- `case_one_window`: Answers 2 2 35 [3, -1, 4, 1, -5] [[52, 71, -30]] [52, 93, 74, -5, -144]
- `case_a_click`: Answers 3 2 84 [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] [[-6, 6, 0], [-12, 21, -3], [-8, 24, -4], [6, 15, -3], [30, -6, 0]] [-6, 0, 6, 12, 24, 28, 24, 12, 6, 0, -6]
- `case_degree_four`: Answers 3 4 1386 [1, -1, 2, -2, 3, -3, 4, -4] [[1434, -7963, 7308, -2114, 189], [-1386, 10483, -9240, 2618, -231]] [1434, -1146, 852, 1548, -1122, 1122, 2904, -5016]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.SavitzkyGolay

theorem case_one_wrong_in_a_parabola : Answers 2 2 7 [0, 1, 4, 9, 16, 35, 36, 49, 64] [[0, 0, 7], [13, -12, 17], [18, 55, 2], [57, 82, -3], [130, 69, 2]] [0, 7, 28, 57, 136, 209, 276, 355, 438] := by unfold Answers Fits; decide +kernel

theorem case_running_mean : Answers 1 0 3 [0, 0, 1, 4, 1, 0, 0] [[1], [5], [6], [5], [1]] [1, 1, 5, 6, 5, 1, 1] := by unfold Answers Fits; decide +kernel

theorem case_a_line_through_three : Answers 1 1 6 [1, 2, 6, 3] [[3, 15], [19, 3]] [3, 18, 22, 25] := by unfold Answers Fits; decide +kernel

theorem case_a_cubic_is_kept : Answers 2 2 5 [-27, -8, -1, 0, 1, 8, 27] [[-129, 92, -15], [-34, 17, 0], [1, -28, 15]] [-129, -52, -5, 0, 5, 52, 129] := by unfold Answers Fits; decide +kernel

theorem case_a_cubic_fitted : Answers 2 3 420 [1, 0, 0, 5, 0, 0, 2] [[534, -2825, 2220, -385], [-180, 1200, -300, 0], [108, 3690, -2550, 420]] [534, -456, 684, 1020, 648, -432, 948] := by unfold Answers Fits; decide +kernel

theorem case_one_window : Answers 2 2 35 [3, -1, 4, 1, -5] [[52, 71, -30]] [52, 93, 74, -5, -144] := by unfold Answers Fits; decide +kernel

theorem case_a_click : Answers 3 2 84 [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] [[-6, 6, 0], [-12, 21, -3], [-8, 24, -4], [6, 15, -3], [30, -6, 0]] [-6, 0, 6, 12, 24, 28, 24, 12, 6, 0, -6] := by unfold Answers Fits; decide +kernel

theorem case_degree_four : Answers 3 4 1386 [1, -1, 2, -2, 3, -3, 4, -4] [[1434, -7963, 7308, -2114, 189], [-1386, 10483, -9240, 2618, -231]] [1434, -1146, 852, 1548, -1122, 1122, 2904, -5016] := by unfold Answers Fits; decide +kernel

end Algoglyph.SavitzkyGolay
