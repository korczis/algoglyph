import algorithms.«polyphase-resampler».algorithm

/-!
# Polyphase rational resampling, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/polyphase-resampler/cases.json: never edited.
Each reference case is stated to Lean. `answers_of` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_every_sample_twice`: Answers 2 1 [1, 1] [5, -2, 7] [5, 5, -2, -2, 7, 7]
- `case_between_two_samples`: Answers 2 1 [1, 2, 1] [4, 6, 8, 2] [4, 8, 10, 12, 14, 16, 10, 4]
- `case_three_for_two`: Answers 3 2 [1, 2, 3, 2, 1] [0, 3, 6, 3, 0, -3] [0, 0, 6, 12, 18, 12, 6, 0, -6]
- `case_three_for_five`: Answers 3 5 [1, 2, 3, 3, 3, 2, 1] [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] [1, 8, 17, 25, 33, 42]
- `case_down_only`: Answers 1 3 [1, 1, 1] [1, 2, 3, 4, 5, 6, 7] [1, 9, 18]
- `case_nothing_changes`: Answers 1 1 [1] [3, -1, 4] [3, -1, 4]
- `case_a_filter_shorter_than_up`: Answers 4 1 [2, 1] [9, 8] [18, 9, 0, 0, 16, 8, 0, 0]
- `case_more_taps_than_signal`: Answers 2 3 [1, -1, 2, -2, 3, -3, 4] [2, -3] [2, -1]
- `case_a_common_factor`: Answers 4 2 [1, 2, 3, 4, 3, 2, 1] [1, 0, -1, 0] [1, 3, 3, 1, -1, -3, -3, -1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.PolyphaseResampler

theorem case_every_sample_twice : Answers 2 1 [1, 1] [5, -2, 7] [5, 5, -2, -2, 7, 7] := answers_of (by decide +kernel)

theorem case_between_two_samples : Answers 2 1 [1, 2, 1] [4, 6, 8, 2] [4, 8, 10, 12, 14, 16, 10, 4] := answers_of (by decide +kernel)

theorem case_three_for_two : Answers 3 2 [1, 2, 3, 2, 1] [0, 3, 6, 3, 0, -3] [0, 0, 6, 12, 18, 12, 6, 0, -6] := answers_of (by decide +kernel)

theorem case_three_for_five : Answers 3 5 [1, 2, 3, 3, 3, 2, 1] [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] [1, 8, 17, 25, 33, 42] := answers_of (by decide +kernel)

theorem case_down_only : Answers 1 3 [1, 1, 1] [1, 2, 3, 4, 5, 6, 7] [1, 9, 18] := answers_of (by decide +kernel)

theorem case_nothing_changes : Answers 1 1 [1] [3, -1, 4] [3, -1, 4] := answers_of (by decide +kernel)

theorem case_a_filter_shorter_than_up : Answers 4 1 [2, 1] [9, 8] [18, 9, 0, 0, 16, 8, 0, 0] := answers_of (by decide +kernel)

theorem case_more_taps_than_signal : Answers 2 3 [1, -1, 2, -2, 3, -3, 4] [2, -3] [2, -1] := answers_of (by decide +kernel)

theorem case_a_common_factor : Answers 4 2 [1, 2, 3, 4, 3, 2, 1] [1, 0, -1, 0] [1, 3, 3, 1, -1, -3, -3, -1] := answers_of (by decide +kernel)

end Algoglyph.PolyphaseResampler
