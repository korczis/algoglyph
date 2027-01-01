import algorithms.«raised-cosine-pulse-shaping».algorithm

/-!
# Raised-cosine pulse shaping, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/raised-cosine-pulse-shaping/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_linked`: Answers [1, -1, -1, 1] 2 2 [1, 1] [0, 0, 0, 1, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 2, 1, 1, 1] [0, 0, 0, 1, 1, 0, -1, -1, -1, 0, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1]
- `case_one_alone`: Answers [2] 2 1 [1, 1] [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 2, 1, 0] [1, 1, 1, 1, 1]
- `case_four_levels`: Answers [3, -1, 1, -3] 2 2 [1, 1] [0, 0, 0, 1, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 2, 1, 1, 1] [0, 0, 0, 3, 3, 1, -1, 0, 1, -1, -3, -3, 0, 0, 0] [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1]
- `case_all_alike`: Answers [1, 1, 1, 1, 1] 2 1 [1, 1] [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0] [1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1]
- `case_instants_only`: Answers [1, -2, 3] 1 2 [35, 100] [0, 0, 1, 0, 0] [1, 1, 1, 1, 1] [0, 0, 1, -2, 3, 0, 0] [1, 1, 1, 1, 1, 1, 1]
- `case_silence_between`: Answers [4, 0, -4] 2 3 [1, 1] [0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1] [0, 0, 0, 0, 0, 2, 4, 2, 0, -2, -4, -2, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.RaisedCosinePulseShaping

theorem case_linked : Answers [1, -1, -1, 1] 2 2 [1, 1] [0, 0, 0, 1, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 2, 1, 1, 1] [0, 0, 0, 1, 1, 0, -1, -1, -1, 0, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_one_alone : Answers [2] 2 1 [1, 1] [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 2, 1, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_four_levels : Answers [3, -1, 1, -3] 2 2 [1, 1] [0, 0, 0, 1, 1, 1, 0, 0, 0] [1, 1, 1, 2, 1, 2, 1, 1, 1] [0, 0, 0, 3, 3, 1, -1, 0, 1, -1, -3, -3, 0, 0, 0] [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_all_alike : Answers [1, 1, 1, 1, 1] 2 1 [1, 1] [0, 1, 1, 1, 0] [1, 2, 1, 2, 1] [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0] [1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1] := by unfold Answers; decide +kernel

theorem case_instants_only : Answers [1, -2, 3] 1 2 [35, 100] [0, 0, 1, 0, 0] [1, 1, 1, 1, 1] [0, 0, 1, -2, 3, 0, 0] [1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_silence_between : Answers [4, 0, -4] 2 3 [1, 1] [0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1] [0, 0, 0, 0, 0, 2, 4, 2, 0, -2, -4, -2, 0, 0, 0, 0, 0] [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

end Algoglyph.RaisedCosinePulseShaping
