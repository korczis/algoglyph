---
# Derived by `node scripts/i18n.mjs --write` from algorithms/n-queens (i18n/*.md, algorithm.rhai, contract.json), algorithms/n-queens/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: n-queens
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Eight queens by backtracking

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/n-queens?file=algorithms%2Fn-queens%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Place n queens on an n × n board so that none attacks another, row by row: in each row try every column, take a square only if no queen above shares its column or either diagonal, and when a row has no free square left take back the queen above it and move it on.

## Motivation

The eight queens puzzle is the classic first lesson in backtracking: build a solution one choice at a
time, and abandon a partial solution the moment it cannot be completed, instead of generating every
arrangement and testing it. There are 4,426,165,368 ways to put eight queens on 64 squares and 16,777,216
with one queen per row; the search below tries 15,720 squares to find all 92 solutions. The same
pattern, a depth-first walk of a tree of partial choices pruned by constraints, drives Sudoku solvers,
SAT solvers and the scheduling of exams.

## How it works

The search keeps three sets of flags, the columns and the two diagonals, and does not stop at the first solution: it runs to the end of the tree and counts every one, 92 for eight queens. `tries` counts the squares tried, every column of a row once per visit to the row; `placed_on` counts how often a queen was placed on each square and `placed_by_row` how many queens each row took, which peaks in the rows just past the middle, since near the top there are few partial boards to extend and near the bottom few of them survive. A backtrack is a row left with no free square while a queen stands above it. `board` is the first solution found, 1 for a queen, and `first` its column in each row.

### Step by step

1. Start in the top row with an empty board.
2. In the current row try the columns from the left; a square is free when no queen above shares its column or either of its diagonals.
3. Place a queen on the first free square and go down to the next row, which starts again from its first column.
4. When a row has no free square left, take back the queen of the row above and move it on to its next free column: a backtrack.
5. A queen placed in the last row completes a solution: count it, and keep searching until the top row has tried all its columns.

## Assumptions

- n is an integer from 1 to 9, the package's declared board sizes.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `n` | integer | `8` | from 1, to 9 |  |

## Output

| Field | Type |
|---|---|
| `backtracks` | integer |
| `board` | [array] |
| `first` | list of integers |
| `n` | integer |
| `placed_by_row` | list of integers |
| `placed_on` | [array] |
| `placements` | integer |
| `solutions` | integer |
| `tries` | integer |

## Complexity

**exponential in n; the 8 x 8 board has 92 solutions**

The bound is exponential in n: the tree of partial boards grows faster than any polynomial, and the
search visits every node of it that survives the pruning. Every entry into a row tries each of its n
columns once, so the tries are n · (1 + placements − solutions), and every entry into a row below the
first ends in exactly one backtrack, so the backtracks are placements − solutions. For eight queens
that is 2,056 placements, 15,720 tries and 1,964 backtracks; for nine, 8,393 placements and 72,378
tries for 352 solutions. Three sets of flags make each square's test constant work.

## Learning objectives

- Place queens row by row and back up the moment one is attacked.
- Count every solution, not just the first: 92 for eight queens.

## Common misconceptions

- Backtracking stops at the first solution; this search runs to the end of the tree and counts every one, so the 8 x 8 board costs 15,720 tries whichever solution comes first.

## Exercises

- **predict-the-four-board** · Before you run it, find the solutions of the 4 x 4 board by hand, the first one a row-by-row, left-to-right search meets, and how many queens the last row takes; then run it and read the counts.
- **forget-a-diagonal** · Break the safety test so it forgets one of the two diagonals, then run it on eight queens and read which properties the independent oracle names.
- **double-the-backtracks** · Count every backtrack twice. The solutions and the first board are still right, and only the count of the search is wrong; run it and read which identity the oracle refuses.
- **check-lies** · The same forgotten diagonal with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/n-queens), choose **Step** and
run the reference request below, then read the queens each row took, row by row: the busiest rows
are just past the middle, and the last row's count is the number of solutions. Then try n = 2 and 3,
which have no solution, and n = 6, which has fewer solutions than n = 5.

```json input
{"n":8}
```

## What the independent oracle checks

- `queens-count-matches-known`: the number of solutions is the published one (OEIS A000170) and the one a reference backtracking counts
- `queens-first-is-first-solution`: the first solution places n queens no two of which attack each other, and it is the first one a row-by-row, left-to-right search meets (none when there is none)
- `queens-board-shows-first`: the board is n rows of n squares, 1 exactly where the first solution puts a queen and 0 elsewhere
- `queens-placements-replay`: the queens placed on every square and in every row equal the reference search, the rows sum to the placements, and the last row took exactly one queen per solution
- `queens-tries-and-backtracks`: tries = n · (1 + placements − solutions) and backtracks = placements − solutions: each entry into a row tries its n columns once, and each entry below the first ends in one backtrack

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that every placement its own model of the search lists has n queens on the board with no two attacking, and states each reference case's count and first solution to Lean; nothing proves that algorithm.rhai computes that model, that the model lists every solution in general, or the search's other counts.

## Teaching notes

Ask learners to solve the 4 × 4 board by hand before running it, keeping a tally of the squares they
try and the queens they take back, and then compare their tallies with `tries` and `backtracks`. The
broken exercises contrast a loud and a quiet failure: forgetting a diagonal admits attacking boards and
the count, the first solution and the placements are refused, while counting every backtrack twice
leaves the solutions right, and only the identities of the search, in the package's own check and in
the independent oracle, refuse it. Say aloud what the Lean file proves: that every placement its own model lists is a
peaceful one, not that the model finds them all, and not that this Rhai computes it.

## Accessibility

The picture draws one bar per row of the board, as long as the queens the search placed in that row,
the busiest row full width. Nothing is said by colour alone, as the caption under the picture gives
the row's number and how many queens it took as words and numbers. The result's `placed_by_row` holds
the same counts as data and `first` the first solution's column in each row, so a screen reader can
follow the search row by row. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"n":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.n-queens) · [its plate](https://korczis.github.io/algoglyph/#/p/n-queens) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/n-queens?file=algorithms%2Fn-queens%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"n":8}' \| just capabilities invoke algoglyph.n-queens -` |
| HTTP | `POST /capabilities/algoglyph.n-queens/invoke` (`just capabilities http`) |
| MCP | `algoglyph_n-queens` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:cf42242f74bcb85e421e3b40ef0e1c7a8345ade9c40023a9ead725c6ec4f562a` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/n-queens/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:d8d052630c2c522c372551eac683c9c80026c63c461a269502a88076ff265432` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
