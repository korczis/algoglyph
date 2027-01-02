import algorithms.«critical-path».algorithm

/-!
# Critical path, the certificates of the reference cases checked by Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/critical-path/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_task`: onLists [4] [] [0] [0] 4 = true
- `case_a_task_without_length`: onLists [0] [] [0] [0] 0 = true
- `case_independent`: onLists [2, 5, 1] [] [0, 0, 0] [1] 5 = true
- `case_a_row`: onLists [1, 2, 3] [[0, 1], [1, 2]] [0, 1, 3] [0, 1, 2] 6 = true
- `case_two_predecessors`: onLists [5, 1, 2] [[0, 2], [1, 2]] [0, 0, 5] [0, 2] 7 = true
- `case_two_successors`: onLists [1, 5, 1] [[0, 1], [0, 2]] [0, 1, 1] [0, 1] 6 = true
- `case_two_critical_chains`: onLists [1, 3, 3, 1] [[0, 1], [0, 2], [1, 3], [2, 3]] [0, 1, 1, 4] [0, 1, 3] 5 = true
- `case_shared_slack`: onLists [9, 2, 3] [[1, 2]] [0, 0, 2] [0] 9 = true
- `case_milestone_in_between`: onLists [2, 0, 3] [[0, 1], [1, 2]] [0, 2, 2] [0, 1, 2] 5 = true
- `case_numbers_against_the_order`: onLists [1, 2, 3] [[2, 1], [1, 0]] [5, 3, 0] [2, 1, 0] 6 = true
- `case_repeated_wait`: onLists [1, 1] [[0, 1], [0, 1]] [0, 1] [0, 1] 2 = true
- `case_seven_tasks`: onLists [3, 2, 4, 1, 5, 2, 3] [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6], [5, 6]] [0, 0, 3, 2, 7, 3, 12] [0, 2, 4, 6] 15 = true

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CriticalPath

theorem case_one_task : onLists [4] [] [0] [0] 4 = true := by decide +kernel

theorem case_a_task_without_length : onLists [0] [] [0] [0] 0 = true := by decide +kernel

theorem case_independent : onLists [2, 5, 1] [] [0, 0, 0] [1] 5 = true := by decide +kernel

theorem case_a_row : onLists [1, 2, 3] [[0, 1], [1, 2]] [0, 1, 3] [0, 1, 2] 6 = true := by decide +kernel

theorem case_two_predecessors : onLists [5, 1, 2] [[0, 2], [1, 2]] [0, 0, 5] [0, 2] 7 = true := by decide +kernel

theorem case_two_successors : onLists [1, 5, 1] [[0, 1], [0, 2]] [0, 1, 1] [0, 1] 6 = true := by decide +kernel

theorem case_two_critical_chains : onLists [1, 3, 3, 1] [[0, 1], [0, 2], [1, 3], [2, 3]] [0, 1, 1, 4] [0, 1, 3] 5 = true := by decide +kernel

theorem case_shared_slack : onLists [9, 2, 3] [[1, 2]] [0, 0, 2] [0] 9 = true := by decide +kernel

theorem case_milestone_in_between : onLists [2, 0, 3] [[0, 1], [1, 2]] [0, 2, 2] [0, 1, 2] 5 = true := by decide +kernel

theorem case_numbers_against_the_order : onLists [1, 2, 3] [[2, 1], [1, 0]] [5, 3, 0] [2, 1, 0] 6 = true := by decide +kernel

theorem case_repeated_wait : onLists [1, 1] [[0, 1], [0, 1]] [0, 1] [0, 1] 2 = true := by decide +kernel

theorem case_seven_tasks : onLists [3, 2, 4, 1, 5, 2, 3] [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6], [5, 6]] [0, 0, 3, 2, 7, 3, 12] [0, 2, 4, 6] 15 = true := by decide +kernel

end Algoglyph.CriticalPath
