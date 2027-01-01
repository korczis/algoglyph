import algorithms.«euclid-gcd».algorithm

/-!
# Euclid's algorithm, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/euclid-gcd/cases.json: never edited.
Each reference case is stated to Lean. `euclid_eq_gcd` of algorithm.lean reduces it to a condition that is
decided by computation, which the kernel checks for that one input.

Proved (by `lake build`, with no `sorry`):
- `case_coprime_pair`: euclid 1071 462 = 21
- `case_swapped_operands`: euclid 462 1071 = 21
- `case_equal_operands`: euclid 7 7 = 7
- `case_b_divides_a`: euclid 100 10 = 10
- `case_coprime_small`: euclid 17 5 = 1
- `case_one_one`: euclid 1 1 = 1
- `case_fibonacci_slowest`: euclid 956722026041 591286729879 = 1
- `case_large_primes`: euclid 100000007 100000037 = 1

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.EuclidGcd

theorem case_coprime_pair : euclid 1071 462 = 21 := by rw [euclid_eq_gcd]; decide

theorem case_swapped_operands : euclid 462 1071 = 21 := by rw [euclid_eq_gcd]; decide

theorem case_equal_operands : euclid 7 7 = 7 := by rw [euclid_eq_gcd]; decide

theorem case_b_divides_a : euclid 100 10 = 10 := by rw [euclid_eq_gcd]; decide

theorem case_coprime_small : euclid 17 5 = 1 := by rw [euclid_eq_gcd]; decide

theorem case_one_one : euclid 1 1 = 1 := by rw [euclid_eq_gcd]; decide

theorem case_fibonacci_slowest : euclid 956722026041 591286729879 = 1 := by rw [euclid_eq_gcd]; decide

theorem case_large_primes : euclid 100000007 100000037 = 1 := by rw [euclid_eq_gcd]; decide

end Algoglyph.EuclidGcd
