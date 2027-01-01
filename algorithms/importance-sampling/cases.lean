import algorithms.«importance-sampling».algorithm

/-!
# Importance sampling, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/importance-sampling/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_rare_entry`: Answers [0, 0, 0, 1] [50, 30, 18, 2] [1, 1, 1, 1] [100, 400, 600, 800, 900, 200, 700, 300] [0, 1, 2, 3, 3, 0, 2, 1] [1, 50] [1, 50] [1250, 233]
- `case_plain`: Answers [1, 2, 6] [1, 1, 1] [1, 1, 1] [100, 500, 900] [0, 1, 2] [3, 1] [3, 1] [3, 1]
- `case_perfect`: Answers [1, 2, 5] [5, 3, 2] [5, 6, 10] [100, 500, 900, 300] [0, 1, 2, 1] [21, 10] [20, 11] [22, 7]
- `case_one_draw`: Answers [3, 7] [1, 3] [3, 1] [800] [1] [21, 1] [7, 1] [1, 1]
- `case_negative_values`: Answers [-4, 0, 5] [2, 5, 3] [3, 1, 4] [50, 450, 550, 950, 250] [0, 1, 2, 2, 0] [26, 75] [13, 47] [4418, 1945]
- `case_never_asked`: Answers [9, 1, 2] [0, 4, 1] [2, 1, 1] [100, 600, 900, 300] [0, 1, 2, 0] [6, 5] [6, 5] [25, 17]
- `case_never_drawn`: Answers [8, 1, 3] [0, 1, 1] [0, 3, 1] [0, 740, 750, 999] [1, 1, 2, 2] [10, 3] [5, 2] [16, 5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.ImportanceSampling

theorem case_rare_entry : Answers [0, 0, 0, 1] [50, 30, 18, 2] [1, 1, 1, 1] [100, 400, 600, 800, 900, 200, 700, 300] [0, 1, 2, 3, 3, 0, 2, 1] [1, 50] [1, 50] [1250, 233] := by unfold Answers; decide +kernel

theorem case_plain : Answers [1, 2, 6] [1, 1, 1] [1, 1, 1] [100, 500, 900] [0, 1, 2] [3, 1] [3, 1] [3, 1] := by unfold Answers; decide +kernel

theorem case_perfect : Answers [1, 2, 5] [5, 3, 2] [5, 6, 10] [100, 500, 900, 300] [0, 1, 2, 1] [21, 10] [20, 11] [22, 7] := by unfold Answers; decide +kernel

theorem case_one_draw : Answers [3, 7] [1, 3] [3, 1] [800] [1] [21, 1] [7, 1] [1, 1] := by unfold Answers; decide +kernel

theorem case_negative_values : Answers [-4, 0, 5] [2, 5, 3] [3, 1, 4] [50, 450, 550, 950, 250] [0, 1, 2, 2, 0] [26, 75] [13, 47] [4418, 1945] := by unfold Answers; decide +kernel

theorem case_never_asked : Answers [9, 1, 2] [0, 4, 1] [2, 1, 1] [100, 600, 900, 300] [0, 1, 2, 0] [6, 5] [6, 5] [25, 17] := by unfold Answers; decide +kernel

theorem case_never_drawn : Answers [8, 1, 3] [0, 1, 1] [0, 3, 1] [0, 740, 750, 999] [1, 1, 2, 2] [10, 3] [5, 2] [16, 5] := by unfold Answers; decide +kernel

end Algoglyph.ImportanceSampling
