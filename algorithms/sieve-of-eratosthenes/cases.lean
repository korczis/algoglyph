import algorithms.«sieve-of-eratosthenes».algorithm

/-!
# Sieve of Eratosthenes, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/sieve-of-eratosthenes/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_smallest`: (primesUpTo 2).length = 1
- `case_three`: (primesUpTo 3).length = 2
- `case_first_square`: (primesUpTo 4).length = 2
- `case_ten`: (primesUpTo 10).length = 4
- `case_thirty`: (primesUpTo 30).length = 10
- `case_reference_request`: (primesUpTo 100).length = 25
- `case_two_hundred`: (primesUpTo 200).length = 46
- `case_six_hundred`: (primesUpTo 600).length = 109
- `case_thousand`: (primesUpTo 1000).length = 168

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.Sieve

theorem case_smallest : (primesUpTo 2).length = 1 := by decide +kernel

theorem case_three : (primesUpTo 3).length = 2 := by decide +kernel

theorem case_first_square : (primesUpTo 4).length = 2 := by decide +kernel

theorem case_ten : (primesUpTo 10).length = 4 := by decide +kernel

theorem case_thirty : (primesUpTo 30).length = 10 := by decide +kernel

theorem case_reference_request : (primesUpTo 100).length = 25 := by decide +kernel

theorem case_two_hundred : (primesUpTo 200).length = 46 := by decide +kernel

theorem case_six_hundred : (primesUpTo 600).length = 109 := by decide +kernel

theorem case_thousand : (primesUpTo 1000).length = 168 := by decide +kernel

end Algoglyph.Sieve
