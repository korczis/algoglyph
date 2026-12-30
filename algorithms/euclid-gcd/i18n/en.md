---
schema: algoglyph.i18n/v1
id: euclid-gcd
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

The greatest common divisor reduces fractions, finds the period of two repeating events and sits
inside modular inverses, so every number system that divides needs it. Listing the divisors of two
twelve-digit numbers is hopeless; Euclid's remainder step finds the answer in at most sixty
divisions. It is also the oldest algorithm still in everyday use, and its running time is the
first place the Fibonacci numbers appear as a worst case.

## steps

1. Start with the pair `(a, b)`. If `a < b` the first division has quotient 0 and only swaps them.
2. While `b` is not zero, divide `a` by it, with the quotient `q` and the remainder `r`.
3. Replace the pair by `(b, r)`: a common divisor of `a` and `b` divides `r`, so the pair has the same divisors.
4. When the remainder is zero, the last divisor `a` is the greatest common divisor.

Each division makes the second number strictly smaller, so the loop ends.

```math
a = q\,b + r, \quad 0 \le r < b, \qquad \gcd(a, b) = \gcd(b, r)
```

A division splits a into q whole b and a remainder r smaller than b. The pair b and r has the same
greatest common divisor as a and b.

## complexity-interpretation

The bound counts divisions, not seconds. The remainder at least halves every two steps, so the
count grows with the number of digits, never with the size of the numbers: at most five divisions
per decimal digit of the smaller input (Lamé). Consecutive Fibonacci numbers are the slowest pair,
because every quotient is 1: F59 and F58, twelve digits, take 57 divisions.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/euclid-gcd), choose **Step**
and run the reference request below: three divisions. Then swap the two numbers and see the first
row swap them back (quotient 0). Finally try the Fibonacci pair 956722026041 and 591286729879 and
count 57 rows.

```json input
{"a":1071,"b":462}
```

## teaching

Ask learners to predict the number of divisions before each run, and why swapping the operands costs
exactly one more. The first broken exercise changes the quotient so a row no longer satisfies
a = q·b + r while the answer stays right: the independent oracle names the row property, which shows
that a correct answer does not prove a correct trace. Lean proves a model of the algorithm and states
the eight reference cases; the script itself is checked by the tests and the oracle, and that
difference is worth saying aloud.

## accessibility

The picture lists one row per division as text, a = q × b + r, with a bar for the remainder against
the divisor, green when it is zero. Nothing is said by colour alone: each row is a line of numbers and
a caption under the picture names the division the slider is at. The result's `steps` hold the same
rows as data, so a screen reader can follow the algorithm division by division. The Step slider moves
with the arrow keys.

## objective.replace-pair

Replace (a, b) by (b, a mod b) until the remainder is zero, and read the last divisor as the gcd.

## objective.row-identity

See each row as a = q*b + r with 0 <= r < b, and why a common divisor of a and b divides r.

## objective.lame

Know that the number of divisions grows with the digits, not the size (Lame), slowest on Fibonacci pairs.

## misconception.larger-first

The larger number must come first; if a < b the first division has q = 0 and only swaps them.

## misconception.quotients-matter

The quotients matter to the answer; only the remainders do, the quotients are the continued fraction.

## misconception.fewer-digits

Fewer digits always means fewer divisions; consecutive Fibonacci numbers are the worst case for their size.
