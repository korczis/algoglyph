import algorithms.«linear-congruential».algorithm

/-!
# Linear congruential generator, the numbers of the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/linear-congruential/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_smallest_modulus`: orbit 1 1 2 4 (step 1 1 2 0) = [1, 0, 1, 0]
- `case_full_period`: orbit 5 3 16 16 (step 5 3 16 7) = [6, 1, 8, 11, 10, 5, 12, 15, 14, 9, 0, 3, 2, 13, 4, 7]
- `case_toy_of_the_plate`: orbit 137 187 256 8 (step 137 187 256 146) = [221, 0, 187, 206, 249, 252, 151, 138]
- `case_constant`: orbit 1 0 10 4 (step 1 0 10 1) = [1, 1, 1, 1]
- `case_odd_start`: orbit 2 0 3 4 (step 2 0 3 1) = [2, 1, 2, 1]
- `case_quartered_modulus`: orbit 5 0 1024 6 (step 5 0 1024 7) = [35, 175, 875, 279, 371, 831]
- `case_short_cycle`: orbit 1761855083 0 2147483647 6 (step 1761855083 0 2147483647 4243) = [160541962, 1420875615, 1863716558, 54059767, 1390127551, 525422507]
- `case_largest_products`: orbit 2147483647 2147483647 2147483648 4 (step 2147483647 2147483647 2147483648 2147483646) = [1, 2147483646, 1, 2147483646]

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.LinearCongruential

theorem case_smallest_modulus : orbit 1 1 2 4 (step 1 1 2 0) = [1, 0, 1, 0] := by decide +kernel

theorem case_full_period : orbit 5 3 16 16 (step 5 3 16 7) = [6, 1, 8, 11, 10, 5, 12, 15, 14, 9, 0, 3, 2, 13, 4, 7] := by decide +kernel

theorem case_toy_of_the_plate : orbit 137 187 256 8 (step 137 187 256 146) = [221, 0, 187, 206, 249, 252, 151, 138] := by decide +kernel

theorem case_constant : orbit 1 0 10 4 (step 1 0 10 1) = [1, 1, 1, 1] := by decide +kernel

theorem case_odd_start : orbit 2 0 3 4 (step 2 0 3 1) = [2, 1, 2, 1] := by decide +kernel

theorem case_quartered_modulus : orbit 5 0 1024 6 (step 5 0 1024 7) = [35, 175, 875, 279, 371, 831] := by decide +kernel

theorem case_short_cycle : orbit 1761855083 0 2147483647 6 (step 1761855083 0 2147483647 4243) = [160541962, 1420875615, 1863716558, 54059767, 1390127551, 525422507] := by decide +kernel

theorem case_largest_products : orbit 2147483647 2147483647 2147483648 4 (step 2147483647 2147483647 2147483648 2147483646) = [1, 2147483646, 1, 2147483646] := by decide +kernel

end Algoglyph.LinearCongruential
