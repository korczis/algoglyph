import algorithms.«tarjan-scc».algorithm

/-!
# Strong components, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/tarjan-scc/cases.json: never edited.
Each reference case is stated to Lean. `certified_of_checks` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_graph`: Certified (edgesOf 10 [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]]) (numberOf 10 [[3, 4, 5], [6, 7], [0, 1, 2], [8], [9]]) (rootOf 10 [[3, 4, 5], [6, 7], [0, 1, 2], [8], [9]])
- `case_single_vertex`: Certified (edgesOf 1 []) (numberOf 1 [[0]]) (rootOf 1 [[0]])
- `case_single_vertex_with_an_edge_to_itself`: Certified (edgesOf 1 [[0, 0]]) (numberOf 1 [[0]]) (rootOf 1 [[0]])
- `case_no_edges`: Certified (edgesOf 4 []) (numberOf 4 [[0], [1], [2], [3]]) (rootOf 4 [[0], [1], [2], [3]])
- `case_chain`: Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3]]) (numberOf 4 [[3], [2], [1], [0]]) (rootOf 4 [[3], [2], [1], [0]])
- `case_ring`: Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3], [3, 0]]) (numberOf 4 [[0, 1, 2, 3]]) (rootOf 4 [[0, 1, 2, 3]])
- `case_two_way_edge_listed_twice`: Certified (edgesOf 2 [[0, 1], [0, 1], [1, 0]]) (numberOf 2 [[0, 1]]) (rootOf 2 [[0, 1]])
- `case_edge_into_a_finished_component`: Certified (edgesOf 2 [[1, 0]]) (numberOf 2 [[0], [1]]) (rootOf 2 [[0], [1]])
- `case_two_rings_one_way`: Certified (edgesOf 4 [[0, 1], [1, 0], [1, 2], [2, 3], [3, 2]]) (numberOf 4 [[2, 3], [0, 1]]) (rootOf 4 [[2, 3], [0, 1]])
- `case_rings_sharing_a_vertex`: Certified (edgesOf 5 [[0, 1], [1, 2], [2, 0], [0, 3], [3, 4], [4, 0]]) (numberOf 5 [[0, 1, 2, 3, 4]]) (rootOf 5 [[0, 1, 2, 3, 4]])
- `case_diamond`: Certified (edgesOf 4 [[0, 1], [0, 2], [1, 3], [2, 3]]) (numberOf 4 [[3], [1], [2], [0]]) (rootOf 4 [[3], [1], [2], [0]])

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.TarjanScc

theorem case_reference_graph : Certified (edgesOf 10 [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6], [7, 5], [8, 8], [8, 0], [9, 8]]) (numberOf 10 [[3, 4, 5], [6, 7], [0, 1, 2], [8], [9]]) (rootOf 10 [[3, 4, 5], [6, 7], [0, 1, 2], [8], [9]]) := certified_of_checks (by decide +kernel)

theorem case_single_vertex : Certified (edgesOf 1 []) (numberOf 1 [[0]]) (rootOf 1 [[0]]) := certified_of_checks (by decide +kernel)

theorem case_single_vertex_with_an_edge_to_itself : Certified (edgesOf 1 [[0, 0]]) (numberOf 1 [[0]]) (rootOf 1 [[0]]) := certified_of_checks (by decide +kernel)

theorem case_no_edges : Certified (edgesOf 4 []) (numberOf 4 [[0], [1], [2], [3]]) (rootOf 4 [[0], [1], [2], [3]]) := certified_of_checks (by decide +kernel)

theorem case_chain : Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3]]) (numberOf 4 [[3], [2], [1], [0]]) (rootOf 4 [[3], [2], [1], [0]]) := certified_of_checks (by decide +kernel)

theorem case_ring : Certified (edgesOf 4 [[0, 1], [1, 2], [2, 3], [3, 0]]) (numberOf 4 [[0, 1, 2, 3]]) (rootOf 4 [[0, 1, 2, 3]]) := certified_of_checks (by decide +kernel)

theorem case_two_way_edge_listed_twice : Certified (edgesOf 2 [[0, 1], [0, 1], [1, 0]]) (numberOf 2 [[0, 1]]) (rootOf 2 [[0, 1]]) := certified_of_checks (by decide +kernel)

theorem case_edge_into_a_finished_component : Certified (edgesOf 2 [[1, 0]]) (numberOf 2 [[0], [1]]) (rootOf 2 [[0], [1]]) := certified_of_checks (by decide +kernel)

theorem case_two_rings_one_way : Certified (edgesOf 4 [[0, 1], [1, 0], [1, 2], [2, 3], [3, 2]]) (numberOf 4 [[2, 3], [0, 1]]) (rootOf 4 [[2, 3], [0, 1]]) := certified_of_checks (by decide +kernel)

theorem case_rings_sharing_a_vertex : Certified (edgesOf 5 [[0, 1], [1, 2], [2, 0], [0, 3], [3, 4], [4, 0]]) (numberOf 5 [[0, 1, 2, 3, 4]]) (rootOf 5 [[0, 1, 2, 3, 4]]) := certified_of_checks (by decide +kernel)

theorem case_diamond : Certified (edgesOf 4 [[0, 1], [0, 2], [1, 3], [2, 3]]) (numberOf 4 [[3], [1], [2], [0]]) (rootOf 4 [[3], [1], [2], [0]]) := certified_of_checks (by decide +kernel)

end Algoglyph.TarjanScc
