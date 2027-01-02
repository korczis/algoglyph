import algorithms.«am-envelope-detector».algorithm

/-!
# AM envelope detection, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/am-envelope-detector/cases.json: never edited.
Each reference case is stated to Lean. `answers_of` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_single_sample`: Answers [3] [4] 4 [5] 5 1
- `case_a_turning_carrier`: Answers [5, 3, 0, -4, -5, -3, 0, 4] [0, 4, 5, 3, 0, -4, -5, -3] 8 [5, 5, 5, 5, 5, 5, 5, 5] 5 1
- `case_rising_and_falling`: Answers [4, 6, 8, 6, 4] [3, 8, 15, 8, 3] 2 [5, 10, 17, 10, 5] 129 16
- `case_envelope_touching_zero`: Answers [6, 3, 0, 3, 6] [8, 4, 0, 4, 8] 4 [10, 5, 0, 5, 10] 1825 256
- `case_silence_first`: Answers [0, 0, 5, 0, 8] [0, 0, 12, 1, 15] 4 [0, 0, 13, 1, 17] 47 4
- `case_average_of_one`: Answers [3, -6, 20] [-4, 8, 21] 1 [5, 10, 29] 29 1
- `case_nothing_on_the_air`: Answers [0, 0, 0] [0, 0, 0] 16 [0, 0, 0] 0 1
- `case_a_long_average`: Answers [7, -20, 15] [-24, 21, 8] 4096 [25, 29, 17] 104853503 4194304
- `case_every_quadrant`: Answers [-3, 8, -8, 12] [-4, -6, 15, 5] 2 [5, 10, 17, 13] 101 8

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.AmEnvelopeDetector

theorem case_a_single_sample : Answers [3] [4] 4 [5] 5 1 := answers_of (by decide +kernel)

theorem case_a_turning_carrier : Answers [5, 3, 0, -4, -5, -3, 0, 4] [0, 4, 5, 3, 0, -4, -5, -3] 8 [5, 5, 5, 5, 5, 5, 5, 5] 5 1 := answers_of (by decide +kernel)

theorem case_rising_and_falling : Answers [4, 6, 8, 6, 4] [3, 8, 15, 8, 3] 2 [5, 10, 17, 10, 5] 129 16 := answers_of (by decide +kernel)

theorem case_envelope_touching_zero : Answers [6, 3, 0, 3, 6] [8, 4, 0, 4, 8] 4 [10, 5, 0, 5, 10] 1825 256 := answers_of (by decide +kernel)

theorem case_silence_first : Answers [0, 0, 5, 0, 8] [0, 0, 12, 1, 15] 4 [0, 0, 13, 1, 17] 47 4 := answers_of (by decide +kernel)

theorem case_average_of_one : Answers [3, -6, 20] [-4, 8, 21] 1 [5, 10, 29] 29 1 := answers_of (by decide +kernel)

theorem case_nothing_on_the_air : Answers [0, 0, 0] [0, 0, 0] 16 [0, 0, 0] 0 1 := answers_of (by decide +kernel)

theorem case_a_long_average : Answers [7, -20, 15] [-24, 21, 8] 4096 [25, 29, 17] 104853503 4194304 := answers_of (by decide +kernel)

theorem case_every_quadrant : Answers [-3, 8, -8, 12] [-4, -6, 15, 5] 2 [5, 10, 17, 13] 101 8 := answers_of (by decide +kernel)

end Algoglyph.AmEnvelopeDetector
