import algorithms.«union-find-entity-merge».algorithm

/-!
# Merging duplicates, the cluster counts of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/union-find-entity-merge/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_record`: resolved 1 (matchesOf []) = 1
- `case_below_the_threshold`: resolved 2 (matchesOf []) = 2
- `case_exactly_the_threshold`: resolved 3 (matchesOf [[0, 1]]) = 2
- `case_chained`: resolved 3 (matchesOf [[0, 1], [1, 2]]) = 1
- `case_ties_as_listed`: resolved 3 (matchesOf [[1, 2], [0, 1], [0, 2]]) = 1
- `case_most_similar_first`: resolved 3 (matchesOf [[0, 1], [1, 2], [0, 2]]) = 1
- `case_threshold_zero`: resolved 4 (matchesOf [[0, 1], [2, 3]]) = 2
- `case_fourteen_records`: resolved 14 (matchesOf [[0, 5], [0, 6], [0, 7], [0, 9], [0, 12], [2, 8], [4, 11], [5, 6]]) = 7

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace UnionFindEntityMerge

theorem case_one_record : resolved 1 (matchesOf []) = 1 := by decide +kernel

theorem case_below_the_threshold : resolved 2 (matchesOf []) = 2 := by decide +kernel

theorem case_exactly_the_threshold : resolved 3 (matchesOf [[0, 1]]) = 2 := by decide +kernel

theorem case_chained : resolved 3 (matchesOf [[0, 1], [1, 2]]) = 1 := by decide +kernel

theorem case_ties_as_listed : resolved 3 (matchesOf [[1, 2], [0, 1], [0, 2]]) = 1 := by decide +kernel

theorem case_most_similar_first : resolved 3 (matchesOf [[0, 1], [1, 2], [0, 2]]) = 1 := by decide +kernel

theorem case_threshold_zero : resolved 4 (matchesOf [[0, 1], [2, 3]]) = 2 := by decide +kernel

theorem case_fourteen_records : resolved 14 (matchesOf [[0, 5], [0, 6], [0, 7], [0, 9], [0, 12], [2, 8], [4, 11], [5, 6]]) = 7 := by decide +kernel

end UnionFindEntityMerge
