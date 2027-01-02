---
schema: algoglyph.i18n/v1
id: gibbs-sampling
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A model with a hundred unknowns gives one large joint distribution, and what one wants to know is spread all over
it. Asking for one unknown while the others are held still is a small question with a small answer. A long row of
small answers replaces the large one.

## steps

1. Take the row the walk stands in and add up its weights.
2. Draw a column from it, each by its share of the row.
3. Take that column, add up its weights and draw a row from it in the same way.
4. Count the cell after every draw, and begin again.

```math
P(j \mid i) = \frac{w_{ij}}{\sum_k w_{ik}}
```

In the row i the column j is drawn with its share of the row: its weight w over the sum of the weights
in the row. In a column a row is drawn in the same way.

## complexity-interpretation

A draw looks once at each cell of one line. A table with a thousand rows and columns has a million cells, but a draw
needs only a thousand of them. How many draws it takes to forget the start is another matter: that depends on how
tightly the coordinates are bound.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling) and run the request below, a
table with its weight along the diagonal. The first number, 0.875, falls into the second cell of the row 4, 1, 0 and
has a share of 0.2. The next draws go on down the diagonal, one coordinate at a time. Put a 9 into the upper right
corner and see how the walk can now leap.

```json input
{"table":[[4,1,0],[1,2,2],[0,1,5]],"row":0,"col":0,"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

## teaching

Lay a table of sweets on the floor and let a pupil stand on a cell. By a slip of paper they move along the row, then
along the column. The class keeps a tally. Then empty all cells but the two in opposite corners and ask why the
pupil no longer gets away.

## accessibility

The IDE shows the trace as a table, one row per draw with whose turn it was, the cell and its share, and `visits` as
a table of numbers, so nothing depends on colour. The Step slider moves through the draws with the arrow keys.

## objective.one-coordinate

Draw one coordinate from a line of the table while the other is held still.

## objective.table-stays

Explain why a draw of this kind leaves the table as it is when the walkers are spread by weight.

## objective.slow-by-the-bond

Say from the bond between two values how slowly the walk moves.

## misconception.never-refused

No draw is refused, but that does not make the draws independent; a strong bond makes each much like the last.

## misconception.sum-of-all

The sum of the whole table is not needed, only that of the line in hand.

## misconception.every-table

Not every table can be walked; a cell to which no chain of shared rows and columns leads is never reached.
