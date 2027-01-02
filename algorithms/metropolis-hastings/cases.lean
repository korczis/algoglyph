import algorithms.«metropolis-hastings».algorithm

/-!
# Metropolis–Hastings algorithm, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/metropolis-hastings/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_a_hill`: Answers [1, 2, 4, 1] [1, 2] 0 8 [2, 4, 2, 6, 2, 4, 6, 2, 6, 6, 2, 1] [1, 2, 2, 1, 1, 2] [1, 1, 1, 1, 1, 1] [1, 1, 4, 2, 2, 1]
- `case_all_alike`: Answers [1, 1, 1] [1, 2] 1 4 [1, 3, 3, 3, 0, 3] [2, 1, 2] [1, 1, 1] [1, 1, 1]
- `case_pushed`: Answers [1, 1, 1] [3, 4] 0 8 [4, 2, 4, 3, 7, 7, 0, 0] [1, 1, 0, 1] [1, 1, 1, 1] [3, 3, 1, 3]
- `case_a_wall`: Answers [2, 0, 3] [1, 2] 0 4 [0, 0, 1, 1, 3, 3, 2, 0, 3, 1] [0, 0, 2, 2, 2] [0, 0, 1, 0, 0] [1, 1, 1, 1, 1]
- `case_two_states`: Answers [3, 1] [1, 4] 0 8 [1, 7, 4, 0, 4, 2, 1, 4, 7, 1] [1, 0, 0, 1, 0] [1, 1, 1, 1, 1] [1, 1, 9, 1, 1]
- `case_on_the_edge`: Answers [2, 1, 1] [1, 2] 0 4 [1, 2, 1, 1, 3, 3] [0, 1, 0] [1, 1, 1] [2, 2, 1]
- `case_no_step`: Answers [5, 2, 1] [1, 2] 2 8 [] [] [] []

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.MetropolisHastings

theorem case_a_hill : Answers [1, 2, 4, 1] [1, 2] 0 8 [2, 4, 2, 6, 2, 4, 6, 2, 6, 6, 2, 1] [1, 2, 2, 1, 1, 2] [1, 1, 1, 1, 1, 1] [1, 1, 4, 2, 2, 1] := by unfold Answers; decide +kernel

theorem case_all_alike : Answers [1, 1, 1] [1, 2] 1 4 [1, 3, 3, 3, 0, 3] [2, 1, 2] [1, 1, 1] [1, 1, 1] := by unfold Answers; decide +kernel

theorem case_pushed : Answers [1, 1, 1] [3, 4] 0 8 [4, 2, 4, 3, 7, 7, 0, 0] [1, 1, 0, 1] [1, 1, 1, 1] [3, 3, 1, 3] := by unfold Answers; decide +kernel

theorem case_a_wall : Answers [2, 0, 3] [1, 2] 0 4 [0, 0, 1, 1, 3, 3, 2, 0, 3, 1] [0, 0, 2, 2, 2] [0, 0, 1, 0, 0] [1, 1, 1, 1, 1] := by unfold Answers; decide +kernel

theorem case_two_states : Answers [3, 1] [1, 4] 0 8 [1, 7, 4, 0, 4, 2, 1, 4, 7, 1] [1, 0, 0, 1, 0] [1, 1, 1, 1, 1] [1, 1, 9, 1, 1] := by unfold Answers; decide +kernel

theorem case_on_the_edge : Answers [2, 1, 1] [1, 2] 0 4 [1, 2, 1, 1, 3, 3] [0, 1, 0] [1, 1, 1] [2, 2, 1] := by unfold Answers; decide +kernel

theorem case_no_step : Answers [5, 2, 1] [1, 2] 2 8 [] [] [] [] := by unfold Answers; decide +kernel

end Algoglyph.MetropolisHastings
