import algorithms.«civil-days».algorithm

/-!
# Days from a civil date and back, the reference cases stated to Lean

Derived by scripts/contract.mjs (npm run contract) from algorithms/civil-days/cases.json: never edited.
Each reference case is stated to Lean and decided by computation, which the kernel checks for
that one input.

Proved (by `lake build`, with no `sorry`):
- `case_epoch`: daysFromCivil (1970) 1 1 = (0) ∧ civilFromDays (0) = ((1970), 1, 1)
- `case_before_epoch`: daysFromCivil (1969) 12 31 = (-1) ∧ civilFromDays (-1) = ((1969), 12, 31)
- `case_leap_day_2000`: daysFromCivil (2000) 2 29 = (11016) ∧ civilFromDays (11016) = ((2000), 2, 29)
- `case_century_not_leap`: daysFromCivil (1900) 3 1 = (-25508) ∧ civilFromDays (-25508) = ((1900), 3, 1)
- `case_era_start`: daysFromCivil (0) 3 1 = (-719468) ∧ civilFromDays (-719468) = ((0), 3, 1)
- `case_year_zero_new_year`: daysFromCivil (0) 1 1 = (-719528) ∧ civilFromDays (-719528) = ((0), 1, 1)
- `case_julian_day_zero`: daysFromCivil (-4713) 11 24 = (-2440588) ∧ civilFromDays (-2440588) = ((-4713), 11, 24)
- `case_negative_leap_day`: daysFromCivil (-400) 2 29 = (-865566) ∧ civilFromDays (-865566) = ((-400), 2, 29)
- `case_end_of_a_year`: daysFromCivil (2023) 12 31 = (19722) ∧ civilFromDays (19722) = ((2023), 12, 31)
- `case_far_past`: daysFromCivil (-1000000) 1 1 = (-365962028) ∧ civilFromDays (-365962028) = ((-1000000), 1, 1)
- `case_far_future`: daysFromCivil (1000000) 12 31 = (364523337) ∧ civilFromDays (364523337) = ((1000000), 12, 31)

Not proved:
- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same
  cases.json; Lean states only that the model returns them. This is output correspondence on
  these cases, not a proof about the Rhai.
-/

namespace Algoglyph.CivilDays

theorem case_epoch : daysFromCivil (1970) 1 1 = (0) ∧ civilFromDays (0) = ((1970), 1, 1) := by decide

theorem case_before_epoch : daysFromCivil (1969) 12 31 = (-1) ∧ civilFromDays (-1) = ((1969), 12, 31) := by decide

theorem case_leap_day_2000 : daysFromCivil (2000) 2 29 = (11016) ∧ civilFromDays (11016) = ((2000), 2, 29) := by decide

theorem case_century_not_leap : daysFromCivil (1900) 3 1 = (-25508) ∧ civilFromDays (-25508) = ((1900), 3, 1) := by decide

theorem case_era_start : daysFromCivil (0) 3 1 = (-719468) ∧ civilFromDays (-719468) = ((0), 3, 1) := by decide

theorem case_year_zero_new_year : daysFromCivil (0) 1 1 = (-719528) ∧ civilFromDays (-719528) = ((0), 1, 1) := by decide

theorem case_julian_day_zero : daysFromCivil (-4713) 11 24 = (-2440588) ∧ civilFromDays (-2440588) = ((-4713), 11, 24) := by decide

theorem case_negative_leap_day : daysFromCivil (-400) 2 29 = (-865566) ∧ civilFromDays (-865566) = ((-400), 2, 29) := by decide

theorem case_end_of_a_year : daysFromCivil (2023) 12 31 = (19722) ∧ civilFromDays (19722) = ((2023), 12, 31) := by decide

theorem case_far_past : daysFromCivil (-1000000) 1 1 = (-365962028) ∧ civilFromDays (-365962028) = ((-1000000), 1, 1) := by decide

theorem case_far_future : daysFromCivil (1000000) 12 31 = (364523337) ∧ civilFromDays (364523337) = ((1000000), 12, 31) := by decide

end Algoglyph.CivilDays
