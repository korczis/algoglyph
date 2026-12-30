---
schema: algoglyph.i18n/v1
id: horner-evaluation
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A polynomial is evaluated wherever a curve is drawn, a function is approximated or a number is read
from its digits. Written out, `a₀ + a₁·x + … + aₙ·xⁿ` invites computing each power anew, which costs
n(n + 1)/2 multiplications. Taking x out of the brackets again and again leaves one multiplication
and one addition per coefficient. Reading the decimal number 4096 digit by digit, `((4·10 + 0)·10 +
9)·10 + 6`, is the same rule at x = 10.

## steps

1. Start with the leading coefficient: `b = aₙ`.
2. For k from n − 1 down to 0, multiply by x and add the next coefficient: `b = b·x + aₖ`.
3. After the constant term, `b` is p(x).
4. Repeat for every point. The package also evaluates each point with carried powers and with powers from scratch, to compare the counts.

After the step for aₖ the value holds every coefficient from aₖ up, so nothing is left over when k reaches 0.

```math
b_n = a_n, \qquad b_k = b_{k+1}\,x + a_k
```

The value starts as the leading coefficient; each step multiplies it by x and adds the next coefficient
a.

```math
b_k = a_k + a_{k+1} x + \ldots + a_n x^{n-k}
```

This is what the value holds after the step for the coefficient k; at k = 0 it is p(x).

## complexity-interpretation

The count is exact, not a bound: a polynomial of degree n costs n multiplications and n additions at
every point, whatever the coefficients. At degree 16 that is 16 multiplications, against 31 when the
powers are carried along and 136 when each is computed from scratch. The number of points multiplies
all three alike.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/horner-evaluation) and run
the reference request below: x³ − 6x² + 11x − 6 is zero at 1, 2 and 3. Read a row of `nested` from
left to right as the values of the nesting. Then add a coefficient and watch Horner's count rise by
one while the from-scratch count rises by the new degree.

```json input
{"coefficients":[-6,11,-6,1],"points":[0,1,2,3,4]}
```

## teaching

Have learners expand the brackets by hand for degree 3 before showing the loop, and ask where the
powers of x went. The first broken exercise adds before it multiplies: some values stay right by
chance (at x = 0 only zero comes out), so a single test point would miss it. The second leaves every
value right and reports a wrong count, which shows why a result is judged field by field. Integers
keep the arithmetic exact here; in floating point the methods round differently.

## accessibility

The result is a table of numbers: one row per point with the nested values from the leading
coefficient to p(x). Nothing is said by colour alone. The plate draws the curve and, beside it, the
nested values of the current point as numbers; its readouts give the multiplications and additions
as text. The Step slider moves with the arrow keys.

## objective.nesting

Nest a polynomial from its leading coefficient, so that one multiplication and one addition absorb each remaining coefficient.

## objective.partial-values

Read a row b_n … b_0 as the partial values of that nesting, the last of them p(x).

## objective.compare-counts

Compare n multiplications with 2n − 1 when the powers are carried along and n(n + 1)/2 when each power is computed anew.

## misconception.powers-first

The powers of x must be known before the terms can be added; the nesting never forms a power of x on its own.

## misconception.different-result

Fewer multiplications mean a different result; over the integers all three methods give the same number.

## misconception.reading-order

The coefficients are read from the constant term up; the loop starts at the leading one and ends at the constant.
