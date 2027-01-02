import algorithms.«bin-packing».algorithm

/-!
# First-fit decreasing, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/bin-packing/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_no_items`: Answers 10 [] 0 0
- `case_full_items`: Answers 10 [10, 10, 10] 3 3
- `case_example`: Answers 10 [6, 5, 5, 4, 3, 7, 2, 2, 5, 1] 4 4
- `case_halves_and_crumbs`: Answers 100 [50, 3, 50, 2, 50, 1, 50, 3, 50, 2, 50, 1] 4 4
- `case_near_thirds`: Answers 100 [34, 26, 40, 30, 33, 27, 38, 29, 35] 4 3
- `case_unit_capacity`: Answers 1 [1, 1, 1, 1] 4 4

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.BinPacking

theorem case_no_items : Answers 10 [] 0 0 := by decide +kernel

theorem case_full_items : Answers 10 [10, 10, 10] 3 3 := by decide +kernel

theorem case_example : Answers 10 [6, 5, 5, 4, 3, 7, 2, 2, 5, 1] 4 4 := by decide +kernel

theorem case_halves_and_crumbs : Answers 100 [50, 3, 50, 2, 50, 1, 50, 3, 50, 2, 50, 1] 4 4 := by decide +kernel

theorem case_near_thirds : Answers 100 [34, 26, 40, 30, 33, 27, 38, 29, 35] 4 3 := by decide +kernel

theorem case_unit_capacity : Answers 1 [1, 1, 1, 1] 4 4 := by decide +kernel

end Algoglyph.BinPacking
