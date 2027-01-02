import algorithms.«flanger-chorus».algorithm

/-!
# Flanger and chorus, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/flanger-chorus/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_still_echo`: Answers 4 [3, 1] [0, 1] [1, 2] [0, 1] [4, 0, 0, 0, 0] [4, 0, 0, 2, 0] [1, 1, 1, 1, 1]
- `case_moving_click`: Answers 8 [1, 1] [2, 1] [1, 1] [0, 1] [8, 0, 0, 0, 8, 0, 0, 0] [8, 4, 8, 4, 8, 0, 8, 0] [1, 1, 1, 1, 1, 1, 1, 1]
- `case_between_samples`: Answers 2 [3, 2] [0, 1] [1, 1] [0, 1] [2, 4, -6, 8] [2, 5, -3, 7] [1, 1, 1, 1]
- `case_turned_round`: Answers 4 [1, 1] [1, 1] [-1, 1] [0, 1] [1, 1, 1, 1, 1, 1] [1, 1, 0, 0, 0, 0] [1, 2, 1, 1, 1, 1]
- `case_fed_back`: Answers 4 [1, 1] [1, 1] [1, 1] [1, 2] [16, 0, 0, 0, 0, 0] [16, 8, 16, 6, 3, 9] [1, 1, 1, 1, 1, 4]
- `case_copy_only_late`: Answers 5 [7, 1] [2, 1] [1, 1] [1, 4] [3, -1, 2] [3, -1, 2] [1, 1, 1]
- `case_all_at_once`: Answers 3 [5, 4] [1, 1] [-1, 2] [-1, 2] [4, -8, 0, 12, 4] [4, -49, -215, 5215, 113867] [1, 6, 144, 384, 27648]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.FlangerChorus

theorem case_still_echo : Answers 4 [3, 1] [0, 1] [1, 2] [0, 1] [4, 0, 0, 0, 0] [4, 0, 0, 2, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_moving_click : Answers 8 [1, 1] [2, 1] [1, 1] [0, 1] [8, 0, 0, 0, 8, 0, 0, 0] [8, 4, 8, 4, 8, 0, 8, 0] [1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_between_samples : Answers 2 [3, 2] [0, 1] [1, 1] [0, 1] [2, 4, -6, 8] [2, 5, -3, 7] [1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_turned_round : Answers 4 [1, 1] [1, 1] [-1, 1] [0, 1] [1, 1, 1, 1, 1, 1] [1, 1, 0, 0, 0, 0] [1, 2, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_fed_back : Answers 4 [1, 1] [1, 1] [1, 1] [1, 2] [16, 0, 0, 0, 0, 0] [16, 8, 16, 6, 3, 9] [1, 1, 1, 1, 1, 4] := by unfold Answers; decide +kernel

theorem case_copy_only_late : Answers 5 [7, 1] [2, 1] [1, 1] [1, 4] [3, -1, 2] [3, -1, 2] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_all_at_once : Answers 3 [5, 4] [1, 1] [-1, 2] [-1, 2] [4, -8, 0, 12, 4] [4, -49, -215, 5215, 113867] [1, 6, 144, 384, 27648] := by unfold Answers; decide +kernel

end Algoglyph.FlangerChorus
