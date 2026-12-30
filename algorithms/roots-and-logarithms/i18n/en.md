---
schema: algoglyph.i18n/v1
id: roots-and-logarithms
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A square root and a logarithm can be computed with nothing but arithmetic, and how fast the digits come
is the whole story. Before pocket calculators, tables of logarithms were made this way, by people adding
and dividing for years. In his lectures Richard Feynman rebuilds such a table from ten square roots of 10,
taken one from another.

## steps

1. To find √a, guess 1. If the guess is too low, a divided by it is too high, so take the middle of the two and repeat: that is Newton's way.
2. The secant method draws a line through the last two guesses and goes where it meets zero.
3. Bisection keeps a bracket around the root and halves it, throwing away the wrong half.
4. For log₁₀ a, take the square root of 10, then the root of that, and so on: these are 10 to the powers ½, ¼, ⅛…
5. Divide a by each of them that still fits. Every one that does adds its power to the logarithm.
6. What is left is close to 1, and its logarithm is close to the remainder divided by ln 10: add that too.

```math
x \leftarrow \frac{1}{2} \left( x + \frac{a}{x} \right)
```

Newton's step is the middle of the guess x and of a divided by it.

```math
\log_{10} a \approx \sum_k 2^{-k} + \frac{q - 1}{\ln 10}
```

The logarithm of a adds up the powers of the roots that fitted, and the little by which the last
quotient q is above 1, over the natural logarithm of 10.

## complexity-interpretation

Newton doubles the correct digits with each step, so twice the precision costs one step more. The secant
method multiplies them by about 1.6. Bisection and the ladder gain one bit a step, about three steps for
every decimal digit, whatever the number.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms) and run the
request below. Newton's iterates go 1.5, 1.416666, 1.414215 and 1.414213, while bisection is still at
1.375 after four halvings. Then set `a` to 4: the root is a whole number, and Newton lands on it exactly.

```json input
{"a":2,"digits":6,"iterations":8,"steps":30,"rungs":12}
```

## teaching

Let the class find √2 on paper with fractions: 3/2, 17/12, 577/408. Three divisions give five correct
decimals, which surprises everybody. The first broken exercise changes one weight in the mean; the method
still settles, but on the wrong number. The second subtracts where a logarithm asks for a division.

## accessibility

The trace is a table with one row per iteration: both iterates and their correct digits as numbers. The
plate gives the digit ratios, the rates and the references as readouts in text beside the curves. The
experiment and the number are chosen in menus that work from the keyboard.

## objective.digits-double

Run Newton's iteration x ← (x + a/x)/2 and watch the correct digits of √a double each step once they pass a few.

## objective.measure-the-order

Measure the order of convergence as the ratio of correct digits from one iterate to the next, and compare Newton's 2, the secant method's 1.618 and bisection's single bit.

## objective.build-a-logarithm

Build log₁₀ a from successive square roots of 10, one bit a rung, and see the correction δ/ln 10 double the digits gained a rung.

## objective.ln10-appears

See ln 10 itself appear as 2ᵏ(10^(1/2ᵏ) − 1).

## misconception.fixed-gain-per-step

Newton's method does not gain a fixed number of digits a step; it doubles the number it has, so the first steps from a poor start gain almost nothing.

## misconception.secant-is-slow-newton

The secant method is not a slower Newton by a constant; its order is the golden ratio, so its digits multiply by 1.618 a step.

## misconception.logarithm-needs-a-series

A logarithm does not need a series to begin; square roots and division alone give it, one bit at a time.
