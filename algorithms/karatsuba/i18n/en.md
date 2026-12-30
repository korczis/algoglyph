---
schema: algoglyph.i18n/v1
id: karatsuba
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Multiplying two long numbers or polynomials by hand takes every pair of digits: twice the length,
four times the work. In 1960 Anatoly Karatsuba found that three half-size products are enough where
the schoolbook method takes four, which was the first proof that multiplication can grow more slowly
than the square of the length. Libraries for large integers still use it between the schoolbook
method and the Fourier methods.

## steps

1. Pad both factors with zeros to the same power of two, n = 2^k.
2. A factor of one coefficient is multiplied directly.
3. Otherwise split both in half, into `x0`, `x1` and `y0`, `y1`.
4. Recurse three times: `x0·y0`, `x1·y1` and `(x0 + x1)·(y0 + y1)`.
5. The middle term is the third product less the other two; add the three parts at offsets 0, h and 2h.
6. With decimal digits as coefficients, carry the result into the integer it spells.

The third product holds all four products of the halves, so taking away the first two leaves exactly the middle term.

```math
x = x_0 + x_1 t^h, \qquad y = y_0 + y_1 t^h
```

Each factor is a low half and a high half that stands h places further up.

```math
(x_0 + x_1)(y_0 + y_1) - x_0 y_0 - x_1 y_1 = x_0 y_1 + x_1 y_0
```

The third product less the other two is the middle term.

## complexity-interpretation

The count is exact: 3^k multiplications for 2^k coefficients, so doubling the length triples the
work where the schoolbook method quadruples it. For 32 coefficients that is 243 against 1,024. The
additions grow as well, `6s − 5` in every call on s coefficients, and for short factors they outweigh
the saving; that is why libraries switch to the schoolbook method below a threshold.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/karatsuba) and run the
reference request below, two factors of eight decimal digits. Read `steps` from the top: 1, 3, 9 and
27 calls on 8, 4, 2 and 1 coefficients. Then add a ninth digit to one factor: both are padded to 16,
and the multiplications triple at once.

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

## teaching

Let learners multiply 99 by 99 with four products first and then look for the one that can be saved.
The first broken exercise leaves the high product inside the middle term, so both the coefficients
and the integer are wrong. The second loses only the carry: the coefficients stay right, which shows
that carrying is a separate step. Lean proves the recursion for a model; the script itself is checked
by tests and by the independent convolution.

## accessibility

The trace is a table of numbers, one row per depth: how many calls, on how many coefficients, with
how many multiplications and additions. Nothing is said by colour alone. The plate plays the calls in
the order they finish and writes the coefficients of each product as numbers; its readouts give the
counts as text. The Step slider moves with the arrow keys.

## objective.three-products

Split both factors in half and find the middle coefficients from three half-size products instead of four.

## objective.read-depths

Read each row as one depth of the recursion, with three times the calls of the row above on half the size.

## objective.count

Explain why the number of multiplications is 3^k for 2^k coefficients, and that the saving is paid for with additions.

## misconception.middle-term

The middle term needs two products of its own; one product of the two sums and two subtractions give it.

## misconception.always-faster

Fewer multiplications mean less work at every size; for short factors the extra additions cost more than they save.

## misconception.carrying

The coefficients are digits, so they must carry; the product of polynomials has no carry, and carrying is a separate last step.
