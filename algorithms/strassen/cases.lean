import algorithms.«strassen».algorithm

/-!
# Strassen's matrix multiplication, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/strassen/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_one_by_one`: product [[7]] [[-6]] = ([[-42]], 1)
- `case_two_by_two`: product [[1, 2], [3, 4]] [[5, 6], [7, 8]] = ([[19, 22], [43, 50]], 7)
- `case_identity_left`: product [[1, 0], [0, 1]] [[4, -3], [2, 9]] = ([[4, -3], [2, 9]], 7)
- `case_zero_matrix`: product [[0, 0], [0, 0]] [[1, 2], [3, 4]] = ([[0, 0], [0, 0]], 7)
- `case_not_commutative`: product [[5, 6], [7, 8]] [[1, 2], [3, 4]] = ([[23, 34], [31, 46]], 7)
- `case_four_by_four`: product [[1, 2, 3, 4], [5, 6, 7, 8], [9, 8, 7, 6], [5, 4, 3, 2]] [[1, 0, -1, 2], [0, 3, 1, 0], [2, -2, 0, 1], [1, 1, 1, 1]] = ([[11, 4, 5, 9], [27, 12, 9, 25], [29, 16, 5, 31], [13, 8, 1, 15]], 49)
- `case_largest_magnitude`: product [[1000000, -1000000], [1000000, 1000000]] [[1000000, 1000000], [-1000000, 1000000]] = ([[2000000000000, 0], [0, 2000000000000]], 7)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Strassen

theorem case_one_by_one : product [[7]] [[-6]] = ([[-42]], 1) := by decide +kernel

theorem case_two_by_two : product [[1, 2], [3, 4]] [[5, 6], [7, 8]] = ([[19, 22], [43, 50]], 7) := by decide +kernel

theorem case_identity_left : product [[1, 0], [0, 1]] [[4, -3], [2, 9]] = ([[4, -3], [2, 9]], 7) := by decide +kernel

theorem case_zero_matrix : product [[0, 0], [0, 0]] [[1, 2], [3, 4]] = ([[0, 0], [0, 0]], 7) := by decide +kernel

theorem case_not_commutative : product [[5, 6], [7, 8]] [[1, 2], [3, 4]] = ([[23, 34], [31, 46]], 7) := by decide +kernel

theorem case_four_by_four : product [[1, 2, 3, 4], [5, 6, 7, 8], [9, 8, 7, 6], [5, 4, 3, 2]] [[1, 0, -1, 2], [0, 3, 1, 0], [2, -2, 0, 1], [1, 1, 1, 1]] = ([[11, 4, 5, 9], [27, 12, 9, 25], [29, 16, 5, 31], [13, 8, 1, 15]], 49) := by decide +kernel

theorem case_largest_magnitude : product [[1000000, -1000000], [1000000, 1000000]] [[1000000, 1000000], [-1000000, 1000000]] = ([[2000000000000, 0], [0, 2000000000000]], 7) := by decide +kernel

end Algoglyph.Strassen
