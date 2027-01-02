import algorithms.«digital-pll».algorithm

/-!
# The digital phase-locked loop, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/digital-pll/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_already_locked`: Answers 1 1 4 (0) (0) 16 5 (0) (0) 1
- `case_a_phase_behind`: Answers 1 1 4 (0) (2) 16 7 (-54) (-27) 2048
- `case_a_frequency_to_find`: Answers 2 1 4 (1) (0) 16 9 (-8279) (69585) 1048576
- `case_deadbeat`: Answers 1 1 1 (3) (1) 16 2 (0) (3) 16
- `case_a_tone_below`: Answers 2 1 4 (-1) (1) 16 8 (8641) (-73815) 1048576
- `case_a_swinging_loop`: Answers 1 1 2 (1) (0) 32 11 (1) (32) 1024
- `case_a_slow_loop`: Answers 1 1 16 (1) (0) 64 7 (1694250) (500663) 33554432
- `case_one_sample`: Answers 1 1 2 (1) (-3) 16 0 (-3) (0) 16

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DigitalPll

theorem case_already_locked : Answers 1 1 4 (0) (0) 16 5 (0) (0) 1 := by unfold Answers; decide +kernel

theorem case_a_phase_behind : Answers 1 1 4 (0) (2) 16 7 (-54) (-27) 2048 := by unfold Answers; decide +kernel

theorem case_a_frequency_to_find : Answers 2 1 4 (1) (0) 16 9 (-8279) (69585) 1048576 := by unfold Answers; decide +kernel

theorem case_deadbeat : Answers 1 1 1 (3) (1) 16 2 (0) (3) 16 := by unfold Answers; decide +kernel

theorem case_a_tone_below : Answers 2 1 4 (-1) (1) 16 8 (8641) (-73815) 1048576 := by unfold Answers; decide +kernel

theorem case_a_swinging_loop : Answers 1 1 2 (1) (0) 32 11 (1) (32) 1024 := by unfold Answers; decide +kernel

theorem case_a_slow_loop : Answers 1 1 16 (1) (0) 64 7 (1694250) (500663) 33554432 := by unfold Answers; decide +kernel

theorem case_one_sample : Answers 1 1 2 (1) (-3) 16 0 (-3) (0) 16 := by unfold Answers; decide +kernel

end Algoglyph.DigitalPll
