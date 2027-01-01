import algorithms.«alias-method».algorithm

/-!
# Alias method, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/alias-method/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_to_four`: Answers [1, 2, 3, 4] [4, 8, 10, 10] [3, 2, 2, 3]
- `case_fair`: Answers [1, 1, 1] [3, 3, 3] [0, 1, 2]
- `case_never_drawn`: Answers [0, 5] [0, 5] [1, 1]
- `case_one_heavy`: Answers [1, 1, 1, 1, 12] [5, 5, 5, 5, 16] [4, 4, 4, 4, 4]
- `case_rich_turns_poor`: Answers [2, 9, 9, 2, 3] [10, 25, 20, 10, 15] [2, 1, 1, 1, 2]
- `case_two_dice`: Answers [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1] [11, 22, 33, 36, 35, 35, 30, 30, 33, 22, 11] [5, 4, 4, 3, 3, 3, 3, 5, 4, 7, 6]
- `case_zeros_among`: Answers [0, 3, 0, 0, 1] [0, 3, 0, 0, 4] [1, 4, 1, 1, 4]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.AliasMethod

theorem case_one_to_four : Answers [1, 2, 3, 4] [4, 8, 10, 10] [3, 2, 2, 3] := by unfold Answers; decide +kernel

theorem case_fair : Answers [1, 1, 1] [3, 3, 3] [0, 1, 2] := by unfold Answers; decide +kernel

theorem case_never_drawn : Answers [0, 5] [0, 5] [1, 1] := by unfold Answers; decide +kernel

theorem case_one_heavy : Answers [1, 1, 1, 1, 12] [5, 5, 5, 5, 16] [4, 4, 4, 4, 4] := by unfold Answers; decide +kernel

theorem case_rich_turns_poor : Answers [2, 9, 9, 2, 3] [10, 25, 20, 10, 15] [2, 1, 1, 1, 2] := by unfold Answers; decide +kernel

theorem case_two_dice : Answers [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1] [11, 22, 33, 36, 35, 35, 30, 30, 33, 22, 11] [5, 4, 4, 3, 3, 3, 3, 5, 4, 7, 6] := by unfold Answers; decide +kernel

theorem case_zeros_among : Answers [0, 3, 0, 0, 1] [0, 3, 0, 0, 4] [1, 4, 1, 1, 4] := by unfold Answers; decide +kernel

end Algoglyph.AliasMethod
