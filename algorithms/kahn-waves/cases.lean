import algorithms.«kahn-waves».algorithm

/-!
# Kahn's waves, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/kahn-waves/cases.json: never edited.
Each reference case is stated to Lean. `certified_of_checks` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_graph`: Certified (edgesOf 10 [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7], [0, 7], [8, 5]]) (waveOf 10 [[0, 1, 8, 9], [2, 3, 6], [4, 5], [7]])
- `case_single_vertex`: Certified (edgesOf 1 []) (waveOf 1 [[0]])
- `case_waits_for_itself`: Certified (edgesOf 1 [[0, 0]]) (waveOf 1 [])
- `case_all_at_once`: Certified (edgesOf 4 []) (waveOf 4 [[0, 1, 2, 3]])
- `case_chain`: Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3]]) (waveOf 4 [[0], [1], [2], [3]])
- `case_shortcut`: Certified (edgesOf 3 [[0, 1], [1, 2], [0, 2]]) (waveOf 3 [[0], [1], [2]])
- `case_edge_listed_twice`: Certified (edgesOf 2 [[0, 1], [0, 1]]) (waveOf 2 [[0], [1]])
- `case_diamond`: Certified (edgesOf 4 [[0, 1], [0, 2], [1, 3], [2, 3]]) (waveOf 4 [[0], [1, 2], [3]])
- `case_ring`: Certified (edgesOf 3 [[0, 1], [1, 2], [2, 0]]) (waveOf 3 [])
- `case_behind_a_ring`: Certified (edgesOf 6 [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [0, 5]]) (waveOf 6 [[0], [5]])
- `case_walk_back_from_behind`: Certified (edgesOf 3 [[1, 2], [2, 1], [1, 0]]) (waveOf 3 [])
- `case_wave_in_increasing_order`: Certified (edgesOf 4 [[0, 3], [1, 2]]) (waveOf 4 [[0, 1], [2, 3]])

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.KahnWaves

theorem case_reference_graph : Certified (edgesOf 10 [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7], [0, 7], [8, 5]]) (waveOf 10 [[0, 1, 8, 9], [2, 3, 6], [4, 5], [7]]) := certified_of_checks (by decide)

theorem case_single_vertex : Certified (edgesOf 1 []) (waveOf 1 [[0]]) := certified_of_checks (by decide)

theorem case_waits_for_itself : Certified (edgesOf 1 [[0, 0]]) (waveOf 1 []) := certified_of_checks (by decide)

theorem case_all_at_once : Certified (edgesOf 4 []) (waveOf 4 [[0, 1, 2, 3]]) := certified_of_checks (by decide)

theorem case_chain : Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3]]) (waveOf 4 [[0], [1], [2], [3]]) := certified_of_checks (by decide)

theorem case_shortcut : Certified (edgesOf 3 [[0, 1], [1, 2], [0, 2]]) (waveOf 3 [[0], [1], [2]]) := certified_of_checks (by decide)

theorem case_edge_listed_twice : Certified (edgesOf 2 [[0, 1], [0, 1]]) (waveOf 2 [[0], [1]]) := certified_of_checks (by decide)

theorem case_diamond : Certified (edgesOf 4 [[0, 1], [0, 2], [1, 3], [2, 3]]) (waveOf 4 [[0], [1, 2], [3]]) := certified_of_checks (by decide)

theorem case_ring : Certified (edgesOf 3 [[0, 1], [1, 2], [2, 0]]) (waveOf 3 []) := certified_of_checks (by decide)

theorem case_behind_a_ring : Certified (edgesOf 6 [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [0, 5]]) (waveOf 6 [[0], [5]]) := certified_of_checks (by decide)

theorem case_walk_back_from_behind : Certified (edgesOf 3 [[1, 2], [2, 1], [1, 0]]) (waveOf 3 []) := certified_of_checks (by decide)

theorem case_wave_in_increasing_order : Certified (edgesOf 4 [[0, 3], [1, 2]]) (waveOf 4 [[0, 1], [2, 3]]) := certified_of_checks (by decide)

end Algoglyph.KahnWaves
