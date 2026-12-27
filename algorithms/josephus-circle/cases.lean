import algorithms.«josephus-circle».algorithm

/-!
# Josephus problem, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/josephus-circle/cases.json: never edited.
Each reference case is stated to Lean and proved by the model's own correctness theorem.

Proved (by `lake build`, with no `sorry`):
- `case_one_person`: survivor 1 7 = 1
- `case_two_people`: survivor 2 3 = 2
- `case_everyone_in_turn`: survivor 6 1 = 6
- `case_textbook`: survivor 9 5 = 8
- `case_legend`: survivor 41 3 = 31
- `case_power_of_two`: survivor 64 2 = 1
- `case_past_a_power_of_two`: survivor 71 2 = 15
- `case_count_longer_than_the_circle`: survivor 5 200 = 3
- `case_largest`: survivor 200 200 = 149

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.JosephusCircle

theorem case_one_person : survivor 1 7 = 1 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_two_people : survivor 2 3 = 2 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_everyone_in_turn : survivor 6 1 = 6 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_textbook : survivor 9 5 = 8 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_legend : survivor 41 3 = 31 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_power_of_two : survivor 64 2 = 1 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_past_a_power_of_two : survivor 71 2 = 15 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_count_longer_than_the_circle : survivor 5 200 = 3 := by rw [survivor_eq (by decide)]; decide +kernel

theorem case_largest : survivor 200 200 = 149 := by rw [survivor_eq (by decide)]; decide +kernel

end Algoglyph.JosephusCircle
