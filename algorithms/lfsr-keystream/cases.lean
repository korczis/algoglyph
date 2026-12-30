import algorithms.«lfsr-keystream».algorithm

/-!
# Linear-feedback shift register, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/lfsr-keystream/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_four_bit_primitive`: keystream 4 [4, 3] (8 * ([0, 0] : List Nat).length) 1 = [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1] ∧ isPeriod (step 4 [4, 3]) 1 15 = true
- `case_eight_bit_key`: keystream 8 [8, 6, 5, 4] (8 * ([107, 101, 121] : List Nat).length) 103 = [1, 1, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0] ∧ isPeriod (step 8 [8, 6, 5, 4]) 103 255 = true
- `case_not_primitive`: keystream 4 [4, 2] (8 * ([255] : List Nat).length) 1 = [1, 0, 0, 0, 1, 0, 1, 0] ∧ isPeriod (step 4 [4, 2]) 1 6 = true
- `case_same_taps_another_start`: keystream 4 [4, 2] (8 * ([0] : List Nat).length) 6 = [0, 1, 1, 0, 1, 1, 0, 1] ∧ isPeriod (step 4 [4, 2]) 6 3 = true
- `case_ring_counter`: keystream 5 [5] (8 * ([0] : List Nat).length) 1 = [1, 0, 0, 0, 0, 1, 0, 0] ∧ isPeriod (step 5 [5]) 1 5 = true
- `case_all_ones_stay`: keystream 3 [3] (8 * ([85] : List Nat).length) 7 = [1, 1, 1, 1, 1, 1, 1, 1] ∧ isPeriod (step 3 [3]) 7 1 = true
- `case_empty_message`: keystream 5 [5, 3] (8 * ([] : List Nat).length) 17 = [] ∧ isPeriod (step 5 [5, 3]) 17 31 = true

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.LfsrKeystream

theorem case_four_bit_primitive : keystream 4 [4, 3] (8 * ([0, 0] : List Nat).length) 1 = [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1] ∧ isPeriod (step 4 [4, 3]) 1 15 = true := by decide +kernel

theorem case_eight_bit_key : keystream 8 [8, 6, 5, 4] (8 * ([107, 101, 121] : List Nat).length) 103 = [1, 1, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0] ∧ isPeriod (step 8 [8, 6, 5, 4]) 103 255 = true := by decide +kernel

theorem case_not_primitive : keystream 4 [4, 2] (8 * ([255] : List Nat).length) 1 = [1, 0, 0, 0, 1, 0, 1, 0] ∧ isPeriod (step 4 [4, 2]) 1 6 = true := by decide +kernel

theorem case_same_taps_another_start : keystream 4 [4, 2] (8 * ([0] : List Nat).length) 6 = [0, 1, 1, 0, 1, 1, 0, 1] ∧ isPeriod (step 4 [4, 2]) 6 3 = true := by decide +kernel

theorem case_ring_counter : keystream 5 [5] (8 * ([0] : List Nat).length) 1 = [1, 0, 0, 0, 0, 1, 0, 0] ∧ isPeriod (step 5 [5]) 1 5 = true := by decide +kernel

theorem case_all_ones_stay : keystream 3 [3] (8 * ([85] : List Nat).length) 7 = [1, 1, 1, 1, 1, 1, 1, 1] ∧ isPeriod (step 3 [3]) 7 1 = true := by decide +kernel

theorem case_empty_message : keystream 5 [5, 3] (8 * ([] : List Nat).length) 17 = [] ∧ isPeriod (step 5 [5, 3]) 17 31 = true := by decide +kernel

end Algoglyph.LfsrKeystream
