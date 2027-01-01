import algorithms.«halfband-decimation».algorithm

/-!
# The half-band decimation filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/halfband-decimation/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_the_shortest`: Answers 2 [1] [1, 2, 3, 4, 5, 6] [4, 12, 20]
- `case_seven_coefficients`: Answers 16 [9, -1] [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] [-1, 6, 63, 128, 192, 256]
- `case_a_constant`: Answers 16 [9, -1] [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] [-5, 120, 165, 160, 160, 160]
- `case_the_fastest_alternation`: Answers 16 [9, -1] [3, -3, 3, -3, 3, -3, 3, -3, 3, -3, 3, -3] [3, 24, -3, 0, 0, 0]
- `case_one_kick_on_the_middle`: Answers 16 [9, -1] [0, 0, 1, 0, 0, 0, 0, 0, 0, 0] [0, 0, 16, 0, 0]
- `case_one_kick_beside_it`: Answers 16 [9, -1] [0, 0, 0, 1, 0, 0, 0, 0, 0, 0] [0, -1, 9, 9, -1]
- `case_eleven_coefficients`: Answers 256 [150, -25, 3] [2, -1, 4, 0, -3, 5, 1, 1, -2, 6, 0, 7] [-3, 25, 377, 752, 0, 1024]
- `case_one_sample_over`: Answers 2 [1] [4, 4, 4] [12]
- `case_a_filter_that_does_not_add_up`: Answers 4 [1, 1] [1, 1, 1, 1, 1, 1, 1, 1] [1, 6, 7, 8]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.HalfbandDecimation

theorem case_the_shortest : Answers 2 [1] [1, 2, 3, 4, 5, 6] [4, 12, 20] := by unfold Answers; decide +kernel

theorem case_seven_coefficients : Answers 16 [9, -1] [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] [-1, 6, 63, 128, 192, 256] := by unfold Answers; decide +kernel

theorem case_a_constant : Answers 16 [9, -1] [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] [-5, 120, 165, 160, 160, 160] := by unfold Answers; decide +kernel

theorem case_the_fastest_alternation : Answers 16 [9, -1] [3, -3, 3, -3, 3, -3, 3, -3, 3, -3, 3, -3] [3, 24, -3, 0, 0, 0] := by unfold Answers; decide +kernel

theorem case_one_kick_on_the_middle : Answers 16 [9, -1] [0, 0, 1, 0, 0, 0, 0, 0, 0, 0] [0, 0, 16, 0, 0] := by unfold Answers; decide +kernel

theorem case_one_kick_beside_it : Answers 16 [9, -1] [0, 0, 0, 1, 0, 0, 0, 0, 0, 0] [0, -1, 9, 9, -1] := by unfold Answers; decide +kernel

theorem case_eleven_coefficients : Answers 256 [150, -25, 3] [2, -1, 4, 0, -3, 5, 1, 1, -2, 6, 0, 7] [-3, 25, 377, 752, 0, 1024] := by unfold Answers; decide +kernel

theorem case_one_sample_over : Answers 2 [1] [4, 4, 4] [12] := by unfold Answers; decide +kernel

theorem case_a_filter_that_does_not_add_up : Answers 4 [1, 1] [1, 1, 1, 1, 1, 1, 1, 1] [1, 6, 7, 8] := by unfold Answers; decide +kernel

end Algoglyph.HalfbandDecimation
