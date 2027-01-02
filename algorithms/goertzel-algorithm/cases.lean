import algorithms.«goertzel-algorithm».algorithm

/-!
# The Goertzel algorithm, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/goertzel-algorithm/cases.json: never edited.
Each reference case is stated to Lean. `answers_of_run` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_quarter_rate_tone`: Answers [1, 0, -1, 0, 1, 0, -1, 0] (0) 16
- `case_quarter_rate_of_a_constant`: Answers [3, 3, 3, 3, 3, 3, 3, 3] (0) 0
- `case_silence`: Answers [0, 0, 0, 0] (0) 0
- `case_impulse`: Answers [0, 0, 5, 0, 0, 0] (1) 25
- `case_sixth_rate_tone`: Answers [2, 1, -1, -2, -1, 1, 2, 1, -1, -2, -1, 1] (1) 144
- `case_third_rate_tone`: Answers [2, -1, -1, 2, -1, -1, 2, -1, -1] (-1) 81
- `case_between_two_bins`: Answers [3, 1, -4, 1, 5, -9, 2, 6] (1) 43
- `case_two_samples`: Answers [7, -2] (-1) 67
- `case_large_samples`: Answers [1000000, -1000000, 1000000, 1000000, -1000000] (0) 5000000000000

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Goertzel

theorem case_quarter_rate_tone : Answers [1, 0, -1, 0, 1, 0, -1, 0] (0) 16 := answers_of_run (by decide +kernel)

theorem case_quarter_rate_of_a_constant : Answers [3, 3, 3, 3, 3, 3, 3, 3] (0) 0 := answers_of_run (by decide +kernel)

theorem case_silence : Answers [0, 0, 0, 0] (0) 0 := answers_of_run (by decide +kernel)

theorem case_impulse : Answers [0, 0, 5, 0, 0, 0] (1) 25 := answers_of_run (by decide +kernel)

theorem case_sixth_rate_tone : Answers [2, 1, -1, -2, -1, 1, 2, 1, -1, -2, -1, 1] (1) 144 := answers_of_run (by decide +kernel)

theorem case_third_rate_tone : Answers [2, -1, -1, 2, -1, -1, 2, -1, -1] (-1) 81 := answers_of_run (by decide +kernel)

theorem case_between_two_bins : Answers [3, 1, -4, 1, 5, -9, 2, 6] (1) 43 := answers_of_run (by decide +kernel)

theorem case_two_samples : Answers [7, -2] (-1) 67 := answers_of_run (by decide +kernel)

theorem case_large_samples : Answers [1000000, -1000000, 1000000, 1000000, -1000000] (0) 5000000000000 := answers_of_run (by decide +kernel)

end Algoglyph.Goertzel
