import algorithms.«exchange-sort».algorithm

/-!
# Exchange sort, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/exchange-sort/cases.json: never edited.
Each reference case is stated to Lean. `exchangeSort_eq` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_empty`: exchangeSort [] = []
- `case_single`: exchangeSort [5] = [5]
- `case_pair_reversed`: exchangeSort [2, 1] = [1, 2]
- `case_sorted_eight`: exchangeSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reversed_eight`: exchangeSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_reference_twelve`: exchangeSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41]
- `case_ties`: exchangeSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3]
- `case_all_equal`: exchangeSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4]
- `case_turtle`: exchangeSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8]
- `case_two_records`: exchangeSort [5, 3, 1] = [1, 3, 5]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace ExchangeSort

theorem case_empty : exchangeSort [] = [] := by apply exchangeSort_eq <;> decide

theorem case_single : exchangeSort [5] = [5] := by apply exchangeSort_eq <;> decide

theorem case_pair_reversed : exchangeSort [2, 1] = [1, 2] := by apply exchangeSort_eq <;> decide

theorem case_sorted_eight : exchangeSort [1, 2, 3, 4, 5, 6, 7, 8] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply exchangeSort_eq <;> decide

theorem case_reversed_eight : exchangeSort [8, 7, 6, 5, 4, 3, 2, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply exchangeSort_eq <;> decide

theorem case_reference_twelve : exchangeSort [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] = [5, 7, 10, 10, 13, 14, 18, 22, 29, 33, 37, 41] := by apply exchangeSort_eq <;> decide

theorem case_ties : exchangeSort [3, 1, 3, 2, 1, 3] = [1, 1, 2, 3, 3, 3] := by apply exchangeSort_eq <;> decide

theorem case_all_equal : exchangeSort [4, 4, 4, 4, 4] = [4, 4, 4, 4, 4] := by apply exchangeSort_eq <;> decide

theorem case_turtle : exchangeSort [2, 3, 4, 5, 6, 7, 8, 1] = [1, 2, 3, 4, 5, 6, 7, 8] := by apply exchangeSort_eq <;> decide

theorem case_two_records : exchangeSort [5, 3, 1] = [1, 3, 5] := by apply exchangeSort_eq <;> decide

end ExchangeSort
