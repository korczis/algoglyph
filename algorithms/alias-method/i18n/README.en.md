---
# Derived by `node scripts/i18n.mjs --write` from algorithms/alias-method (i18n/*.md, algorithm.rhai, contract.json), algorithms/alias-method/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: alias-method
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Alias method

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/alias-method?file=algorithms%2Falias-method%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A loaded die of any number of sides thrown in one step, by a table of columns that hold a pair of entries each.

## Motivation

A word drawn by how often it occurs, a web page by its rank, a grain by its size: programs choose from
uneven chances all the time, and often from the same ones. The time to prepare is then worth nothing beside
the time of a single choice.

## How it works

Every weight is scaled so that they average to 1. An entry below 1 is poor, the others are rich. While there is a poor one, it gets a column to itself: it fills the part it has, and a rich entry fills the rest and has that much less, by which it may become poor. In the end every column is full and holds at most a pair of entries: its own, up to `keep`, and the `alias` above it. To draw, one number from 0 to 1 picks a column by its whole part, once multiplied by the count of columns, and by what is left it decides between the two. `steps` holds the columns in the order they were filled, and `drawn` an entry for each of `uniforms`.

### Step by step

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

## Assumptions

- weights holds 1 to 1024 numbers from 0 to 1e9 and not all of them are 0.
- uniforms holds at most 4096 numbers from 0 to just under 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `uniforms` | list of numbers | `[0.05, 0.2, 0.3, 0.55, 0.7, 0.95]` | at most 4096 items | one number from 0 to just under 1 for each draw, at most 4096 |
| `weights` | list of numbers | `[1, 2, 3, 4]` | at most 1024 items | the weight of every entry, 1 to 1024 numbers from 0 to 1e9, not all 0; they need not add up to 1 |

## Output

| Field | Type |
|---|---|
| `alias` | list of integers |
| `drawn` | list of integers |
| `keep` | list of numbers |
| `steps` | list of records (alias, column, keep, left) |

## Complexity

**O(n) to build the table for n entries, O(1) for every draw**

Every round of the construction finishes one column, so it ends after as many rounds as there are entries.
A draw does not depend on their number at all: one product, one look, one comparison.

## Learning objectives

- Explain why a column never needs more than a pair of entries.
- Build the table for a few weights by hand.
- Say when a table is worth its building, and when a search along the sums is.

## Common misconceptions

- The table is not an approximation; but for rounding every entry has exactly its share.
- The table is not unique; another order of pairing gives other columns and the same shares.
- One number is enough for a draw; its whole part picks the column and the rest decides within it.

## Exercises

- **debt-forgotten** · Let the rich entry pay nothing for the column it tops up, run it and read which property the independent oracle names. The rich entry is then drawn too often.
- **check-lies** · Turn the comparison of a draw round, and rewrite check() to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/alias-method) and run the request
below, a table for the weights 1, 2, 3 and 4. The first column filled is that of entry 1, which keeps 0.8 of
it; the rest is entry 3, counted from 0. The number 0.2 falls into the first column, at 0.8 of its height,
beyond the 0.4 its own entry keeps, and draws entry 3.

```json input
{"weights":[1,2,3,4],"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95]}
```

## What the independent oracle checks

- `shares-of-the-weights`: the table draws every entry from as much of the line as its weight is of all weights
- `every-column-once`: the steps fill every column once, as the table has it, and the entry that pays is not overdrawn
- `draws-by-the-table`: every draw is the entry its number falls on

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over fractions that fills the columns from two stacks and draws as the script does, for any weights from 0 on that are not all 0: that a round of the loop makes no weight and loses none, that the loop never gets stuck and ends within as many rounds as there are entries, that the finished table has exactly one column for every entry, each with a part of its own from 0 to 1 and an entry of the list on top, and gives every entry exactly its scaled weight; that a number from 0 to 1 falls in one column and gives its own entry on the first part of it and the other on the rest; that the lengths that give an entry add up to its share of the weights, so that an entry without weight is never drawn; and that in every reference case each entry has exactly its share of the table. The tables of the cases were written apart and may pair the entries in another way. Nothing proves anything about rounding, that the numbers given are even and independent, or that the Rhai script computes this model.

## Teaching notes

Give each group strips of paper as long as the weights and columns of one length. Let them cut the strips so
that every column is full and has at most two pieces. They find the method themselves, and see that there
is more than one table.

## Accessibility

The IDE shows the trace as a table, one row per column with its own share, its alias and what the alias has
left, and the picture numbers the parts, so nothing depends on colour. The Step slider moves through the
columns with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95],"weights":[1,2,3,4]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.alias-method) · [its plate](https://korczis.github.io/algoglyph/#/p/alias-method) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/alias-method?file=algorithms%2Falias-method%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95],"weights":[1,2,3,4]}' \| just capabilities invoke algoglyph.alias-method -` |
| HTTP | `POST /capabilities/algoglyph.alias-method/invoke` (`just capabilities http`) |
| MCP | `algoglyph_alias-method` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e693edead9d83aad68b59dd47eab43204dc568c5f78a0881240e2b69d4bb3b07` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/alias-method/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:45d1de88116b316439e3f73430a2ba23c80317f52425b3e7bea6c27e421c6a72` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
