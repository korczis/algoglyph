import algorithms.«karatsuba».algorithm

/-!
# Karatsuba's product, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/karatsuba/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_single_coefficients`: eval 1000003 (kara 0 [7] [-6]).1 = eval 1000003 [-42] ∧ (kara 0 [7] [-6]).2 = 1
- `case_two_by_two`: eval 1000003 (kara 1 [1, 2] [3, 4]).1 = eval 1000003 [3, 10, 8] ∧ (kara 1 [1, 2] [3, 4]).2 = 3
- `case_signed`: eval 1000003 (kara 2 [1, 1] [1, 0, -1]).1 = eval 1000003 [1, 1, -1, -1] ∧ (kara 2 [1, 1] [1, 0, -1]).2 = 9
- `case_zero_factor`: eval 1000003 (kara 2 [0, 0, 0] [5, -1, 2]).1 = eval 1000003 [0, 0, 0, 0, 0] ∧ (kara 2 [0, 0, 0] [5, -1, 2]).2 = 9
- `case_three_coefficients`: eval 1000003 (kara 2 [1, 2, 3] [4, 5, 6]).1 = eval 1000003 [4, 13, 28, 27, 18] ∧ (kara 2 [1, 2, 3] [4, 5, 6]).2 = 9
- `case_carrying_digits`: eval 1000003 (kara 1 [9, 9] [9, 9]).1 = eval 1000003 [81, 162, 81] ∧ (kara 1 [9, 9] [9, 9]).2 = 3
- `case_one_long_factor`: eval 1000003 (kara 3 [1, 2, 3, 4, 5] [2]).1 = eval 1000003 [2, 4, 6, 8, 10] ∧ (kara 3 [1, 2, 3, 4, 5] [2]).2 = 27
- `case_largest_magnitude`: eval 1000003 (kara 1 [1000000, -1000000] [-1000000, 1000000]).1 = eval 1000003 [-1000000000000, 2000000000000, -1000000000000] ∧ (kara 1 [1000000, -1000000] [-1000000, 1000000]).2 = 3

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Karatsuba

theorem case_single_coefficients : eval 1000003 (kara 0 [7] [-6]).1 = eval 1000003 [-42] ∧ (kara 0 [7] [-6]).2 = 1 := by decide +kernel

theorem case_two_by_two : eval 1000003 (kara 1 [1, 2] [3, 4]).1 = eval 1000003 [3, 10, 8] ∧ (kara 1 [1, 2] [3, 4]).2 = 3 := by decide +kernel

theorem case_signed : eval 1000003 (kara 2 [1, 1] [1, 0, -1]).1 = eval 1000003 [1, 1, -1, -1] ∧ (kara 2 [1, 1] [1, 0, -1]).2 = 9 := by decide +kernel

theorem case_zero_factor : eval 1000003 (kara 2 [0, 0, 0] [5, -1, 2]).1 = eval 1000003 [0, 0, 0, 0, 0] ∧ (kara 2 [0, 0, 0] [5, -1, 2]).2 = 9 := by decide +kernel

theorem case_three_coefficients : eval 1000003 (kara 2 [1, 2, 3] [4, 5, 6]).1 = eval 1000003 [4, 13, 28, 27, 18] ∧ (kara 2 [1, 2, 3] [4, 5, 6]).2 = 9 := by decide +kernel

theorem case_carrying_digits : eval 1000003 (kara 1 [9, 9] [9, 9]).1 = eval 1000003 [81, 162, 81] ∧ (kara 1 [9, 9] [9, 9]).2 = 3 := by decide +kernel

theorem case_one_long_factor : eval 1000003 (kara 3 [1, 2, 3, 4, 5] [2]).1 = eval 1000003 [2, 4, 6, 8, 10] ∧ (kara 3 [1, 2, 3, 4, 5] [2]).2 = 27 := by decide +kernel

theorem case_largest_magnitude : eval 1000003 (kara 1 [1000000, -1000000] [-1000000, 1000000]).1 = eval 1000003 [-1000000000000, 2000000000000, -1000000000000] ∧ (kara 1 [1000000, -1000000] [-1000000, 1000000]).2 = 3 := by decide +kernel

end Algoglyph.Karatsuba
