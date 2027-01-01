import algorithms.«direct-digital-synthesis».algorithm

/-!
# Direct digital synthesis, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/direct-digital-synthesis/cases.json: never edited.
Each reference case is stated to Lean. `answers_of_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_step_a_sample`: Answers 4 1 16 20 3
- `case_odd_word`: Answers 8 37 256 300 55
- `case_a_power_of_two`: Answers 12 64 64 65 0
- `case_quarter_of_the_rate`: Answers 16 16384 4 9 0
- `case_two_bit_register`: Answers 2 1 4 6 1
- `case_wide_register`: Answers 32 429496729 4294967296 512 429496423
- `case_even_word_in_a_wide_register`: Answers 32 429496730 2147483648 33 858993472
- `case_largest_word`: Answers 10 511 1024 100 413
- `case_a_single_sample`: Answers 16 3000 8192 1 0

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DirectDigitalSynthesis

theorem case_one_step_a_sample : Answers 4 1 16 20 3 := answers_of_eq (by decide +kernel)

theorem case_odd_word : Answers 8 37 256 300 55 := answers_of_eq (by decide +kernel)

theorem case_a_power_of_two : Answers 12 64 64 65 0 := answers_of_eq (by decide +kernel)

theorem case_quarter_of_the_rate : Answers 16 16384 4 9 0 := answers_of_eq (by decide +kernel)

theorem case_two_bit_register : Answers 2 1 4 6 1 := answers_of_eq (by decide +kernel)

theorem case_wide_register : Answers 32 429496729 4294967296 512 429496423 := answers_of_eq (by decide +kernel)

theorem case_even_word_in_a_wide_register : Answers 32 429496730 2147483648 33 858993472 := answers_of_eq (by decide +kernel)

theorem case_largest_word : Answers 10 511 1024 100 413 := answers_of_eq (by decide +kernel)

theorem case_a_single_sample : Answers 16 3000 8192 1 0 := answers_of_eq (by decide +kernel)

end Algoglyph.DirectDigitalSynthesis
