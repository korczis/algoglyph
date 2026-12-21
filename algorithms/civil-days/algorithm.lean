/-!
# Days from a civil date and back, in Lean 4

`daysFromCivil` and `civilFromDays` are the two directions `algorithm.rhai` runs (Hinnant,
days_from_civil and civil_from_days), over the integers with Lean's division, which rounds down
for a positive divisor: the era a Rhai script finds by truncating and correcting is found here by
dividing. The year starts on 1 March; an era is 400 years, 146 097 days.

Proved (by `lake build`, with no `sorry`, no `admit` and no axiom beyond Lean's own):
- `yoe_back`: within an era, the year of era comes back from the day of era by the formula
  `(doe - doe / 1460 + doe / 36524 - doe / 146096) / 365`, for every year of era 0 to 399 and every
  day of its March year that exists (day 365 only in a year that ends in a leap day).
- `civil_round_trip`: `civilFromDays (daysFromCivil y m d) = (y, m, d)` for every integer year,
  every month 1 to 12 and every day from 1 to the month's length under the Gregorian rule. So
  `daysFromCivil` is injective on valid dates.
- `parts_of_doe`: every day of an era, 0 to 146 096, is a year of era and an existing day of its
  March year.
- `days_round_trip`: `daysFromCivil` of the date `civilFromDays z` gives `z` back, for every
  integer `z`. With `civil_round_trip`, the two are inverse bijections between valid dates and
  the integers.
- The proofs split an era into centuries, 4-year blocks and years (`core`), and the day number into
  months (`days_of_parts`); `omega` decides each piece.

Not proved:
- That `algorithm.rhai` computes these functions: it runs on 64-bit integers, divides with
  truncation and corrects the era of a negative year; the package tests compare it with
  JavaScript's Date.UTC and an independent day count instead.
- That `civilFromDays z` is a valid date in the sense of `monthLength` (it follows from the two
  round trips only together with injectivity on the image, which is not stated here).
- The weekday and the day of the civil year the package also reports.
-/

namespace Algoglyph.CivilDays

/-- The Gregorian rule. -/
def isLeap (y : Int) : Prop := (y % 4 = 0 ∧ y % 100 ≠ 0) ∨ y % 400 = 0

instance (y : Int) : Decidable (isLeap y) := by unfold isLeap; infer_instance

/-- The days of a month 1 to 12 of a year. -/
def monthLength (y m : Int) : Int :=
  if m = 2 then (if isLeap y then 29 else 28)
  else if m = 4 ∨ m = 6 ∨ m = 9 ∨ m = 11 then 30 else 31

/-- Days since 1970-01-01 of a date: shift the year to start in March, then era, year of era,
day of the March year, day of era. -/
def daysFromCivil (y m d : Int) : Int :=
  let yp := if m ≤ 2 then y - 1 else y
  let era := yp / 400
  let yoe := yp - era * 400
  let mp := if m > 2 then m - 3 else m + 9
  let doy := (153 * mp + 2) / 5 + d - 1
  let doe := yoe * 365 + yoe / 4 - yoe / 100 + doy
  era * 146097 + doe - 719468

/-- The date from an era, a year of era and a day of the March year: the tail of `civilFromDays`. -/
def fromParts (era yoe doy : Int) : Int × Int × Int :=
  let mp := (5 * doy + 2) / 153
  let d := doy - (153 * mp + 2) / 5 + 1
  let m := if mp < 10 then mp + 3 else mp - 9
  (if m ≤ 2 then yoe + era * 400 + 1 else yoe + era * 400, m, d)

/-- The date (year, month, day) of a day number since 1970-01-01. -/
def civilFromDays (z : Int) : Int × Int × Int :=
  let z := z + 719468
  let era := z / 146097
  let doe := z - era * 146097
  let yoe := (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
  fromParts era yoe (doe - (365 * yoe + yoe / 4 - yoe / 100))

/-- Within an era, the formula of the way back on a day of era written by its century `e`, its
4-year block `q`, its year in the block `r` and its day of the March year: the year of era. -/
theorem core (e q r doy : Int) (he : 0 ≤ e ∧ e ≤ 3) (hq : 0 ≤ q ∧ q ≤ 24)
    (hr : 0 ≤ r ∧ r ≤ 3)
    (hd : 0 ≤ doy ∧ (doy ≤ 364 ∨ (doy = 365 ∧ r = 3 ∧ (q ≠ 24 ∨ e = 3)))) :
    let doe := 36524 * e + 1461 * q + 365 * r + doy
    (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 = 100 * e + 4 * q + r := by
  intro doe
  have a : doe / 146096 = (if e = 3 ∧ q = 24 ∧ r = 3 ∧ doy = 365 then 1 else 0) := by
    split <;> omega
  have b : doe / 36524 = e + (if q = 24 ∧ r = 3 ∧ doy = 365 then 1 else 0) := by
    split <;> omega
  have c : doe / 1460 = 25 * e + q + (if 24 * e + q + 365 * r + doy ≥ 1460 then 1 else 0) := by
    split <;> omega
  rw [a, b, c]
  split <;> split <;> split <;> omega

/-- The year of era from the day of era, for any year of era and a day of year that exists. -/
theorem yoe_back (yoe doy : Int) (h0 : 0 ≤ yoe) (h1 : yoe ≤ 399) (h2 : 0 ≤ doy)
    (h3 : doy ≤ 364 ∨ (doy = 365 ∧ yoe % 4 = 3 ∧ (yoe % 100 ≠ 99 ∨ yoe = 399))) :
    (yoe * 365 + yoe / 4 - yoe / 100 + doy - (yoe * 365 + yoe / 4 - yoe / 100 + doy) / 1460
      + (yoe * 365 + yoe / 4 - yoe / 100 + doy) / 36524
      - (yoe * 365 + yoe / 4 - yoe / 100 + doy) / 146096) / 365 = yoe := by
  have h := core (yoe / 100) (yoe % 100 / 4) (yoe % 4) doy (by omega) (by omega) (by omega)
    (by omega)
  have e1 : yoe * 365 + yoe / 4 - yoe / 100 + doy
      = 36524 * (yoe / 100) + 1461 * (yoe % 100 / 4) + 365 * (yoe % 4) + doy := by omega
  have e2 : 100 * (yoe / 100) + 4 * (yoe % 100 / 4) + yoe % 4 = yoe := by omega
  simp only at h
  rw [e1, h, e2]

theorem civil_of_parts (era yoe doy : Int) (h0 : 0 ≤ yoe) (h1 : yoe ≤ 399) (h2 : 0 ≤ doy)
    (h3 : doy ≤ 364 ∨ (doy = 365 ∧ yoe % 4 = 3 ∧ (yoe % 100 ≠ 99 ∨ yoe = 399))) :
    civilFromDays (era * 146097 + (yoe * 365 + yoe / 4 - yoe / 100 + doy) - 719468)
      = fromParts era yoe doy := by
  have hb := yoe_back yoe doy h0 h1 h2 h3
  generalize hdoe : yoe * 365 + yoe / 4 - yoe / 100 + doy = doe at hb
  have he : (era * 146097 + doe - 719468 + 719468) / 146097 = era := by omega
  have hd : era * 146097 + doe - 719468 + 719468 - era * 146097 = doe := by omega
  have hy : doe - (365 * yoe + yoe / 4 - yoe / 100) = doy := by omega
  simp only [civilFromDays, he, hd, hb, hy]

theorem civil_round_trip (y m d : Int) (hm : 1 ≤ m ∧ m ≤ 12)
    (hd : 1 ≤ d ∧ d ≤ monthLength y m) :
    civilFromDays (daysFromCivil y m d) = (y, m, d) := by
  have hm' : m = 1 ∨ m = 2 ∨ m = 3 ∨ m = 4 ∨ m = 5 ∨ m = 6 ∨ m = 7 ∨ m = 8 ∨ m = 9 ∨
      m = 10 ∨ m = 11 ∨ m = 12 := by omega
  rcases hm' with rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl <;>
  · simp (config := { decide := true }) only [monthLength, isLeap, ite_true, ite_false] at hd
    simp (config := { decide := true }) only [daysFromCivil, ite_true, ite_false]
    rw [civil_of_parts _ _ _ (by omega) (by omega) (by omega)
      (by first | omega | (split at hd <;> omega))]
    simp only [fromParts]
    split <;> split <;> simp only [Prod.mk.injEq] <;> omega

/-- Every day of an era is some year of era and an existing day of its March year. -/
theorem parts_of_doe (doe : Int) (h0 : 0 ≤ doe) (h1 : doe ≤ 146096) :
    ∃ e q r doy, (0 ≤ e ∧ e ≤ 3) ∧ (0 ≤ q ∧ q ≤ 24) ∧ (0 ≤ r ∧ r ≤ 3) ∧
      (0 ≤ doy ∧ (doy ≤ 364 ∨ (doy = 365 ∧ r = 3 ∧ (q ≠ 24 ∨ e = 3)))) ∧
      doe = 36524 * e + 1461 * q + 365 * r + doy := by
  by_cases hend : doe = 146096
  · exact ⟨3, 24, 3, 365, by omega, by omega, by omega, by omega, by omega⟩
  by_cases hleap : doe % 36524 % 1461 = 1460
  · exact ⟨doe / 36524, doe % 36524 / 1461, 3, 365, by omega, by omega, by omega, by omega,
      by omega⟩
  · exact ⟨doe / 36524, doe % 36524 / 1461, doe % 36524 % 1461 / 365, doe % 36524 % 1461 % 365,
      by omega, by omega, by omega, by omega, by omega⟩

/-- The way forward from the parts the way back produced. -/
theorem days_of_parts (era yoe doy : Int) (h0 : 0 ≤ yoe) (h1 : yoe ≤ 399) (h2 : 0 ≤ doy)
    (h3 : doy ≤ 365) :
    daysFromCivil (fromParts era yoe doy).1 (fromParts era yoe doy).2.1 (fromParts era yoe doy).2.2
      = era * 146097 + (yoe * 365 + yoe / 4 - yoe / 100 + doy) - 719468 := by
  simp only [fromParts]
  generalize hmp : (5 * doy + 2) / 153 = mp
  have hm : mp = 0 ∨ mp = 1 ∨ mp = 2 ∨ mp = 3 ∨ mp = 4 ∨ mp = 5 ∨ mp = 6 ∨ mp = 7 ∨
      mp = 8 ∨ mp = 9 ∨ mp = 10 ∨ mp = 11 := by omega
  rcases hm with rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl | rfl <;>
  · simp (config := { decide := true }) only [daysFromCivil, ite_true, ite_false]
    have hy : (yoe + era * 400) / 400 = era := by omega
    simp only [hy, Int.add_sub_cancel] <;> omega

theorem days_round_trip (z : Int) :
    daysFromCivil (civilFromDays z).1 (civilFromDays z).2.1 (civilFromDays z).2.2 = z := by
  have hc : civilFromDays z = fromParts ((z + 719468) / 146097)
      ((z + 719468 - (z + 719468) / 146097 * 146097
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 1460
        + (z + 719468 - (z + 719468) / 146097 * 146097) / 36524
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 146096) / 365)
      (z + 719468 - (z + 719468) / 146097 * 146097 -
        (365 * ((z + 719468 - (z + 719468) / 146097 * 146097
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 1460
        + (z + 719468 - (z + 719468) / 146097 * 146097) / 36524
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 146096) / 365)
        + (z + 719468 - (z + 719468) / 146097 * 146097
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 1460
        + (z + 719468 - (z + 719468) / 146097 * 146097) / 36524
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 146096) / 365 / 4
        - (z + 719468 - (z + 719468) / 146097 * 146097
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 1460
        + (z + 719468 - (z + 719468) / 146097 * 146097) / 36524
        - (z + 719468 - (z + 719468) / 146097 * 146097) / 146096) / 365 / 100)) := rfl
  rw [hc]
  generalize hE : (z + 719468) / 146097 = era
  have h0 : 0 ≤ z + 719468 - era * 146097 := by omega
  have h1 : z + 719468 - era * 146097 ≤ 146096 := by omega
  generalize hD : z + 719468 - era * 146097 = doe at h0 h1
  obtain ⟨e, q, r, doy, he, hq, hr, hd, hsum⟩ := parts_of_doe doe h0 h1
  have hy := core e q r doy he hq hr hd
  simp only at hy
  rw [← hsum] at hy
  rw [hy]
  clear hy hc
  have hdoy : doe - (365 * (100 * e + 4 * q + r) + (100 * e + 4 * q + r) / 4
      - (100 * e + 4 * q + r) / 100) = doy := by omega
  rw [hdoy, days_of_parts _ _ _ (by omega) (by omega) (by omega) (by omega)]
  clear hdoy hE
  omega

end Algoglyph.CivilDays
