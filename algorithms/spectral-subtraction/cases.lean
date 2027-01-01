import algorithms.«spectral-subtraction».algorithm

/-!
# Spectral subtraction, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/spectral-subtraction/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_nothing_taken`: Answers 4 [0, 1] [0, 1] [3, 8, 0, 0, 5, 0, 4, -6] [4, 4, 4] [1, 1, 1] [3, 8, 0, 0, 5, 0, 4, -6] [1, 1, 1, 1, 1, 1, 1, 1]
- `case_noise_alone`: Answers 8 [1, 1] [0, 1] [4, 0, -4, 0, 4, 0, -4, 0] [4, 4, 4] [1, 1, 1] [0, 0, 0, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 1, 1, 1]
- `case_voice_over_hum`: Answers 8 [1, 1] [0, 1] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [0, 0, 0, 0, 0, 0, -1, 5, 616, 612, -8, 73, 16, 111, 0, 21] [1, 1, 1, 1, 1, 1, 13, 13, 65, 65, 5, 5, 5, 10, 1, 2]
- `case_a_tenth_left`: Answers 8 [1, 1] [1, 10] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [1, 0, -1, 0, 1, 0, -18, 5, 616, 612, -8, 73, 16, 221, 0, 211] [5, 1, 5, 1, 5, 1, 65, 13, 65, 65, 5, 5, 5, 20, 1, 20]
- `case_twice_the_noise`: Answers 8 [2, 1] [1, 4] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [1, 0, -1, 0, 1, 0, -17, 10, 731, 227, -3, 91, 5, 19, 0, 61] [2, 1, 2, 1, 2, 1, 26, 13, 104, 26, 8, 8, 2, 2, 1, 8]
- `case_silence_first`: Answers 4 [1, 1] [0, 1] [0, 0, 0, 0, 3, 8, 8, -4, 0, 6] [0, 0, 0] [1, 1, 1] [0, 0, 0, 0, 3, 8, 8, -4, 0, 6] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
- `case_changing_noise`: Answers 8 [1, 2] [1, 4] [-4, -6, -8, -6, -6, -6, -4, -6, 4] [12, 6, 4] [1, 1, 3] [-277, -629, -29, -19, -19, -17, -77, -829, 587] [240, 240, 6, 6, 6, 6, 240, 240, 240]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.SpectralSubtraction

theorem case_nothing_taken : Answers 4 [0, 1] [0, 1] [3, 8, 0, 0, 5, 0, 4, -6] [4, 4, 4] [1, 1, 1] [3, 8, 0, 0, 5, 0, 4, -6] [1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_noise_alone : Answers 8 [1, 1] [0, 1] [4, 0, -4, 0, 4, 0, -4, 0] [4, 4, 4] [1, 1, 1] [0, 0, 0, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_voice_over_hum : Answers 8 [1, 1] [0, 1] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [0, 0, 0, 0, 0, 0, -1, 5, 616, 612, -8, 73, 16, 111, 0, 21] [1, 1, 1, 1, 1, 1, 13, 13, 65, 65, 5, 5, 5, 10, 1, 2] := by unfold Answers; decide +kernel

theorem case_a_tenth_left : Answers 8 [1, 1] [1, 10] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [1, 0, -1, 0, 1, 0, -18, 5, 616, 612, -8, 73, 16, 221, 0, 211] [5, 1, 5, 1, 5, 1, 65, 13, 65, 65, 5, 5, 5, 20, 1, 20] := by unfold Answers; decide +kernel

theorem case_twice_the_noise : Answers 8 [2, 1] [1, 4] [2, 0, -2, 0, 2, 0, -2, 0, 12, 10, -3, 18, 4, 12, 0, 14] [2, 2, 2] [1, 1, 1] [1, 0, -1, 0, 1, 0, -17, 10, 731, 227, -3, 91, 5, 19, 0, 61] [2, 1, 2, 1, 2, 1, 26, 13, 104, 26, 8, 8, 2, 2, 1, 8] := by unfold Answers; decide +kernel

theorem case_silence_first : Answers 4 [1, 1] [0, 1] [0, 0, 0, 0, 3, 8, 8, -4, 0, 6] [0, 0, 0] [1, 1, 1] [0, 0, 0, 0, 3, 8, 8, -4, 0, 6] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_changing_noise : Answers 8 [1, 2] [1, 4] [-4, -6, -8, -6, -6, -6, -4, -6, 4] [12, 6, 4] [1, 1, 3] [-277, -629, -29, -19, -19, -17, -77, -829, 587] [240, 240, 6, 6, 6, 6, 240, 240, 240] := by unfold Answers; decide +kernel

end Algoglyph.SpectralSubtraction
