import algorithms.«allpass-phaser».algorithm

/-!
# Allpass phaser, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/allpass-phaser/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_stage`: Answers 1 2 [1, 2] [1, 2] [1, 1] [4, 0, 0, 0] [2, 3, 3, 3] [1, 1, 2, 4]
- `case_sweeping_click`: Answers 2 4 [0, 1] [1, 2] [1, 1] [8, 0, 0, 0, 0, 0] [8, -15, 39, 75, 9, 15] [1, 8, 8, 16, 4, 64]
- `case_plain_delays`: Answers 3 2 [0, 1] [0, 1] [1, 1] [3, 1, -2, 0, 5] [3, 1, -2, 3, 6] [1, 1, 1, 1, 1]
- `case_chain_taken_off`: Answers 2 3 [0, 1] [0, 1] [-1, 1] [1, 1, 1, 1, 1] [1, 1, 0, 0, 0] [1, 1, 1, 1, 1]
- `case_no_mix`: Answers 4 2 [-1, 2] [1, 2] [0, 1] [2, -3, 4] [2, -3, 4] [1, 1, 1]
- `case_through_zero`: Answers 2 4 [-1, 2] [1, 2] [1, 2] [16, 0, 0, 16, 0] [18, 4, 6, 20, 3] [1, 1, 1, 1, 1]
- `case_four_stages`: Answers 4 3 [0, 1] [1, 3] [1, 1] [9, 0, -9, 0] [9, -616, -462821, -21836] [1, 6561, 59049, 6561]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.AllpassPhaser

theorem case_one_stage : Answers 1 2 [1, 2] [1, 2] [1, 1] [4, 0, 0, 0] [2, 3, 3, 3] [1, 1, 2, 4] := by unfold Answers; decide +kernel

theorem case_sweeping_click : Answers 2 4 [0, 1] [1, 2] [1, 1] [8, 0, 0, 0, 0, 0] [8, -15, 39, 75, 9, 15] [1, 8, 8, 16, 4, 64] := by unfold Answers; decide +kernel

theorem case_plain_delays : Answers 3 2 [0, 1] [0, 1] [1, 1] [3, 1, -2, 0, 5] [3, 1, -2, 3, 6] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_chain_taken_off : Answers 2 3 [0, 1] [0, 1] [-1, 1] [1, 1, 1, 1, 1] [1, 1, 0, 0, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_no_mix : Answers 4 2 [-1, 2] [1, 2] [0, 1] [2, -3, 4] [2, -3, 4] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_through_zero : Answers 2 4 [-1, 2] [1, 2] [1, 2] [16, 0, 0, 16, 0] [18, 4, 6, 20, 3] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_four_stages : Answers 4 3 [0, 1] [1, 3] [1, 1] [9, 0, -9, 0] [9, -616, -462821, -21836] [1, 6561, 59049, 6561] := by unfold Answers; decide +kernel

end Algoglyph.AllpassPhaser
