import algorithms.«ca-cfar».algorithm

/-!
# Cell-averaging CFAR detection, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/ca-cfar/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_one_loud_cell`: Answers [1, 4] [0, 3, 1] 0 1 [1, 9, 1, 1, 2] [27, 2, 10, 3, 3] [1]
- `case_guard_keeps_the_skirt_out`: Answers [1, 4] [0, 3, 1] 1 1 [2, 2, 8, 50, 9, 2, 2] [24, 150, 11, 4, 10, 150, 27] [3]
- `case_without_a_guard`: Answers [1, 4] [0, 3, 1] 0 1 [2, 2, 8, 50, 9, 2, 2] [6, 10, 52, 17, 52, 11, 6] [3]
- `case_four_neighbours`: Answers [1, 4096] [0, 0, 63, 15, 7] 0 2 [1, 2, 1, 3, 1, 2, 90, 1, 2, 1, 1] [189, 75, 49, 42, 672, 665, 42, 665, 651, 60, 189] [6]
- `case_loud_noise`: Answers [1, 4096] [0, 0, 63, 15, 7] 0 2 [10, 20, 10, 30, 10, 20, 900, 10, 20, 10, 10] [1890, 750, 490, 420, 6720, 6650, 420, 6650, 6510, 600, 1890] [6]
- `case_silence_around`: Answers [1, 4] [0, 3, 1] 0 1 [0, 0, 5, 0, 0] [0, 5, 0, 5, 0] [2]
- `case_two_targets`: Answers [1, 16] [0, 15, 3] 1 1 [1, 1, 30, 1, 30, 1, 1] [450, 15, 93, 6, 93, 15, 450] []

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CaCfar

theorem case_one_loud_cell : Answers [1, 4] [0, 3, 1] 0 1 [1, 9, 1, 1, 2] [27, 2, 10, 3, 3] [1] := by unfold Answers; decide +kernel

theorem case_guard_keeps_the_skirt_out : Answers [1, 4] [0, 3, 1] 1 1 [2, 2, 8, 50, 9, 2, 2] [24, 150, 11, 4, 10, 150, 27] [3] := by unfold Answers; decide +kernel

theorem case_without_a_guard : Answers [1, 4] [0, 3, 1] 0 1 [2, 2, 8, 50, 9, 2, 2] [6, 10, 52, 17, 52, 11, 6] [3] := by unfold Answers; decide +kernel

theorem case_four_neighbours : Answers [1, 4096] [0, 0, 63, 15, 7] 0 2 [1, 2, 1, 3, 1, 2, 90, 1, 2, 1, 1] [189, 75, 49, 42, 672, 665, 42, 665, 651, 60, 189] [6] := by unfold Answers; decide +kernel

theorem case_loud_noise : Answers [1, 4096] [0, 0, 63, 15, 7] 0 2 [10, 20, 10, 30, 10, 20, 900, 10, 20, 10, 10] [1890, 750, 490, 420, 6720, 6650, 420, 6650, 6510, 600, 1890] [6] := by unfold Answers; decide +kernel

theorem case_silence_around : Answers [1, 4] [0, 3, 1] 0 1 [0, 0, 5, 0, 0] [0, 5, 0, 5, 0] [2] := by unfold Answers; decide +kernel

theorem case_two_targets : Answers [1, 16] [0, 15, 3] 1 1 [1, 1, 30, 1, 30, 1, 1] [450, 15, 93, 6, 93, 15, 450] [] := by unfold Answers; decide +kernel

end Algoglyph.CaCfar
