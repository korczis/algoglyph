---
schema: algoglyph.i18n/v1
id: additive-congruential
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A multiplication was once expensive, and a generator that only adds was worth having. Keeping the
last 55 numbers and adding two of them gives a sequence whose period is far beyond any use, at the
cost of one addition a number. The price is a memory of 55 words, and rules that short tests do not
see.

## steps

1. Fill a table with 55 words drawn from the seed and make the first one odd.
2. Add the word at the head, which is the oldest, to the word 31 places further on, which is 24 numbers old.
3. Take 2^30 off if the sum reached it; that is the next number.
4. Write it over the oldest word and move the head one place on, back to the start after 55.

Nothing is shifted: only the head moves, so the table always holds the last 55 numbers.

```math
x_n = (x_{n-24} + x_{n-55}) \bmod 2^{30}
```

Each number is the sum of the numbers 24 and 55 places back, less 2 to the 30th if it reaches it.

## complexity-interpretation

Each number costs one addition, one remainder and one write, whatever came before. The memory is 55
words and never grows. Drawing 4,096 numbers therefore takes 4,096 such steps, after 55 draws of the
small generator that fills the table.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/additive-congruential) and run
the request below. In `steps`, add `back_55` and `back_24` by hand: where the outcome is `wraps`, the
sum passed 2^30 and that much was taken off. Then check that `bit_relation_held` is 64, one for every
number, and change the seed: the count does not move.

```json input
{"seed":7,"count":64}
```

## teaching

Start with a table of five words on the board and two lags, and let learners overwrite the oldest.
The first broken exercise reads one place too near: χ² and the correlation still look good, so only
the recurrence and the lowest bit give it away. That is the lesson of the plate: a statistical test
can refuse a generator, but it cannot confirm one.

## accessibility

The trace is a table with one row per number: the two words, the outcome as the word `fits` or
`wraps`, and the number. Nothing is said by colour alone. The plate outlines the two words in use and
gives χ², the correlation and the count of the bit relation as text. The Step slider moves with the
arrow keys.

## objective.lagged-sum

Find each number as the sum of the words 24 and 55 places back, and say when 2^30 is taken off.

## objective.circular-table

Explain why a circular table of 55 words is enough, and why the oldest word is the one to overwrite.

## objective.lowest-bits

Say why the lowest bits form a sequence of their own that no carry ever reaches.

## misconception.seed-is-first

The seed is the first number; it only fills the table, and the first number is the sum of two of its words.

## misconception.tests-prove-random

Passing χ² and the correlation test makes the numbers random; the next one follows from the last 55, and nothing secret may come from them.

## misconception.equal-bits

Every bit is as good as the others; the lowest one obeys an exact rule that uses two earlier bits only.
