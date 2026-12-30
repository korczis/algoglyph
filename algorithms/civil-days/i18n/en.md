---
schema: algoglyph.i18n/v1
id: civil-days
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A deadline written as a date must become a number before it can be compared, added to or signed,
and a signed decision replayed on another machine must find the same day. Counting the days from
1970-01-01 year by year is slow for a distant date and easy to get wrong at a century; the
calendar repeats exactly every 400 years, so a few integer divisions find any day without a loop
and without a table of years. Grand Finale's strict UTC instants run on this conversion.

## steps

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

## complexity-interpretation

Both directions take a fixed handful of additions, multiplications and divisions, whatever the year:
no loop runs over years or months. The cost a reader can see is the number of steps in the trace,
two, one per direction. The bound on the year, a million either way, only keeps every intermediate
far inside 64 bits.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/civil-days), choose **Step**
and run the reference request below, 29 February 2000: day 11016, a Tuesday, and the way back gives
the same date. Then try 1 March 1900, the day after 28 February in a century year, and 24 November
of year -4713, day 0 of the Julian day number, before year 0.

```json input
{"year":2000,"month":2,"day":29}
```

## teaching

Ask learners why the year should start in March before any arithmetic is done: the irregular month
then comes last, and every other month starts at a fixed offset. The first broken exercise counts
the day of the March year from 1: every date lands one day late, and the independent count by years
and months names it. The second divides by 400 with truncation and breaks only dates before year 0,
which is why a negative year is worth testing. Lean proves both round trips for a model over the
integers; the script is checked by the tests against JavaScript's Date and by the oracle.

## accessibility

The trace is two rows of numbers, one per direction, each naming its pieces: the era, the year of
the era, the day of the March year and the day of the era. Nothing is said by colour alone. The plate
shows the era as 400 bars, a leap year taller than the others, and the March year as twelve bars,
with the date's year and day marked; every step also writes the same piece as a line of text under
the picture. The Step slider moves with the arrow keys.

## objective.march-year

Shift the year to start on 1 March, so that the leap day is the last day of its year and every month before it has a fixed offset.

## objective.eras

Split time into eras of 400 years, each exactly 146097 days, and work only with the year and the day inside one era.

## objective.inverse

Turn a day number back into a date with the same pieces in reverse, and see that the two directions are inverses on every valid date.

## misconception.every-fourth-year

A year divisible by 4 is a leap year; 1900 and 2100 are not, only those divisible by 400 among the centuries.

## misconception.truncation

Integer division rounds down; Rhai and C truncate toward zero, so a negative year needs its era corrected before dividing.

## misconception.year-zero

Year 0 does not exist; in the proleptic Gregorian calendar it is 1 BC, and a leap year.
