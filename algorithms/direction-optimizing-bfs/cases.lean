import algorithms.«direction-optimizing-bfs».algorithm

/-!
# Direction-optimizing breadth-first search, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/direction-optimizing-bfs/cases.json: never edited.
Each reference case is stated to Lean. `reads_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_site`: Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1])
- `case_plain_search`: Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1])
- `case_down_up_down`: Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1])
- `case_single_vertex`: Certified (linksOf [[]]) 0 (label [0])
- `case_self_and_repeats`: Certified (linksOf [[0, 1, 1], [1, 0, 2], []]) 0 (label [0, 1, 2])
- `case_unreached`: Certified (linksOf [[1], [2], [0], [0, 4], [3]]) 0 (label [0, 1, 2, -1, -1])
- `case_source_not_0`: Certified (linksOf [[1], [2], [3], []]) 2 (label [-1, -1, 0, 1])
- `case_one_way`: Certified (linksOf [[1], [2], [3], []]) 3 (label [-1, -1, -1, 0])
- `case_two_ways_to_one`: Certified (linksOf [[1, 3], [2], [4], [4], []]) 0 (label [0, 1, 2, 1, 2])
- `case_bottom_up_costs_more`: Certified (linksOf [[1, 2], [3, 4, 5], [], [], [], [], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3]]) 0 (label [0, 1, 1, 2, 2, 2, -1, -1, -1, -1])
- `case_never_shrinks_back`: Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1])

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.DirectionOptimizingBfs

theorem case_reference_site : Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1]) := reads_sound (by decide +kernel)

theorem case_plain_search : Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1]) := reads_sound (by decide +kernel)

theorem case_down_up_down : Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1]) := reads_sound (by decide +kernel)

theorem case_single_vertex : Certified (linksOf [[]]) 0 (label [0]) := reads_sound (by decide +kernel)

theorem case_self_and_repeats : Certified (linksOf [[0, 1, 1], [1, 0, 2], []]) 0 (label [0, 1, 2]) := reads_sound (by decide +kernel)

theorem case_unreached : Certified (linksOf [[1], [2], [0], [0, 4], [3]]) 0 (label [0, 1, 2, -1, -1]) := reads_sound (by decide +kernel)

theorem case_source_not_0 : Certified (linksOf [[1], [2], [3], []]) 2 (label [-1, -1, 0, 1]) := reads_sound (by decide +kernel)

theorem case_one_way : Certified (linksOf [[1], [2], [3], []]) 3 (label [-1, -1, -1, 0]) := reads_sound (by decide +kernel)

theorem case_two_ways_to_one : Certified (linksOf [[1, 3], [2], [4], [4], []]) 0 (label [0, 1, 2, 1, 2]) := reads_sound (by decide +kernel)

theorem case_bottom_up_costs_more : Certified (linksOf [[1, 2], [3, 4, 5], [], [], [], [], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3], [6, 7, 8, 9, 3]]) 0 (label [0, 1, 1, 2, 2, 2, -1, -1, -1, -1]) := reads_sound (by decide +kernel)

theorem case_never_shrinks_back : Certified (linksOf [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], [0, 1, 2, 3, 10], [0, 1, 2, 3, 4], [0, 1, 2, 3, 11], [0, 1, 2, 3, 6], [0, 1, 2, 3, 12], [0, 1, 2, 3, 13], [0, 4, 11], [0, 6, 10], [0, 8, 14], [0, 9, 12], [0, 12, 13], [0, 14]]) 0 (label [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, -1]) := reads_sound (by decide +kernel)

end Algoglyph.DirectionOptimizingBfs
