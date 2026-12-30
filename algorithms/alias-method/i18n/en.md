---
schema: algoglyph.i18n/v1
id: alias-method
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A word drawn by how often it occurs, a web page by its rank, a grain by its size: programs choose from
uneven chances all the time, and often from the same ones. The time to prepare is then worth nothing beside
the time of a single choice.

## steps

1. Scale the weights so that they average to 1, and part the entries into poor, below 1, and rich.
2. Take a poor one. Its column holds what it has, and a rich one fills the column up and pays for it.
3. If the rich one now has less than 1, count it among the poor. Go on until no poor entry is left.
4. Give what remains, 1 each, a column of its own.
5. For a draw let one number choose a column, and its remainder between the pair of entries there.

```math
s_i = \frac{n\,w_i}{\sum_j w_j}
```

Scaled, an entry has its weight w times the number of entries n over the sum of all weights, so the mean
is 1.

## complexity-interpretation

Every round of the construction finishes one column, so it ends after as many rounds as there are entries.
A draw does not depend on their number at all: one product, one look, one comparison.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/alias-method) and run the request
below, a table for the weights 1, 2, 3 and 4. The first column filled is that of entry 1, which keeps 0.8 of
it; the rest is entry 3, counted from 0. The number 0.2 falls into the first column, at 0.8 of its height,
beyond the 0.4 its own entry keeps, and draws entry 3.

```json input
{"weights":[1,2,3,4],"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95]}
```

## teaching

Give each group strips of paper as long as the weights and columns of one length. Let them cut the strips so
that every column is full and has at most two pieces. They find the method themselves, and see that there
is more than one table.

## accessibility

The IDE shows the trace as a table, one row per column with its own share, its alias and what the alias has
left, and the picture numbers the parts, so nothing depends on colour. The Step slider moves through the
columns with the arrow keys.

## objective.two-are-enough

Explain why a column never needs more than a pair of entries.

## objective.table-by-hand

Build the table for a few weights by hand.

## objective.when-it-pays

Say when a table is worth its building, and when a search along the sums is.

## misconception.approximation

The table is not an approximation; but for rounding every entry has exactly its share.

## misconception.one-table

The table is not unique; another order of pairing gives other columns and the same shares.

## misconception.two-numbers-needed

One number is enough for a draw; its whole part picks the column and the rest decides within it.
