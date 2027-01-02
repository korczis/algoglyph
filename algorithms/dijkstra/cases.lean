import algorithms.«dijkstra».algorithm

/-!
# Dijkstra, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/dijkstra/cases.json: never edited.
Each reference case is stated to Lean. `acceptsIn_sound` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_reference_graph`: StatesIn 4 [("A", "B", 13), ("A", "C", 2), ("A", "D", 8), ("C", "D", 3), ("C", "E", 9), ("D", "B", 6), ("D", "E", 1), ("E", "B", 4), ("E", "F", 5), ("F", "B", 12), ("B", "F", 11), ("C", "A", 7), ("G", "B", 10)] "A" "B" (some 10)
- `case_start_is_target`: StatesIn 4 [("A", "B", 13), ("A", "C", 2), ("A", "D", 8), ("C", "D", 3), ("C", "E", 9), ("D", "B", 6), ("D", "E", 1), ("E", "B", 4), ("E", "F", 5), ("F", "B", 12), ("B", "F", 11), ("C", "A", 7), ("G", "B", 10)] "C" "C" (some 0)
- `case_unreachable_target`: StatesIn 4 [("A", "B", 1), ("B", "C", 2), ("D", "A", 1)] "A" "D" none
- `case_source_reaches_nothing`: StatesIn 4 [("A", "B", 1)] "B" "A" none
- `case_ties_settle_in_push_order`: StatesIn 4 [("S", "A", 1), ("S", "B", 1), ("A", "T", 1), ("B", "T", 1)] "S" "T" (some 2)
- `case_zero_costs_loop_and_parallel_edges`: StatesIn 4 [("S", "S", 0), ("S", "A", 0), ("A", "B", 0.25), ("S", "B", 0.5), ("S", "B", 0.25)] "S" "B" (some 0.25)
- `case_a_stale_entry_is_skipped`: StatesIn 4 [("A", "B", 5), ("A", "C", 1), ("C", "B", 1), ("B", "D", 10)] "A" "D" (some 12)
- `case_unicode_names_and_a_cycle`: StatesIn 4 [("uzel-č", "v1", 2), ("v1", "uzel-č", 1), ("v1", "cíl", 3), ("uzel-č", "cíl", 6)] "uzel-č" "cíl" (some 5)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Dijkstra

theorem case_reference_graph : StatesIn 4 [("A", "B", 13), ("A", "C", 2), ("A", "D", 8), ("C", "D", 3), ("C", "E", 9), ("D", "B", 6), ("D", "E", 1), ("E", "B", 4), ("E", "F", 5), ("F", "B", 12), ("B", "F", 11), ("C", "A", 7), ("G", "B", 10)] "A" "B" (some 10) := acceptsIn_sound (some ["A", "C", "D", "E", "B"]) (by decide +kernel)

theorem case_start_is_target : StatesIn 4 [("A", "B", 13), ("A", "C", 2), ("A", "D", 8), ("C", "D", 3), ("C", "E", 9), ("D", "B", 6), ("D", "E", 1), ("E", "B", 4), ("E", "F", 5), ("F", "B", 12), ("B", "F", 11), ("C", "A", 7), ("G", "B", 10)] "C" "C" (some 0) := acceptsIn_sound (some ["C"]) (by decide +kernel)

theorem case_unreachable_target : StatesIn 4 [("A", "B", 1), ("B", "C", 2), ("D", "A", 1)] "A" "D" none := acceptsIn_sound none (by decide +kernel)

theorem case_source_reaches_nothing : StatesIn 4 [("A", "B", 1)] "B" "A" none := acceptsIn_sound none (by decide +kernel)

theorem case_ties_settle_in_push_order : StatesIn 4 [("S", "A", 1), ("S", "B", 1), ("A", "T", 1), ("B", "T", 1)] "S" "T" (some 2) := acceptsIn_sound (some ["S", "A", "T"]) (by decide +kernel)

theorem case_zero_costs_loop_and_parallel_edges : StatesIn 4 [("S", "S", 0), ("S", "A", 0), ("A", "B", 0.25), ("S", "B", 0.5), ("S", "B", 0.25)] "S" "B" (some 0.25) := acceptsIn_sound (some ["S", "B"]) (by decide +kernel)

theorem case_a_stale_entry_is_skipped : StatesIn 4 [("A", "B", 5), ("A", "C", 1), ("C", "B", 1), ("B", "D", 10)] "A" "D" (some 12) := acceptsIn_sound (some ["A", "C", "B", "D"]) (by decide +kernel)

theorem case_unicode_names_and_a_cycle : StatesIn 4 [("uzel-č", "v1", 2), ("v1", "uzel-č", 1), ("v1", "cíl", 3), ("uzel-č", "cíl", 6)] "uzel-č" "cíl" (some 5) := acceptsIn_sound (some ["uzel-č", "v1", "cíl"]) (by decide +kernel)

end Algoglyph.Dijkstra
