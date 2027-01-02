import algorithms.«matched-filter».algorithm

/-!
# Matched filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/matched-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_biphase_bit`: Answers [0, 0, 1, 1, -1, -1, 0, 0] [1, 1, -1, -1] 4 [-2, 1, 4, 1, -2] [0, 0, 2, 2, 2] 2 [1, 1] [0, 1]
- `case_biphase_bit_turned`: Answers [1, -1, -2, -3, 2, 3, 0, 1] [1, 1, -1, -1] 4 [5, -2, -10, -4, 4] [0, 0, 2, 2, 2] 2 [-5, 2] [1, 1]
- `case_on_off_burst`: Answers [1, 0, 4, 5, 3, 0, 1] [1, 1, 1] 3 [5, 9, 12, 8, 4] [0, 1, 2, 2, 2] 2 [4, 1] [2, 1]
- `case_first_of_two`: Answers [0, 2, 2, 0, 2, 2] [1, 1] 2 [2, 4, 2, 2, 4] [0, 1, 1, 1, 1] 1 [2, 1] [0, 1]
- `case_one_place`: Answers [2, 0, 1] [1, 2, 3] 14 [5] [0] 0 [5, 14] [45, 14]
- `case_nothing_in_common`: Answers [1, 1, 1, 1] [1, -1] 2 [0, 0, 0] [0, 0, 0] 0 [0, 1] [2, 1]
- `case_ramp`: Answers [5, 1, 2, 4, 0] [1, 2, 3] 14 [13, 17, 10] [0, 1, 1] 1 [17, 14] [5, 14]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.MatchedFilter

theorem case_biphase_bit : Answers [0, 0, 1, 1, -1, -1, 0, 0] [1, 1, -1, -1] 4 [-2, 1, 4, 1, -2] [0, 0, 2, 2, 2] 2 [1, 1] [0, 1] := by unfold Answers; decide +kernel

theorem case_biphase_bit_turned : Answers [1, -1, -2, -3, 2, 3, 0, 1] [1, 1, -1, -1] 4 [5, -2, -10, -4, 4] [0, 0, 2, 2, 2] 2 [-5, 2] [1, 1] := by unfold Answers; decide +kernel

theorem case_on_off_burst : Answers [1, 0, 4, 5, 3, 0, 1] [1, 1, 1] 3 [5, 9, 12, 8, 4] [0, 1, 2, 2, 2] 2 [4, 1] [2, 1] := by unfold Answers; decide +kernel

theorem case_first_of_two : Answers [0, 2, 2, 0, 2, 2] [1, 1] 2 [2, 4, 2, 2, 4] [0, 1, 1, 1, 1] 1 [2, 1] [0, 1] := by unfold Answers; decide +kernel

theorem case_one_place : Answers [2, 0, 1] [1, 2, 3] 14 [5] [0] 0 [5, 14] [45, 14] := by unfold Answers; decide +kernel

theorem case_nothing_in_common : Answers [1, 1, 1, 1] [1, -1] 2 [0, 0, 0] [0, 0, 0] 0 [0, 1] [2, 1] := by unfold Answers; decide +kernel

theorem case_ramp : Answers [5, 1, 2, 4, 0] [1, 2, 3] 14 [13, 17, 10] [0, 1, 1] 1 [17, 14] [5, 14] := by unfold Answers; decide +kernel

end Algoglyph.MatchedFilter
