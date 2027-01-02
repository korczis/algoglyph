import algorithms.«dominator-tree».algorithm

/-!
# Dominator tree, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/dominator-tree/cases.json: never edited.
Each reference case is stated to Lean. `accepts_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_graph`: States 13 (edges [[0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12], [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9], [12, 8]]) 0 [-1, 0, 0, 0, 0, 0, 3, 3, 0, 0, 7, 0, 4]
- `case_single_vertex`: States 1 (edges []) 0 [-1]
- `case_a_chain`: States 5 (edges [[0, 1], [1, 2], [2, 3], [3, 4]]) 0 [-1, 0, 1, 2, 3]
- `case_diamond`: States 4 (edges [[0, 1], [0, 2], [1, 3], [2, 3]]) 0 [-1, 0, 0, 0]
- `case_unreached`: States 5 (edges [[0, 1], [2, 3], [3, 1], [4, 4]]) 0 [-1, 0, -1, -1, -1]
- `case_root_not_0`: States 4 (edges [[2, 0], [0, 1], [1, 3], [2, 3], [3, 0]]) 2 [2, 0, -1, 2]
- `case_loops_and_repeats`: States 4 (edges [[0, 1], [1, 1], [0, 1], [1, 2], [2, 1], [2, 3], [3, 0]]) 0 [-1, 0, 1, 2]
- `case_semidominator_is_not_idom`: States 6 (edges [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3], [3, 5], [1, 5]]) 0 [-1, 0, 1, 0, 0, 0]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DominatorTree

theorem case_reference_graph : States 13 (edges [[0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12], [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9], [12, 8]]) 0 [-1, 0, 0, 0, 0, 0, 3, 3, 0, 0, 7, 0, 4] := accepts_sound (by decide +kernel)

theorem case_single_vertex : States 1 (edges []) 0 [-1] := accepts_sound (by decide +kernel)

theorem case_a_chain : States 5 (edges [[0, 1], [1, 2], [2, 3], [3, 4]]) 0 [-1, 0, 1, 2, 3] := accepts_sound (by decide +kernel)

theorem case_diamond : States 4 (edges [[0, 1], [0, 2], [1, 3], [2, 3]]) 0 [-1, 0, 0, 0] := accepts_sound (by decide +kernel)

theorem case_unreached : States 5 (edges [[0, 1], [2, 3], [3, 1], [4, 4]]) 0 [-1, 0, -1, -1, -1] := accepts_sound (by decide +kernel)

theorem case_root_not_0 : States 4 (edges [[2, 0], [0, 1], [1, 3], [2, 3], [3, 0]]) 2 [2, 0, -1, 2] := accepts_sound (by decide +kernel)

theorem case_loops_and_repeats : States 4 (edges [[0, 1], [1, 1], [0, 1], [1, 2], [2, 1], [2, 3], [3, 0]]) 0 [-1, 0, 1, 2] := accepts_sound (by decide +kernel)

theorem case_semidominator_is_not_idom : States 6 (edges [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3], [3, 5], [1, 5]]) 0 [-1, 0, 1, 0, 0, 0] := accepts_sound (by decide +kernel)

end Algoglyph.DominatorTree
