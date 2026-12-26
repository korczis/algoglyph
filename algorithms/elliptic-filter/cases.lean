import algorithms.«elliptic-filter».algorithm

/-!
# Elliptic filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/elliptic-filter/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_a_step_in_and_out`: Answers 3 0 1 1 4 7 4 7 [1, 1, 1, 0, 0] [161, 5411, 5920313, 53323928, 10442440344] [715, 7865, 5623475, 61858225, 44228630875]
- `case_one_pole`: Answers 1 0 1 1 2 1 1 1 [3, 0, 0, 0, 3] [2, 4, -4, 4, 158] [1, 3, 9, 27, 81]
- `case_one_pole_lower`: Answers 1 0 1 2 2 1 1 1 [5, 0, 0, 0, 0, 0] [5, 5, 0, 0, 0, 0] [2, 2, 1, 1, 1, 1]
- `case_highpass_one_pole`: Answers 1 1 1 1 2 1 1 1 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243]
- `case_highpass_of_order_three`: Answers 3 1 1 1 4 7 4 7 [1, 1, 1, 0, 0] [161, -1869, 715113, -8192072, 7397398344] [715, 7865, 5623475, 61858225, 44228630875]
- `case_deep_ripple`: Answers 3 0 3 1 1 3 5 9 [1, 0, 0, 0, 0] [481, 379361, -2732080, -6513740480, 6000329507120] [1122, 629442, 176558481, 99049307841, 55566661698801]
- `case_highpass_lower`: Answers 3 1 1 2 4 7 4 7 [2, -1, 0, 3] [994, -2327129, 1162676284, 3068980253311] [1185, 1404225, 1664006625, 1971847850625]
- `case_lower_edge`: Answers 3 0 1 2 6 11 6 11 [1, -1, 1, -1] [11, 2068, 1895641, 1087988473] [133, 17689, 11763185, 7822518025]
- `case_one_sample`: Answers 3 0 1 3 3 10 3 5 [5] [465] [1991]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.EllipticFilter

theorem case_a_step_in_and_out : Answers 3 0 1 1 4 7 4 7 [1, 1, 1, 0, 0] [161, 5411, 5920313, 53323928, 10442440344] [715, 7865, 5623475, 61858225, 44228630875] := by unfold Answers; decide +kernel

theorem case_one_pole : Answers 1 0 1 1 2 1 1 1 [3, 0, 0, 0, 3] [2, 4, -4, 4, 158] [1, 3, 9, 27, 81] := by unfold Answers; decide +kernel

theorem case_one_pole_lower : Answers 1 0 1 2 2 1 1 1 [5, 0, 0, 0, 0, 0] [5, 5, 0, 0, 0, 0] [2, 2, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_highpass_one_pole : Answers 1 1 1 1 2 1 1 1 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243] := by unfold Answers; decide +kernel

theorem case_highpass_of_order_three : Answers 3 1 1 1 4 7 4 7 [1, 1, 1, 0, 0] [161, -1869, 715113, -8192072, 7397398344] [715, 7865, 5623475, 61858225, 44228630875] := by unfold Answers; decide +kernel

theorem case_deep_ripple : Answers 3 0 3 1 1 3 5 9 [1, 0, 0, 0, 0] [481, 379361, -2732080, -6513740480, 6000329507120] [1122, 629442, 176558481, 99049307841, 55566661698801] := by unfold Answers; decide +kernel

theorem case_highpass_lower : Answers 3 1 1 2 4 7 4 7 [2, -1, 0, 3] [994, -2327129, 1162676284, 3068980253311] [1185, 1404225, 1664006625, 1971847850625] := by unfold Answers; decide +kernel

theorem case_lower_edge : Answers 3 0 1 2 6 11 6 11 [1, -1, 1, -1] [11, 2068, 1895641, 1087988473] [133, 17689, 11763185, 7822518025] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers 3 0 1 3 3 10 3 5 [5] [465] [1991] := by unfold Answers; decide +kernel

end Algoglyph.EllipticFilter
