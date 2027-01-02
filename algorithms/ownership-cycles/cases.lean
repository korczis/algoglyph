import algorithms.«ownership-cycles».algorithm

/-!
# Ownership cycles, the verdicts and cycles of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/ownership-cycles/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_two_owners`: acyclic 3 (List.map edgeOf [[0, 1], [0, 2], [1, 2]]) = true ∧ ∀ c ∈ [], Chain (List.map edgeOf [[0, 1], [0, 2], [1, 2]]) (c ++ c.take 1)
- `case_each_other`: acyclic 2 (List.map edgeOf [[0, 1], [1, 0]]) = false ∧ ∀ c ∈ [[0, 1]], Chain (List.map edgeOf [[0, 1], [1, 0]]) (c ++ c.take 1)
- `case_holds_itself`: acyclic 2 (List.map edgeOf [[0, 1], [1, 1]]) = false ∧ ∀ c ∈ [[1]], Chain (List.map edgeOf [[0, 1], [1, 1]]) (c ++ c.take 1)
- `case_out_of_reach`: acyclic 4 (List.map edgeOf [[0, 1], [2, 3], [3, 2]]) = false ∧ ∀ c ∈ [[2, 3]], Chain (List.map edgeOf [[0, 1], [2, 3], [3, 2]]) (c ++ c.take 1)
- `case_two_holdings_twice`: acyclic 2 (List.map edgeOf [[0, 1], [1, 0], [1, 0]]) = false ∧ ∀ c ∈ [[0, 1], [0, 1]], Chain (List.map edgeOf [[0, 1], [1, 0], [1, 0]]) (c ++ c.take 1)
- `case_overlapping`: acyclic 4 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [1, 3], [3, 0]]) = false ∧ ∀ c ∈ [[0, 1, 2], [0, 1, 3]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 0], [1, 3], [3, 0]]) (c ++ c.take 1)
- `case_hidden_cycle`: acyclic 4 (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [2, 1]]) = false ∧ ∀ c ∈ [[0, 1, 2, 3], [1, 2]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [2, 1]]) (c ++ c.take 1)
- `case_eight_companies`: acyclic 8 (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 1], [2, 4], [4, 5], [5, 6], [6, 4], [6, 7], [0, 7]]) = false ∧ ∀ c ∈ [[1, 2, 3], [4, 5, 6]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 1], [2, 4], [4, 5], [5, 6], [6, 4], [6, 7], [0, 7]]) (c ++ c.take 1)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace OwnershipCycles

theorem case_two_owners : acyclic 3 (List.map edgeOf [[0, 1], [0, 2], [1, 2]]) = true ∧ ∀ c ∈ [], Chain (List.map edgeOf [[0, 1], [0, 2], [1, 2]]) (c ++ c.take 1) := by decide +kernel

theorem case_each_other : acyclic 2 (List.map edgeOf [[0, 1], [1, 0]]) = false ∧ ∀ c ∈ [[0, 1]], Chain (List.map edgeOf [[0, 1], [1, 0]]) (c ++ c.take 1) := by decide +kernel

theorem case_holds_itself : acyclic 2 (List.map edgeOf [[0, 1], [1, 1]]) = false ∧ ∀ c ∈ [[1]], Chain (List.map edgeOf [[0, 1], [1, 1]]) (c ++ c.take 1) := by decide +kernel

theorem case_out_of_reach : acyclic 4 (List.map edgeOf [[0, 1], [2, 3], [3, 2]]) = false ∧ ∀ c ∈ [[2, 3]], Chain (List.map edgeOf [[0, 1], [2, 3], [3, 2]]) (c ++ c.take 1) := by decide +kernel

theorem case_two_holdings_twice : acyclic 2 (List.map edgeOf [[0, 1], [1, 0], [1, 0]]) = false ∧ ∀ c ∈ [[0, 1], [0, 1]], Chain (List.map edgeOf [[0, 1], [1, 0], [1, 0]]) (c ++ c.take 1) := by decide +kernel

theorem case_overlapping : acyclic 4 (List.map edgeOf [[0, 1], [1, 2], [2, 0], [1, 3], [3, 0]]) = false ∧ ∀ c ∈ [[0, 1, 2], [0, 1, 3]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 0], [1, 3], [3, 0]]) (c ++ c.take 1) := by decide +kernel

theorem case_hidden_cycle : acyclic 4 (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [2, 1]]) = false ∧ ∀ c ∈ [[0, 1, 2, 3], [1, 2]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [2, 1]]) (c ++ c.take 1) := by decide +kernel

theorem case_eight_companies : acyclic 8 (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 1], [2, 4], [4, 5], [5, 6], [6, 4], [6, 7], [0, 7]]) = false ∧ ∀ c ∈ [[1, 2, 3], [4, 5, 6]], Chain (List.map edgeOf [[0, 1], [1, 2], [2, 3], [3, 1], [2, 4], [4, 5], [5, 6], [6, 4], [6, 7], [0, 7]]) (c ++ c.take 1) := by decide +kernel

end OwnershipCycles
