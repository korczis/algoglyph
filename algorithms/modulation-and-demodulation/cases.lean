import algorithms.«modulation-and-demodulation».algorithm

/-!
# Modulation and demodulation, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/modulation-and-demodulation/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_four_points`: Answers 1 [0, 0, 0, 1, 1, 1, 1, 0] (0) (0) 2 2 0 (1) (-1)
- `case_just_inside`: Answers 2 [1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0] (99) (-99) 4 10 0 (1) (-3)
- `case_just_outside`: Answers 2 [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0] (101) (0) 4 10 4 (1) (3)
- `case_on_the_boundary`: Answers 2 [0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0] (-100) (-100) 4 10 0 (3) (3)
- `case_past_the_edge`: Answers 3 [1, 0, 0, 0, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0] (6400) (-6400) 8 42 13 (-1) (1)
- `case_sixty_four_points`: Answers 3 [1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1] (40) (500) 8 42 11 (-1) (-3)
- `case_two_hundred_fifty_six_points`: Answers 4 [0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1] (-70) (30) 16 170 0 (-11) (-13)
- `case_largest_table`: Answers 5 [0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0] (0) (-130) 32 682 5 (15) (-23)
- `case_a_single_symbol`: Answers 1 [1, 1] (-250) (-250) 2 2 2 (1) (1)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Modulation

theorem case_four_points : Answers 1 [0, 0, 0, 1, 1, 1, 1, 0] (0) (0) 2 2 0 (1) (-1) := by decide +kernel

theorem case_just_inside : Answers 2 [1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0] (99) (-99) 4 10 0 (1) (-3) := by decide +kernel

theorem case_just_outside : Answers 2 [0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0] (101) (0) 4 10 4 (1) (3) := by decide +kernel

theorem case_on_the_boundary : Answers 2 [0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0] (-100) (-100) 4 10 0 (3) (3) := by decide +kernel

theorem case_past_the_edge : Answers 3 [1, 0, 0, 0, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0] (6400) (-6400) 8 42 13 (-1) (1) := by decide +kernel

theorem case_sixty_four_points : Answers 3 [1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1] (40) (500) 8 42 11 (-1) (-3) := by decide +kernel

theorem case_two_hundred_fifty_six_points : Answers 4 [0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1] (-70) (30) 16 170 0 (-11) (-13) := by decide +kernel

theorem case_largest_table : Answers 5 [0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0] (0) (-130) 32 682 5 (15) (-23) := by decide +kernel

theorem case_a_single_symbol : Answers 1 [1, 1] (-250) (-250) 2 2 2 (1) (1) := by decide +kernel

end Algoglyph.Modulation
