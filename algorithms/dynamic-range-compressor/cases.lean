import algorithms.«dynamic-range-compressor».algorithm

/-!
# Dynamic range compressor, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/dynamic-range-compressor/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_loud_then_soft`: Answers (-20) [4, 1] [1, 2] [3, 4] [-20, -20, 0, 0, 0, 0, -20, -20, -20] [0, 0, 15, 45, 105, 225, 675, 2025, 6075] [1, 1, 2, 4, 8, 16, 64, 256, 1024]
- `case_at_once`: Answers (-20) [2, 1] [0, 1] [0, 1] [-40, -20, 0, 20] [0, 0, 10, 20] [1, 1, 1, 1]
- `case_ratio_one`: Answers (-40) [1, 1] [1, 2] [1, 2] [0, 20, -20] [0, 0, 0] [1, 1, 1]
- `case_all_below`: Answers (0) [8, 1] [1, 2] [1, 2] [-60, -40, -20] [0, 0, 0] [1, 1, 1]
- `case_limiter`: Answers (0) [100, 1] [1, 4] [1, 2] [0, 0, 20, 20, -40] [0, 0, 297, 297, 297] [1, 1, 20, 16, 32]
- `case_slow_release`: Answers (-10) [3, 1] [0, 1] [9, 10] [20, -60, -60, -60] [20, 18, 81, 729] [1, 1, 5, 50]
- `case_part_ratio`: Answers (-30) [3, 2] [1, 5] [4, 5] [0, -20, 0, -20] [8, 106, 706, 3074] [1, 15, 75, 375]
- `case_one_sample`: Answers (-12) [4, 1] [2, 3] [1, 2] [0] [3] [1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DynamicRangeCompressor

theorem case_loud_then_soft : Answers (-20) [4, 1] [1, 2] [3, 4] [-20, -20, 0, 0, 0, 0, -20, -20, -20] [0, 0, 15, 45, 105, 225, 675, 2025, 6075] [1, 1, 2, 4, 8, 16, 64, 256, 1024] := by unfold Answers; decide +kernel

theorem case_at_once : Answers (-20) [2, 1] [0, 1] [0, 1] [-40, -20, 0, 20] [0, 0, 10, 20] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_ratio_one : Answers (-40) [1, 1] [1, 2] [1, 2] [0, 20, -20] [0, 0, 0] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_all_below : Answers (0) [8, 1] [1, 2] [1, 2] [-60, -40, -20] [0, 0, 0] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_limiter : Answers (0) [100, 1] [1, 4] [1, 2] [0, 0, 20, 20, -40] [0, 0, 297, 297, 297] [1, 1, 20, 16, 32] := by unfold Answers; decide +kernel

theorem case_slow_release : Answers (-10) [3, 1] [0, 1] [9, 10] [20, -60, -60, -60] [20, 18, 81, 729] [1, 1, 5, 50] := by unfold Answers; decide +kernel

theorem case_part_ratio : Answers (-30) [3, 2] [1, 5] [4, 5] [0, -20, 0, -20] [8, 106, 706, 3074] [1, 15, 75, 375] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers (-12) [4, 1] [2, 3] [1, 2] [0] [3] [1] := by unfold Answers; decide +kernel

end Algoglyph.DynamicRangeCompressor
