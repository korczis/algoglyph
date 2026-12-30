---
# Derived by `node scripts/i18n.mjs --write` from algorithms/civil-days (i18n/*.md, algorithm.rhai, contract.json), algorithms/civil-days/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: civil-days
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Days from a civil date and back

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/civil-days?file=algorithms%2Fcivil-days%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The days between 1970-01-01 and a date of the proleptic Gregorian calendar, with integer arithmetic alone, and the date back from that day number (Hinnant, days_from_civil and civil_from_days). The year is shifted to start on 1 March, so the leap day is the last day of its year; time splits into eras of 400 years, each exactly 146 097 days long. Every step stays within one era: the year of the era, the day of that year counted from March, the day of the era.

## Motivation

A deadline written as a date must become a number before it can be compared, added to or signed,
and a signed decision replayed on another machine must find the same day. Counting the days from
1970-01-01 year by year is slow for a distant date and easy to get wrong at a century; the
calendar repeats exactly every 400 years, so a few integer divisions find any day without a loop
and without a table of years. Grand Finale's strict UTC instants run on this conversion.

## How it works

The two rows of `steps` are the two directions: `to-days` decomposes the date, `to-date` turns the day number back into a date, which is the input again.

### Step by step

1. Shift the year to start on 1 March: January and February belong to the year before, so the leap day is the last day of its year.
2. Find the era, the shifted year divided by 400 and rounded down, and the year of the era, 0 to 399.
3. Find the day of the March year from the month's fixed offset plus the day, less one.
4. Find the day of the era: 365 days a year, a leap day every 4 years, none every 100.
5. The day number is the days of all eras before, plus the day of the era; the days from 0000-03-01 to 1970-01-01 are subtracted.
6. Back: divide the day number into eras, remove the era's leap days from the day of the era and divide by 365 for the year, then read the month from the day of the year with the inverse line.

```math
t = \left\lfloor \frac{153m + 2}{5} \right\rfloor + d - 1, \qquad u = 365y + \left\lfloor \frac{y}{4} \right\rfloor - \left\lfloor \frac{y}{100} \right\rfloor + t, \qquad N = 146097g + u - 719468
```

With the month m counted from March as 0 and the day d, t is the day of the March year. With y for the
year of the era, u is the day of the era; with g for the era, N is the day number.

```math
m = \left\lfloor \frac{5t + 2}{153} \right\rfloor
```

On the way back the same line, turned round, gives the month from the day of the March year.

## Assumptions

- year, month and day are integers: the year within ±10^6, the month from 1 to 12, the day from 1 to 31.
- The day exists in its month: 30 days in April, June, September and November, 29 in February of a leap year, 28 in February otherwise.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `day` | integer | `29` | from 1, to 31 | the day of the month; it must exist in that month |
| `month` | integer | `2` | from 1, to 12 |  |
| `year` | integer | `2000` | from -1000000, to 1000000 | the proleptic Gregorian year; year 0 is 1 BC |

## Output

| Field | Type |
|---|---|
| `day_of_year` | integer |
| `days` | integer |
| `leap` | yes or no |
| `steps` | [undefined] |
| `weekday` | integer |

## Complexity

**O(1); a fixed number of integer additions, multiplications and divisions in each direction**

Both directions take a fixed handful of additions, multiplications and divisions, whatever the year:
no loop runs over years or months. The cost a reader can see is the number of steps in the trace,
two, one per direction. The bound on the year, a million either way, only keeps every intermediate
far inside 64 bits.

## Learning objectives

- Shift the year to start on 1 March, so that the leap day is the last day of its year and every month before it has a fixed offset.
- Split time into eras of 400 years, each exactly 146097 days, and work only with the year and the day inside one era.
- Turn a day number back into a date with the same pieces in reverse, and see that the two directions are inverses on every valid date.

## Common misconceptions

- A year divisible by 4 is a leap year; 1900 and 2100 are not, only those divisible by 400 among the centuries.
- Integer division rounds down; Rhai and C truncate toward zero, so a negative year needs its era corrected before dividing.
- Year 0 does not exist; in the proleptic Gregorian calendar it is 1 BC, and a leap year.

## Exercises

- **day-of-year-off-by-one** · Count the day of the March year from 1 instead of 0, then run it and read which property the independent oracle names. Every date moves one day later.
- **truncated-era** · Divide by 400 with Rhai's own truncating division, without the correction for a negative year, and convert a date before year 0. Which property refuses it?
- **check-lies** · The day of the year off by one again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/civil-days), choose **Step**
and run the reference request below, 29 February 2000: day 11016, a Tuesday, and the way back gives
the same date. Then try 1 March 1900, the day after 28 February in a century year, and 24 November
of year -4713, day 0 of the Julian day number, before year 0.

```json input
{"year":2000,"month":2,"day":29}
```

## What the independent oracle checks

- `days-by-year-counting`: the day number is the count by whole years from year 0 and whole months, less the 719528 days before 1970
- `date-back-by-search`: the date the trace turns the day number back into is the input, and a search over the year count finds the same date
- `weekday-by-zeller`: the ISO weekday (Monday 1) is Zeller's congruence on the date
- `calendar-facts`: leap follows the Gregorian rule and day_of_year is the months before plus the day
- `steps-replay`: the to-days and to-date rows replay with floored division, each value from the one before it

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its model over the integers with floored division, that civilFromDays inverts daysFromCivil on every valid date of every year, and that daysFromCivil inverts civilFromDays on every integer day, and states each reference case to Lean; nothing proves that algorithm.rhai, which divides with truncation and corrects the era, computes that model.

## Teaching notes

Ask learners why the year should start in March before any arithmetic is done: the irregular month
then comes last, and every other month starts at a fixed offset. The first broken exercise counts
the day of the March year from 1: every date lands one day late, and the independent count by years
and months names it. The second divides by 400 with truncation and breaks only dates before year 0,
which is why a negative year is worth testing. Lean proves both round trips for a model over the
integers; the script is checked by the tests against JavaScript's Date and by the oracle.

## Accessibility

The trace is two rows of numbers, one per direction, each naming its pieces: the era, the year of
the era, the day of the March year and the day of the era. Nothing is said by colour alone. The plate
shows the era as 400 bars, a leap year taller than the others, and the March year as twelve bars,
with the date's year and day marked; every step also writes the same piece as a line of text under
the picture. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"day":29,"month":2,"year":2000}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.civil-days) · [its plate](https://korczis.github.io/algoglyph/#/p/civil-days) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/civil-days?file=algorithms%2Fcivil-days%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"day":29,"month":2,"year":2000}' \| just capabilities invoke algoglyph.civil-days -` |
| HTTP | `POST /capabilities/algoglyph.civil-days/invoke` (`just capabilities http`) |
| MCP | `algoglyph_civil-days` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:c7e63dd04d94671e7b27356131f8a0f6e20df334af2712ffa59ae370b83ac221` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/civil-days/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:0482676f4d30f2ae4126575f806f62ad409c3e9b11ae8a0bb13c89440f7b6e38` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
