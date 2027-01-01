import algorithms.«dynamic-time-warping».algorithm

/-!
# Dynamic time warping, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/dynamic-time-warping/cases.json: never edited.
Each reference case is stated to Lean. `answers_of_table` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_identical`: Answers [1, 2, 3, 2, 1] [1, 2, 3, 2, 1] 4 0 25
- `case_repeated_frame`: Answers [1, 2, 3] [1, 2, 2, 3] 4 0 12
- `case_lock_step`: Answers [1, 3, 2, 5] [2, 3.5, 1, 4.5] 0 3 4
- `case_constant_offset`: Answers [0, 0] [1, 1] 2 2 4
- `case_example`: Answers [0, 1.5, 3.25, 4, 3.5, 1.25, 0] [0, 0.25, 1.5, 3, 4, 4.25, 3.5, 1, 0.5] 3 1.5 45
- `case_warped_sine`: Answers [0, 8, 16, 24, 31.75, 39.25, 46.5, 53.5, 60, 66.25, 72, 77.5, 82.25, 86.5, 90.25, 93.5, 96, 98, 99.25, 100, 100, 99.25, 98, 96, 93.5, 90.25, 86.5, 82.25, 77.5, 72, 66.25, 60, 53.5, 46.5, 39.25, 31.75, 24, 16, 8, 0] [0, 0.75, 2.25, 4, 6.25, 8.75, 11.5, 14.5, 17.75, 21.25, 24.75, 28.5, 32.25, 36.25, 40.25, 44.5, 48.5, 52.75, 56.75, 61, 65, 69, 73, 76.75, 80.25, 83.5, 86.75, 89.5, 92.25, 94.5, 96.5, 98, 99, 99.75, 100, 99.75, 99, 97.75, 96, 93.75, 90.75, 87.5, 83.5, 79, 73.75, 68.25, 62.25, 55.75, 48.75, 41.25, 33.5, 25.5, 17.25, 8.75, 0] 60 72.75 2200
- `case_tight_band`: Answers [0, 8, 16, 24, 31.75, 39.25, 46.5, 53.5, 60, 66.25, 72, 77.5, 82.25, 86.5, 90.25, 93.5, 96, 98, 99.25, 100, 100, 99.25, 98, 96, 93.5, 90.25, 86.5, 82.25, 77.5, 72, 66.25, 60, 53.5, 46.5, 39.25, 31.75, 24, 16, 8, 0] [0, 0.75, 2.25, 4, 6.25, 8.75, 11.5, 14.5, 17.75, 21.25, 24.75, 28.5, 32.25, 36.25, 40.25, 44.5, 48.5, 52.75, 56.75, 61, 65, 69, 73, 76.75, 80.25, 83.5, 86.75, 89.5, 92.25, 94.5, 96.5, 98, 99, 99.75, 100, 99.75, 99, 97.75, 96, 93.75, 90.75, 87.5, 83.5, 79, 73.75, 68.25, 62.25, 55.75, 48.75, 41.25, 33.5, 25.5, 17.25, 8.75, 0] 3 390.5 322

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DynamicTimeWarping

theorem case_identical : Answers [1, 2, 3, 2, 1] [1, 2, 3, 2, 1] 4 0 25 := answers_of_table (by decide +kernel)

theorem case_repeated_frame : Answers [1, 2, 3] [1, 2, 2, 3] 4 0 12 := answers_of_table (by decide +kernel)

theorem case_lock_step : Answers [1, 3, 2, 5] [2, 3.5, 1, 4.5] 0 3 4 := answers_of_table (by decide +kernel)

theorem case_constant_offset : Answers [0, 0] [1, 1] 2 2 4 := answers_of_table (by decide +kernel)

theorem case_example : Answers [0, 1.5, 3.25, 4, 3.5, 1.25, 0] [0, 0.25, 1.5, 3, 4, 4.25, 3.5, 1, 0.5] 3 1.5 45 := answers_of_table (by decide +kernel)

theorem case_warped_sine : Answers [0, 8, 16, 24, 31.75, 39.25, 46.5, 53.5, 60, 66.25, 72, 77.5, 82.25, 86.5, 90.25, 93.5, 96, 98, 99.25, 100, 100, 99.25, 98, 96, 93.5, 90.25, 86.5, 82.25, 77.5, 72, 66.25, 60, 53.5, 46.5, 39.25, 31.75, 24, 16, 8, 0] [0, 0.75, 2.25, 4, 6.25, 8.75, 11.5, 14.5, 17.75, 21.25, 24.75, 28.5, 32.25, 36.25, 40.25, 44.5, 48.5, 52.75, 56.75, 61, 65, 69, 73, 76.75, 80.25, 83.5, 86.75, 89.5, 92.25, 94.5, 96.5, 98, 99, 99.75, 100, 99.75, 99, 97.75, 96, 93.75, 90.75, 87.5, 83.5, 79, 73.75, 68.25, 62.25, 55.75, 48.75, 41.25, 33.5, 25.5, 17.25, 8.75, 0] 60 72.75 2200 := answers_of_table (by decide +kernel)

theorem case_tight_band : Answers [0, 8, 16, 24, 31.75, 39.25, 46.5, 53.5, 60, 66.25, 72, 77.5, 82.25, 86.5, 90.25, 93.5, 96, 98, 99.25, 100, 100, 99.25, 98, 96, 93.5, 90.25, 86.5, 82.25, 77.5, 72, 66.25, 60, 53.5, 46.5, 39.25, 31.75, 24, 16, 8, 0] [0, 0.75, 2.25, 4, 6.25, 8.75, 11.5, 14.5, 17.75, 21.25, 24.75, 28.5, 32.25, 36.25, 40.25, 44.5, 48.5, 52.75, 56.75, 61, 65, 69, 73, 76.75, 80.25, 83.5, 86.75, 89.5, 92.25, 94.5, 96.5, 98, 99, 99.75, 100, 99.75, 99, 97.75, 96, 93.75, 90.75, 87.5, 83.5, 79, 73.75, 68.25, 62.25, 55.75, 48.75, 41.25, 33.5, 25.5, 17.25, 8.75, 0] 3 390.5 322 := answers_of_table (by decide +kernel)

end Algoglyph.DynamicTimeWarping
