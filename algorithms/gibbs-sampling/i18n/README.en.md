---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gibbs-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/gibbs-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gibbs-sampling
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Gibbs sampling

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling?file=algorithms%2Fgibbs-sampling%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Draw one coordinate at a time from what the others leave open, and the walk visits the whole table by weight.

## Motivation

A model with a hundred unknowns gives one large joint distribution, and what one wants to know is spread all over
it. Asking for one unknown while the others are held still is a small question with a small answer. A long row of
small answers replaces the large one.

## How it works

`table` holds a weight for every row and column; the weights need not add up to 1. The walk begins on the cell in `row` and `col`. The first of `uniforms` draws the column anew: only the row it stands in is looked at, and a cell of it is taken with its share of that row. The second draws the row anew from the column, the third the column again, and so on in turn. No draw is ever refused and the sum of the table is never needed. `steps` holds, for every draw, whose turn it was, the cell it led to and the `share` that cell had of its line; `visits` counts for every cell how often a draw ended there.

### Step by step

1. Take the row the walk stands in and add up its weights.
2. Draw a column from it, each by its share of the row.
3. Take that column, add up its weights and draw a row from it in the same way.
4. Count the cell after every draw, and begin again.

```math
P(j \mid i) = \frac{w_{ij}}{\sum_k w_{ik}}
```

In the row i the column j is drawn with its share of the row: its weight w over the sum of the weights
in the row. In a column a row is drawn in the same way.

## Assumptions

- table holds 1 to 64 rows of the same 1 to 64 columns, every weight 0 or from 1e-6 to 1e6.
- row and col name a cell of the table whose weight is above 0.
- uniforms holds at most 1024 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `col` | integer | `0` | from 0, to 63 | the column it begins in, counted from 0; the cell has a weight above 0 |
| `row` | integer | `0` | from 0, to 63 | the row the walk begins in, counted from 0 |
| `table` | [array] | `[[4, 1, 0], [1, 2, 2], [0, 1, 5]]` | at most 64 items | rows of weights, 1 to 64 rows of 1 to 64 numbers each, every one 0 or from 1e-6 to 1e6 |
| `uniforms` | list of numbers | `[0.875, 0.5, 0.75, 0.625, 0.25, 0.125]` | at most 1024 items | one number from 0 to just under 1 for each draw, the first for a column; at most 1024 |

## Output

| Field | Type |
|---|---|
| `steps` | list of records (col, row, share, turn) |
| `visits` | [array] |

## Complexity

**O(k) for a draw from a line of k cells; how many draws are enough depends on the table and is not known beforehand**

A draw looks once at each cell of one line. A table with a thousand rows and columns has a million cells, but a draw
needs only a thousand of them. How many draws it takes to forget the start is another matter: that depends on how
tightly the coordinates are bound.

## Learning objectives

- Draw one coordinate from a line of the table while the other is held still.
- Explain why a draw of this kind leaves the table as it is when the walkers are spread by weight.
- Say from the bond between two values how slowly the walk moves.

## Common misconceptions

- No draw is refused, but that does not make the draws independent; a strong bond makes each much like the last.
- The sum of the whole table is not needed, only that of the line in hand.
- Not every table can be walked; a cell to which no chain of shared rows and columns leads is never reached.

## Exercises

- **always-a-column** · Draw only columns, run it and read which property the independent oracle names. The walk then never leaves its row.
- **check-lies** · Draw all cells of a line alike, whatever they weigh, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling) and run the request below, a
table with its weight along the diagonal. The first number, 0.875, falls into the second cell of the row 4, 1, 0 and
has a share of 0.2. The next draws go on down the diagonal, one coordinate at a time. Put a 9 into the upper right
corner and see how the walk can now leap.

```json input
{"table":[[4,1,0],[1,2,2],[0,1,5]],"row":0,"col":0,"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

## What the independent oracle checks

- `coordinates-in-turn`: the draws change the column and the row in turn, and each leaves the other as it was
- `drawn-from-its-line`: each number falls on the cell drawn, and share is what the cell has of its line
- `visits-count-the-draws`: visits counts for every cell the draws that ended there

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions that picks, turns and walks as the script does, for any table without weights below zero: that a draw picks a cell for exactly the numbers of one span, as long as the cell's share of its line; that a turn for the columns, a turn for the rows, and any number of them in alternation leave the weights of the whole table as they are, lines without weight included; that from a cell with a weight the walk makes one step for every number and stands only on cells of the table with a weight; that the visits count the steps; and that every reference case goes through the cells stated with the shares stated. Nothing proves that a walk from one fixed start comes to the table or how long it takes, that the numbers are even and independent, anything about rounding, or that the Rhai script computes this model.

## Teaching notes

Lay a table of sweets on the floor and let a pupil stand on a cell. By a slip of paper they move along the row, then
along the column. The class keeps a tally. Then empty all cells but the two in opposite corners and ask why the
pupil no longer gets away.

## Accessibility

The IDE shows the trace as a table, one row per draw with whose turn it was, the cell and its share, and `visits` as
a table of numbers, so nothing depends on colour. The Step slider moves through the draws with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"col":0,"row":0,"table":[[4,1,0],[1,2,2],[0,1,5]],"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gibbs-sampling) · [its plate](https://korczis.github.io/algoglyph/#/p/gibbs-sampling) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling?file=algorithms%2Fgibbs-sampling%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"col":0,"row":0,"table":[[4,1,0],[1,2,2],[0,1,5]],"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}' \| just capabilities invoke algoglyph.gibbs-sampling -` |
| HTTP | `POST /capabilities/algoglyph.gibbs-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gibbs-sampling` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:ced1c0648f315f73e5b9de4e429987f34fd3c2349756e46852f882ec9376d3d3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/gibbs-sampling/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:3549b4f6254990d145b74eaa544b3f63a2d99a6a2ef0515552221b5024b59728` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
