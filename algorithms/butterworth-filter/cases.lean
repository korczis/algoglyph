import algorithms.«butterworth-filter».algorithm

/-!
# Butterworth filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/butterworth-filter/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_step_in_and_out`: Answers 3 0 1 1 [1, 1, 1, 1, 0, 0, 0, 0] [1, 2, 10, 10, 43, 8, -8, -8] [6, 3, 9, 9, 54, 27, 81, 81]
- `case_one_pole`: Answers 1 0 1 1 [4, 0, 0, 0, 2] [2, 2, 0, 0, 1] [1, 1, 1, 1, 1]
- `case_one_pole_lower`: Answers 1 0 1 2 [9, 0, 0, 0, 0, 0] [3, 4, 4, 4, 4, 4] [1, 1, 3, 9, 27, 81]
- `case_highpass_one_pole`: Answers 1 1 1 2 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243]
- `case_highpass_of_order_three`: Answers 3 1 1 1 [1, 1, 1, 1, 0, 0, 0, 0] [1, -1, 1, 1, -11, 8, -8, -8] [6, 3, 9, 9, 54, 27, 81, 81]
- `case_third_order_lower`: Answers 3 0 1 2 [1, 0, 0, 0, 0, 0, 0, 0] [1, 88, 3208, 63064, 682504, 1441624, -95514488, -1939020968] [21, 441, 9261, 194481, 4084101, 85766121, 1801088541, 37822859361]
- `case_highpass_lower`: Answers 3 1 1 3 [2, -1, 0, 0, 3, 0] [27, -621, 648, 8964, 2651265, -72058977] [26, 338, 2197, 28561, 1485172, 38614472]
- `case_above_a_quarter`: Answers 3 0 2 1 [1, -1, 1, -1, 1, -1] [8, 136, -2392, 6376, 414152, -9197624] [21, 441, 9261, 194481, 4084101, 85766121]
- `case_one_sample`: Answers 3 0 1 2 [5] [5] [21]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.ButterworthFilter

theorem case_a_step_in_and_out : Answers 3 0 1 1 [1, 1, 1, 1, 0, 0, 0, 0] [1, 2, 10, 10, 43, 8, -8, -8] [6, 3, 9, 9, 54, 27, 81, 81] := by unfold Answers; decide +kernel

theorem case_one_pole : Answers 1 0 1 1 [4, 0, 0, 0, 2] [2, 2, 0, 0, 1] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_one_pole_lower : Answers 1 0 1 2 [9, 0, 0, 0, 0, 0] [3, 4, 4, 4, 4, 4] [1, 1, 3, 9, 27, 81] := by unfold Answers; decide +kernel

theorem case_highpass_one_pole : Answers 1 1 1 2 [3, 3, 3, 3, 3, 3] [2, 2, 2, 2, 2, 2] [1, 3, 9, 27, 81, 243] := by unfold Answers; decide +kernel

theorem case_highpass_of_order_three : Answers 3 1 1 1 [1, 1, 1, 1, 0, 0, 0, 0] [1, -1, 1, 1, -11, 8, -8, -8] [6, 3, 9, 9, 54, 27, 81, 81] := by unfold Answers; decide +kernel

theorem case_third_order_lower : Answers 3 0 1 2 [1, 0, 0, 0, 0, 0, 0, 0] [1, 88, 3208, 63064, 682504, 1441624, -95514488, -1939020968] [21, 441, 9261, 194481, 4084101, 85766121, 1801088541, 37822859361] := by unfold Answers; decide +kernel

theorem case_highpass_lower : Answers 3 1 1 3 [2, -1, 0, 0, 3, 0] [27, -621, 648, 8964, 2651265, -72058977] [26, 338, 2197, 28561, 1485172, 38614472] := by unfold Answers; decide +kernel

theorem case_above_a_quarter : Answers 3 0 2 1 [1, -1, 1, -1, 1, -1] [8, 136, -2392, 6376, 414152, -9197624] [21, 441, 9261, 194481, 4084101, 85766121] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers 3 0 1 2 [5] [5] [21] := by unfold Answers; decide +kernel

end Algoglyph.ButterworthFilter
