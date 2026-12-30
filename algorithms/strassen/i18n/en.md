---
schema: algoglyph.i18n/v1
id: strassen
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Multiplying two matrices by the definition takes n³ multiplications, and for a long time nobody
expected less. In 1969 Volker Strassen showed that two 2 × 2 matrices need seven products, not eight,
and that the entries may themselves be matrices. Applied to blocks again and again this gives
n^2.807, and it opened the search for the true exponent, which is still not known.

## steps

1. Split both operands into four quadrants of half the side.
2. Form ten sums and differences of quadrants, the factors of the seven products.
3. Compute M1 to M7, each by the same method; a single entry is multiplied directly.
4. Assemble the quadrants of C from the products with eight more additions and subtractions.

The terms that do not belong in a quadrant cancel, whatever the entries are, as long as every product keeps its A factor on the left.

```math
M_3 = A_{11}(B_{12} - B_{22}), \qquad M_5 = (A_{11} + A_{12})\,B_{22}, \qquad C_{12} = M_3 + M_5 = A_{11} B_{12} + A_{12} B_{22}
```

One quadrant as an example: in the sum of the third and the fifth product the two terms with A11 and B22
cancel, and the quadrant of the definition is left.

## complexity-interpretation

The counts are exact: 7^k multiplications and 6(7^k − 4^k) additions for side 2^k. At 32 × 32 that is
16,807 multiplications against 32,768 for the triple loop, but 94,698 additions as well. Doubling
the side costs seven times the multiplications, not eight; the gain pays off only for large blocks.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/strassen) and run the
reference request below. `steps` has two rows: one call on side 2 with 18 additions, then seven
multiplications of single entries. Swap `a` and `b` and see that the matrix changes, since matrices do
not commute, while the counts stay the same.

```json input
{"a":[[1,2],[3,4]],"b":[[5,6],[7,8]]}
```

## teaching

Expand one quadrant by hand, for example C12 = M3 + M5, and let learners see the terms cancel before
they trust the rest. The first broken exercise flips one sign, and the independent row-by-column
product refuses the matrix. The second leaves the matrix right and miscounts the additions, so only
the replay of the rows notices. Lean proves the seven-product formula for blocks over every ring.

## accessibility

The trace is a table of numbers, one row per depth: how many calls, on what side, with how many
multiplications and additions. Nothing is said by colour alone. The plate computes the seven products
one per step, outlines the quadrants each one uses and names the product in text; its readouts give
the counts. The Step slider moves with the arrow keys.

## objective.seven-products

Form the seven products of quadrant sums and assemble the four quadrants of C from them.

## objective.read-depths

Read each row as one depth of the recursion, with seven times the calls of the row above on half the side.

## objective.exponent

Explain why seven products instead of eight give n^2.807 multiplications, and what the 18 extra block additions cost.

## misconception.commuting

The factors of a product may be swapped as numbers may; matrices do not commute, so every product keeps A on the left.

## misconception.always-faster

Fewer multiplications make it faster at every size; for small blocks the additions outweigh them, so practical code stops the recursion early.

## misconception.approximate

The method is approximate; over the integers it gives exactly the entries of the triple loop.
