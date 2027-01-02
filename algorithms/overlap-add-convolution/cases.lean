import algorithms.«overlap-add-convolution».algorithm

/-!
# Overlap-add convolution, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/overlap-add-convolution/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_blocks`: Answers 8 [1, 0, 2] [1, 2, 3, 4, 5, 6, 7] [1, 2, 5, 8, 11, 14, 17, 12, 14]
- `case_click`: Answers 8 [3, -1, 4, 2] [0, 0, 0, 0, 0, 1, 0, 0] [0, 0, 0, 0, 0, 3, -1, 4, 2, 0, 0]
- `case_one_tap`: Answers 2 [2] [1, -2, 3] [2, -4, 6]
- `case_shortest_overlap`: Answers 4 [1, -1] [1, 1, 1, 1, 1, 1, 1] [1, 0, 0, 0, 0, 0, 0, -1]
- `case_shorter_than_the_filter`: Answers 8 [1, 2, 3, 4] [2, 5] [2, 9, 16, 23, 20]
- `case_one_block`: Answers 16 [1, 1, 1] [4, -3, 2, -1] [4, 1, 3, -2, 1, -1]
- `case_cancelled`: Answers 8 [1, 0, 0, -1] [5, 5, 5, 5, 5, 5, 5, 5, 5] [5, 5, 5, 0, 0, 0, 0, 0, 0, -5, -5, -5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.OverlapAddConvolution

theorem case_two_blocks : Answers 8 [1, 0, 2] [1, 2, 3, 4, 5, 6, 7] [1, 2, 5, 8, 11, 14, 17, 12, 14] := by unfold Answers; decide +kernel

theorem case_click : Answers 8 [3, -1, 4, 2] [0, 0, 0, 0, 0, 1, 0, 0] [0, 0, 0, 0, 0, 3, -1, 4, 2, 0, 0] := by unfold Answers; decide +kernel

theorem case_one_tap : Answers 2 [2] [1, -2, 3] [2, -4, 6] := by unfold Answers; decide +kernel

theorem case_shortest_overlap : Answers 4 [1, -1] [1, 1, 1, 1, 1, 1, 1] [1, 0, 0, 0, 0, 0, 0, -1] := by unfold Answers; decide +kernel

theorem case_shorter_than_the_filter : Answers 8 [1, 2, 3, 4] [2, 5] [2, 9, 16, 23, 20] := by unfold Answers; decide +kernel

theorem case_one_block : Answers 16 [1, 1, 1] [4, -3, 2, -1] [4, 1, 3, -2, 1, -1] := by unfold Answers; decide +kernel

theorem case_cancelled : Answers 8 [1, 0, 0, -1] [5, 5, 5, 5, 5, 5, 5, 5, 5] [5, 5, 5, 0, 0, 0, 0, 0, 0, -5, -5, -5] := by unfold Answers; decide +kernel

end Algoglyph.OverlapAddConvolution
