import algorithms.«sort-tapestry».algorithm

/-!
# Sort Tapestry, the rows of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/sort-tapestry/cases.json: never edited.
Each reference case is stated to Lean. `accepted_alone` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_no_keys`: Only [] []
- `case_one_key`: Only [7] [7]
- `case_two_in_order`: Only [1, 2] [1, 2]
- `case_two_swapped`: Only [2, 1] [1, 2]
- `case_sorted`: Only [0, 1, 2, 3, 4, 5, 6, 7] [0, 1, 2, 3, 4, 5, 6, 7]
- `case_reversed`: Only [7, 6, 5, 4, 3, 2, 1, 0] [0, 1, 2, 3, 4, 5, 6, 7]
- `case_all_equal`: Only [3, 3, 3, 3, 3] [3, 3, 3, 3, 3]
- `case_all_zero`: Only [0, 0, 0] [0, 0, 0]
- `case_few_values`: Only [2, 0, 2, 1, 0, 1, 2, 0, 1] [0, 0, 0, 1, 1, 1, 2, 2, 2]
- `case_sixteen_shuffled`: Only [9, 3, 14, 0, 11, 6, 15, 1, 12, 7, 4, 13, 2, 10, 5, 8] [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace SortTapestry

theorem case_no_keys : Only [] [] := accepted_alone (by decide +kernel)

theorem case_one_key : Only [7] [7] := accepted_alone (by decide +kernel)

theorem case_two_in_order : Only [1, 2] [1, 2] := accepted_alone (by decide +kernel)

theorem case_two_swapped : Only [2, 1] [1, 2] := accepted_alone (by decide +kernel)

theorem case_sorted : Only [0, 1, 2, 3, 4, 5, 6, 7] [0, 1, 2, 3, 4, 5, 6, 7] := accepted_alone (by decide +kernel)

theorem case_reversed : Only [7, 6, 5, 4, 3, 2, 1, 0] [0, 1, 2, 3, 4, 5, 6, 7] := accepted_alone (by decide +kernel)

theorem case_all_equal : Only [3, 3, 3, 3, 3] [3, 3, 3, 3, 3] := accepted_alone (by decide +kernel)

theorem case_all_zero : Only [0, 0, 0] [0, 0, 0] := accepted_alone (by decide +kernel)

theorem case_few_values : Only [2, 0, 2, 1, 0, 1, 2, 0, 1] [0, 0, 0, 1, 1, 1, 2, 2, 2] := accepted_alone (by decide +kernel)

theorem case_sixteen_shuffled : Only [9, 3, 14, 0, 11, 6, 15, 1, 12, 7, 4, 13, 2, 10, 5, 8] [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] := accepted_alone (by decide +kernel)

end SortTapestry
