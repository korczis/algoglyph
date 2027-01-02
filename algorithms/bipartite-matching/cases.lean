import algorithms.«bipartite-matching».algorithm

/-!
# Bipartite matching, the certificates of the reference cases checked by Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bipartite-matching/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_no_edges`: onLists 2 [] [] [] [] = true
- `case_one_edge`: onLists 1 [[0, 0]] [[0, 0]] [0] [] = true
- `case_star`: onLists 3 [[0, 0], [1, 0], [2, 0]] [[0, 0]] [] [0] = true
- `case_star_the_other_way`: onLists 1 [[0, 2], [0, 0], [0, 1]] [[0, 2]] [0] [] = true
- `case_change_of_partner`: onLists 2 [[0, 0], [0, 1], [1, 0]] [[0, 1], [1, 0]] [0, 1] [] = true
- `case_chain_of_changes`: onLists 4 [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 0]] [[0, 1], [1, 2], [2, 3], [3, 0]] [0, 1, 2, 3] [] = true
- `case_repeated_edge`: onLists 1 [[0, 0], [0, 0]] [[0, 0]] [0] [] = true
- `case_too_few_on_the_right`: onLists 3 [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]] [[0, 1], [1, 0]] [] [0, 1] = true
- `case_two_components`: onLists 3 [[0, 0], [1, 2], [2, 2], [2, 1]] [[0, 0], [1, 2], [2, 1]] [0, 1, 2] [] = true
- `case_six_by_six`: onLists 6 [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 4], [4, 4], [4, 3], [5, 0], [5, 1]] [[0, 1], [1, 0], [2, 2], [3, 4], [4, 3]] [2, 3, 4] [0, 1] = true

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BipartiteMatching

theorem case_no_edges : onLists 2 [] [] [] [] = true := by decide +kernel

theorem case_one_edge : onLists 1 [[0, 0]] [[0, 0]] [0] [] = true := by decide +kernel

theorem case_star : onLists 3 [[0, 0], [1, 0], [2, 0]] [[0, 0]] [] [0] = true := by decide +kernel

theorem case_star_the_other_way : onLists 1 [[0, 2], [0, 0], [0, 1]] [[0, 2]] [0] [] = true := by decide +kernel

theorem case_change_of_partner : onLists 2 [[0, 0], [0, 1], [1, 0]] [[0, 1], [1, 0]] [0, 1] [] = true := by decide +kernel

theorem case_chain_of_changes : onLists 4 [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 0]] [[0, 1], [1, 2], [2, 3], [3, 0]] [0, 1, 2, 3] [] = true := by decide +kernel

theorem case_repeated_edge : onLists 1 [[0, 0], [0, 0]] [[0, 0]] [0] [] = true := by decide +kernel

theorem case_too_few_on_the_right : onLists 3 [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]] [[0, 1], [1, 0]] [] [0, 1] = true := by decide +kernel

theorem case_two_components : onLists 3 [[0, 0], [1, 2], [2, 2], [2, 1]] [[0, 0], [1, 2], [2, 1]] [0, 1, 2] [] = true := by decide +kernel

theorem case_six_by_six : onLists 6 [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 4], [4, 4], [4, 3], [5, 0], [5, 1]] [[0, 1], [1, 0], [2, 2], [3, 4], [4, 3]] [2, 3, 4] [0, 1] = true := by decide +kernel

end Algoglyph.BipartiteMatching
