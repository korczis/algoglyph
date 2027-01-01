import algorithms.«ach-matrix».algorithm

/-!
# Analysis of competing hypotheses, the scores and rankings of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/ach-matrix/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_item`: (List.range 2).map (score (List.zipWith item [2] [[0, -1]])) = [0, 2] ∧ [0, 1].map (position 2 (score (List.zipWith item [2] [[0, -1]]))) = List.range 2
- `case_twice_for_very`: (List.range 2).map (score (List.zipWith item [2, 2] [[-2, 0], [0, -1]])) = [4, 2] ∧ [1, 0].map (position 2 (score (List.zipWith item [2, 2] [[-2, 0], [0, -1]]))) = List.range 2
- `case_fit_is_not_counted`: (List.range 3).map (score (List.zipWith item [2, 2, 2, 2] [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]])) = [0, 4, 2] ∧ [0, 2, 1].map (position 3 (score (List.zipWith item [2, 2, 2, 2] [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]]))) = List.range 3
- `case_all_alike`: (List.range 3).map (score (List.zipWith item [2, 3, 1] [[1, 1, 1], [0, 0, 0], [1, 1, 1]])) = [0, 0, 0] ∧ [0, 1, 2].map (position 3 (score (List.zipWith item [2, 3, 1] [[1, 1, 1], [0, 0, 0], [1, 1, 1]]))) = List.range 3
- `case_all_against_alike`: (List.range 3).map (score (List.zipWith item [4, 2] [[-2, -2, -2], [-1, 0, -1]])) = [10, 8, 10] ∧ [1, 0, 2].map (position 3 (score (List.zipWith item [4, 2] [[-2, -2, -2], [-1, 0, -1]]))) = List.range 3
- `case_tie_behind_the_leader`: (List.range 3).map (score (List.zipWith item [2, 1] [[-1, 0, -1], [1, 1, 1]])) = [2, 0, 2] ∧ [1, 0, 2].map (position 3 (score (List.zipWith item [2, 1] [[-1, 0, -1], [1, 1, 1]]))) = List.range 3
- `case_weight_turns_it`: (List.range 2).map (score (List.zipWith item [1, 1, 1, 4] [[-1, 1], [-1, 1], [-1, 0], [1, -1]])) = [3, 4] ∧ [0, 1].map (position 2 (score (List.zipWith item [1, 1, 1, 4] [[-1, 1], [-1, 1], [-1, 0], [1, -1]]))) = List.range 2
- `case_twelve_items`: (List.range 4).map (score (List.zipWith item [1, 2, 3, 1, 2, 3, 2, 3, 3, 1, 3, 1] [[0, 1, 0, -1], [1, 1, 2, -1], [-1, 0, -1, -1], [-2, -1, 1, 0], [-1, -2, 0, 0], [1, -2, 0, -1], [-1, 1, 2, -1], [-2, -1, 0, 1], [-1, 1, 2, 1], [1, -1, 2, -1], [1, 1, 1, 1], [1, 1, 1, 0]])) = [18, 15, 3, 12] ∧ [2, 3, 1, 0].map (position 4 (score (List.zipWith item [1, 2, 3, 1, 2, 3, 2, 3, 3, 1, 3, 1] [[0, 1, 0, -1], [1, 1, 2, -1], [-1, 0, -1, -1], [-2, -1, 1, 0], [-1, -2, 0, 0], [1, -2, 0, -1], [-1, 1, 2, -1], [-2, -1, 0, 1], [-1, 1, 2, 1], [1, -1, 2, -1], [1, 1, 1, 1], [1, 1, 1, 0]]))) = List.range 4

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.AchMatrix

theorem case_one_item : (List.range 2).map (score (List.zipWith item [2] [[0, -1]])) = [0, 2] ∧ [0, 1].map (position 2 (score (List.zipWith item [2] [[0, -1]]))) = List.range 2 := by decide +kernel

theorem case_twice_for_very : (List.range 2).map (score (List.zipWith item [2, 2] [[-2, 0], [0, -1]])) = [4, 2] ∧ [1, 0].map (position 2 (score (List.zipWith item [2, 2] [[-2, 0], [0, -1]]))) = List.range 2 := by decide +kernel

theorem case_fit_is_not_counted : (List.range 3).map (score (List.zipWith item [2, 2, 2, 2] [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]])) = [0, 4, 2] ∧ [0, 2, 1].map (position 3 (score (List.zipWith item [2, 2, 2, 2] [[0, 2, 0], [0, 2, 0], [0, 2, -1], [0, -2, 0]]))) = List.range 3 := by decide +kernel

theorem case_all_alike : (List.range 3).map (score (List.zipWith item [2, 3, 1] [[1, 1, 1], [0, 0, 0], [1, 1, 1]])) = [0, 0, 0] ∧ [0, 1, 2].map (position 3 (score (List.zipWith item [2, 3, 1] [[1, 1, 1], [0, 0, 0], [1, 1, 1]]))) = List.range 3 := by decide +kernel

theorem case_all_against_alike : (List.range 3).map (score (List.zipWith item [4, 2] [[-2, -2, -2], [-1, 0, -1]])) = [10, 8, 10] ∧ [1, 0, 2].map (position 3 (score (List.zipWith item [4, 2] [[-2, -2, -2], [-1, 0, -1]]))) = List.range 3 := by decide +kernel

theorem case_tie_behind_the_leader : (List.range 3).map (score (List.zipWith item [2, 1] [[-1, 0, -1], [1, 1, 1]])) = [2, 0, 2] ∧ [1, 0, 2].map (position 3 (score (List.zipWith item [2, 1] [[-1, 0, -1], [1, 1, 1]]))) = List.range 3 := by decide +kernel

theorem case_weight_turns_it : (List.range 2).map (score (List.zipWith item [1, 1, 1, 4] [[-1, 1], [-1, 1], [-1, 0], [1, -1]])) = [3, 4] ∧ [0, 1].map (position 2 (score (List.zipWith item [1, 1, 1, 4] [[-1, 1], [-1, 1], [-1, 0], [1, -1]]))) = List.range 2 := by decide +kernel

theorem case_twelve_items : (List.range 4).map (score (List.zipWith item [1, 2, 3, 1, 2, 3, 2, 3, 3, 1, 3, 1] [[0, 1, 0, -1], [1, 1, 2, -1], [-1, 0, -1, -1], [-2, -1, 1, 0], [-1, -2, 0, 0], [1, -2, 0, -1], [-1, 1, 2, -1], [-2, -1, 0, 1], [-1, 1, 2, 1], [1, -1, 2, -1], [1, 1, 1, 1], [1, 1, 1, 0]])) = [18, 15, 3, 12] ∧ [2, 3, 1, 0].map (position 4 (score (List.zipWith item [1, 2, 3, 1, 2, 3, 2, 3, 3, 1, 3, 1] [[0, 1, 0, -1], [1, 1, 2, -1], [-1, 0, -1, -1], [-2, -1, 1, 0], [-1, -2, 0, 0], [1, -2, 0, -1], [-1, 1, 2, -1], [-2, -1, 0, 1], [-1, 1, 2, 1], [1, -1, 2, -1], [1, 1, 1, 1], [1, 1, 1, 0]]))) = List.range 4 := by decide +kernel

end Algoglyph.AchMatrix
