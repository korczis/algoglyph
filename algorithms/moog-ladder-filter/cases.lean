import algorithms.«moog-ladder-filter».algorithm

/-!
# Moog ladder filter, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/moog-ladder-filter/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_quarter_rate`: Answers [0, 1] [1, 1, 1, 1] [1, 1, 1, 1] [16, 0, 0, 0] [16, 8, 4, 2, 1, 0, 8, 8, 6, 4, 0, 0, 4, 6, 6, 0, 0, 0, 2, 4] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
- `case_singing`: Answers [4, 1] [1, 1, 1, 1] [1, 1, 1, 1] [20, 0, 0, 0] [16, 8, 4, 2, 1, -64, 8, 24, 22, 16, -224, -272, -116, 2, 56, 1216, 48, -656, -618, -304] [1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 25, 25, 25, 25, 25, 125, 125, 125, 125, 125]
- `case_constant`: Answers [1, 1] [1, 1, 1] [1, 1, 1] [17, 17, 17] [16, 8, 4, 2, 1, 208, 240, 188, 128, 81, 2160, 2848, 3464, 3330, 2753] [1, 1, 1, 1, 1, 17, 17, 17, 17, 17, 289, 289, 289, 289, 289]
- `case_slow`: Answers [2, 1] [1, 1, 1] [2, 2, 2] [5, 0, -5] [405, 135, 45, 15, 5, -4320, 13500, 9480, 4820, 2160, -3580605, -939555, 322595, 503165, 360835] [83, 83, 83, 83, 83, 6889, 6889, 6889, 6889, 6889, 571787, 571787, 571787, 571787, 571787]
- `case_fast`: Answers [1, 1] [2, 2, 2] [1, 1, 1] [3, -3, 3] [243, 162, 108, 72, 48, -33939, -12150, -1116, 3912, 5712, 3063987, 240786, -589092, -591384, -325968] [97, 97, 97, 97, 97, 9409, 9409, 9409, 9409, 9409, 912673, 912673, 912673, 912673, 912673]
- `case_jumping`: Answers [2, 1] [1, 1, 2] [1, 2, 1] [1, 0, 2] [8, 4, 2, 1, 1, -260, 356, 340, 224, 130, 30728, 21088, 18428, 15826, 12773] [9, 9, 9, 9, 18, 747, 747, 747, 747, 747, 28137, 28137, 28137, 28137, 28137]
- `case_half_a_resonance`: Answers [1, 2] [1, 1, 1] [1, 1, 1] [33, 0, 0] [32, 16, 8, 4, 2, -128, 464, 496, 380, 256, -5824, -5024, 5144, 10756, 11648] [1, 1, 1, 1, 1, 33, 33, 33, 33, 33, 1089, 1089, 1089, 1089, 1089]
- `case_one_sample`: Answers [3, 1] [3] [1] [-7] [-1792, -1344, -1008, -756, -567] [499, 499, 499, 499, 499]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.MoogLadderFilter

theorem case_quarter_rate : Answers [0, 1] [1, 1, 1, 1] [1, 1, 1, 1] [16, 0, 0, 0] [16, 8, 4, 2, 1, 0, 8, 8, 6, 4, 0, 0, 4, 6, 6, 0, 0, 0, 2, 4] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_singing : Answers [4, 1] [1, 1, 1, 1] [1, 1, 1, 1] [20, 0, 0, 0] [16, 8, 4, 2, 1, -64, 8, 24, 22, 16, -224, -272, -116, 2, 56, 1216, 48, -656, -618, -304] [1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 25, 25, 25, 25, 25, 125, 125, 125, 125, 125] := by unfold Answers; decide +kernel

theorem case_constant : Answers [1, 1] [1, 1, 1] [1, 1, 1] [17, 17, 17] [16, 8, 4, 2, 1, 208, 240, 188, 128, 81, 2160, 2848, 3464, 3330, 2753] [1, 1, 1, 1, 1, 17, 17, 17, 17, 17, 289, 289, 289, 289, 289] := by unfold Answers; decide +kernel

theorem case_slow : Answers [2, 1] [1, 1, 1] [2, 2, 2] [5, 0, -5] [405, 135, 45, 15, 5, -4320, 13500, 9480, 4820, 2160, -3580605, -939555, 322595, 503165, 360835] [83, 83, 83, 83, 83, 6889, 6889, 6889, 6889, 6889, 571787, 571787, 571787, 571787, 571787] := by unfold Answers; decide +kernel

theorem case_fast : Answers [1, 1] [2, 2, 2] [1, 1, 1] [3, -3, 3] [243, 162, 108, 72, 48, -33939, -12150, -1116, 3912, 5712, 3063987, 240786, -589092, -591384, -325968] [97, 97, 97, 97, 97, 9409, 9409, 9409, 9409, 9409, 912673, 912673, 912673, 912673, 912673] := by unfold Answers; decide +kernel

theorem case_jumping : Answers [2, 1] [1, 1, 2] [1, 2, 1] [1, 0, 2] [8, 4, 2, 1, 1, -260, 356, 340, 224, 130, 30728, 21088, 18428, 15826, 12773] [9, 9, 9, 9, 18, 747, 747, 747, 747, 747, 28137, 28137, 28137, 28137, 28137] := by unfold Answers; decide +kernel

theorem case_half_a_resonance : Answers [1, 2] [1, 1, 1] [1, 1, 1] [33, 0, 0] [32, 16, 8, 4, 2, -128, 464, 496, 380, 256, -5824, -5024, 5144, 10756, 11648] [1, 1, 1, 1, 1, 33, 33, 33, 33, 33, 1089, 1089, 1089, 1089, 1089] := by unfold Answers; decide +kernel

theorem case_one_sample : Answers [3, 1] [3] [1] [-7] [-1792, -1344, -1008, -756, -567] [499, 499, 499, 499, 499] := by unfold Answers; decide +kernel

end Algoglyph.MoogLadderFilter
