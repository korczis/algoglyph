---
id: civil-days
title: Days from a civil date and back
aliases:
  - days_from_civil
  - civil_from_days
taxonomy: numerics/number-theory
status: live
engine: custom
schema: algoglyph.entry/v2
sources:
  - id: hinnant-2013-date-algorithms
    purpose: algorithm-reference
tags:
  - calendar
  - gregorian
  - date-arithmetic
interaction: Choose a year, month and day (the day clamped to its month); step through the shifted year, the era, the year of era, the day of the March year and the day of era to the day number, then back to the same date, with the era drawn as 400 March years and the March year as its months.
complexity: O(1); a fixed number of integer additions, multiplications and divisions in each direction
motivation: A deadline written as a date has to become a number of seconds before it can be compared, signed or replayed, and the conversion must give the same day on every machine.
pedagogy:
  difficulty: introductory
  objectives:
  - Shift the year to start on 1 March, so that the leap day is the last day of its year and every month before it has a fixed offset.
  - Split time into eras of 400 years, each exactly 146097 days, and work only with the year and the day inside one era.
  - Turn a day number back into a date with the same pieces in reverse, and see that the two directions are inverses on every valid date.
  misconceptions:
  - A year divisible by 4 is a leap year; 1900 and 2100 are not, only those divisible by 400 among the centuries.
  - Integer division rounds down; Rhai and C truncate toward zero, so a negative year needs its era corrected before dividing.
  - Year 0 does not exist; in the proleptic Gregorian calendar it is 1 BC, and a leap year.
  exercises:
  - id: day-of-year-off-by-one
    prompt: Count the day of the March year from 1 instead of 0, then run it and read which property the independent oracle names. Every date moves one day later.
    input: { year: 2000, month: 2, day: 29 }
    mutations:
    - { find: 'let doy = (153 * mp + 2) / 5 + d - 1;', replace: 'let doy = (153 * mp + 2) / 5 + d;' }
    violates: [days-by-year-counting, date-back-by-search]
  - id: truncated-era
    prompt: Divide by 400 with Rhai's own truncating division, without the correction for a negative year, and convert a date before year 0. Which property refuses it?
    input: { year: -4713, month: 11, day: 24 }
    mutations:
    - { find: '(if n >= 0 { n } else { n - (length - 1) }) / length', replace: 'n / length' }
    violates: [days-by-year-counting]
  - id: check-lies
    prompt: The day of the year off by one again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { year: 2000, month: 2, day: 29 }
    mutations:
    - { find: 'let doy = (153 * mp + 2) / 5 + d - 1;', replace: 'let doy = (153 * mp + 2) / 5 + d;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [days-by-year-counting]
algorithm:
  paradigm: transform
  properties: { deterministic: true }
  limitations:
  - The calendar is the proleptic Gregorian one, extended backwards before 1582 as if it had always applied.
  - The year is bounded by ±10^6, so every intermediate stays far inside 64 bits.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: civil-date-in-range, statement: 'year, month and day are integers: the year within ±10^6, the month from 1 to 12, the day from 1 to 31.' }
  - { id: civil-date-exists, statement: 'The day exists in its month: 30 days in April, June, September and November, 29 in February of a leap year, 28 in February otherwise.' }
  oracle: civil-days-reference
  properties:
  - days-by-year-counting
  - date-back-by-search
  - weekday-by-zeller
  - calendar-facts
  - steps-replay
  trace:
    path: steps
    adapter: civil-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for its model over the integers with floored division, that civilFromDays inverts daysFromCivil on every valid date of every year, and that daysFromCivil inverts civilFromDays on every integer day, and states each reference case to Lean; nothing proves that algorithm.rhai, which divides with truncation and corrects the era, computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CivilDays
      title: Days from a civil date and back, the reference cases stated to Lean
      statement: daysFromCivil ({year}) {month} {day} = ({days}) ∧ civilFromDays ({days}) = (({year}), {month}, {day})
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'let doy = (153 * mp + 2) / 5 + d - 1;', replace: 'let doy = (153 * mp + 2) / 5 + d;' }
    editViolates: days-by-year-counting
    editLabel: the day of the March year
    stepWord: Direction
    lieViolates: [days-by-year-counting]
---

The number of days between 1970-01-01 and a date of the proleptic Gregorian calendar, with integer
arithmetic alone, and the date back from that number.

The year is shifted to begin on 1 March. February becomes the last month, so its leap day is the
last day of the year and the offset of every month is fixed: the day of the March year is
⌊(153·mp + 2) / 5⌋ + day − 1, where mp counts months from March. Time is then split into eras of
400 years, each exactly 146 097 days, because the Gregorian rule repeats every 400 years: the era,
the year inside it (0 to 399) and the day inside it (0 to 146 096) are all that is computed, and the
result is era · 146 097 + day of era, less the 719 468 days from 0000-03-01 to the epoch.

The way back divides the day of the era into years by removing the leap days it holds (one per
1460 days, one fewer per 36 524, one more per 146 096) before dividing by 365, then reads the month
from the day of the March year with the inverse of the same line, ⌊(5·doy + 2) / 153⌋.

Both directions are inverses on every valid date. A day count by whole years from year 0 and a
table of month lengths, which shares no step with this one, judges every answer; Zeller's
congruence judges the weekday. Grand Finale's strict UTC instants use the Rust kernel of the same
algorithm (`civil` in algoglyph-kernels).

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `day` | integer | 29 | 1 to 31 |
| `month` | integer | 2 | 1 to 12 |
| `year` | integer | 2000 | -1000000 to 1000000 |

## Result of the reference request

| Field | Value |
|---|---|
| `day_of_year` | 60 |
| `days` | 11016 |
| `leap` | true |
| `steps` | [{ 11 fields }, { 11 fields }] |
| `weekday` | 2 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `day_of_year`, `days`, `leap`, `weekday`
- a table of `steps` (["day", "days", "doe", "doy", … 12 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.civil-days) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/civil-days) |
| CLI | `echo '{"day":29,"month":2,"year":2000}' \| just capabilities invoke algoglyph.civil-days -` |
| Rhai | `civil_days(#{ … })` or `invoke("algoglyph.civil-days", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.civil-days/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_civil-days` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
