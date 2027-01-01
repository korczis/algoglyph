import algorithms.«chebyshev-filter».algorithm

/-!
# Chebyshev filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/chebyshev-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_step_in_and_out`: Answers 3 0 1 1 1 2 [1, 1, 1, 1, 0, 0, 0, 0] [2, 26, 706, 2218, 23888, 31664, -4976, -214928] [15, 45, 675, 2025, 30375, 91125, 1366875, 4100625]
- `case_one_pole`: Answers 1 0 1 1 2 1 [3, 0, 0, 0, 3] [2, 4, -4, 4, 158] [1, 3, 9, 27, 81]
- `case_one_pole_lower`: Answers 1 0 1 2 2 1 [5, 0, 0, 0, 0, 0] [5, 5, 0, 0, 0, 0] [2, 2, 1, 1, 1, 1]
- `case_highpass_one_pole`: Answers 1 1 1 1 2 1 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243]
- `case_highpass_of_order_three`: Answers 3 1 1 1 1 2 [1, 1, 1, 1, 0, 0] [2, -14, 106, 218, -6112, 21664] [15, 45, 675, 2025, 30375, 91125]
- `case_deep_ripple`: Answers 3 0 1 1 1 4 [1, 0, 0, 0, 0] [13, 2704, 600496, 13992368, -1077475568] [165, 9075, 1497375, 82355625, 13588678125]
- `case_highpass_lower`: Answers 3 1 1 2 1 2 [2, -1, 0, 0, 3] [2, -5, 8, 1, 29] [3, 3, 9, 3, 27]
- `case_above_a_quarter`: Answers 3 0 2 1 1 2 [1, -1, 1, -1, 1, -1] [1, 1, -2, 0, 4, -4] [3, 3, 9, 1, 27, 27]
- `case_one_sample`: Answers 3 0 1 2 1 2 [5] [1] [6]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.ChebyshevFilter

theorem case_a_step_in_and_out : Answers 3 0 1 1 1 2 [1, 1, 1, 1, 0, 0, 0, 0] [2, 26, 706, 2218, 23888, 31664, -4976, -214928] [15, 45, 675, 2025, 30375, 91125, 1366875, 4100625] := by unfold Answers; decide +kernel

theorem case_one_pole : Answers 1 0 1 1 2 1 [3, 0, 0, 0, 3] [2, 4, -4, 4, 158] [1, 3, 9, 27, 81] := by unfold Answers; decide +kernel

theorem case_one_pole_lower : Answers 1 0 1 2 2 1 [5, 0, 0, 0, 0, 0] [5, 5, 0, 0, 0, 0] [2, 2, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_highpass_one_pole : Answers 1 1 1 1 2 1 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243] := by unfold Answers; decide +kernel

theorem case_highpass_of_order_three : Answers 3 1 1 1 1 2 [1, 1, 1, 1, 0, 0] [2, -14, 106, 218, -6112, 21664] [15, 45, 675, 2025, 30375, 91125] := by unfold Answers; decide +kernel

theorem case_deep_ripple : Answers 3 0 1 1 1 4 [1, 0, 0, 0, 0] [13, 2704, 600496, 13992368, -1077475568] [165, 9075, 1497375, 82355625, 13588678125] := by unfold Answers; decide +kernel

theorem case_highpass_lower : Answers 3 1 1 2 1 2 [2, -1, 0, 0, 3] [2, -5, 8, 1, 29] [3, 3, 9, 3, 27] := by unfold Answers; decide +kernel

theorem case_above_a_quarter : Answers 3 0 2 1 1 2 [1, -1, 1, -1, 1, -1] [1, 1, -2, 0, 4, -4] [3, 3, 9, 1, 27, 27] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers 3 0 1 2 1 2 [5] [1] [6] := by unfold Answers; decide +kernel

end Algoglyph.ChebyshevFilter
