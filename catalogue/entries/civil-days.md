---
id: civil-days
title: Days from a civil date and back
taxonomy: numerics/number-theory
status: planned
engine: custom
schema: algoglyph.entry/v2
tags:
  - calendar
  - gregorian
  - date-arithmetic
---

Counts the days between 1970-01-01 and a proleptic Gregorian date with integer arithmetic alone, by
shifting the year to start in March and splitting time into 400-year eras of 146 097 days, and
turns a day number back into its year, month and day; the two are inverses on every valid date.

Reference to start from: Hinnant (2013), "chrono-Compatible Low-Level Date Algorithms"
(days_from_civil, civil_from_days). Consumer: Grand Finale's strict UTC instants
(github.com/korczis/grand-finale, the time module of gf-model), which compute it in place today.
