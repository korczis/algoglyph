---
schema: algoglyph.i18n/v1
id: n-queens
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

The eight queens puzzle is the classic first lesson in backtracking: build a solution one choice at a
time, and abandon a partial solution the moment it cannot be completed, instead of generating every
arrangement and testing it. There are 4,426,165,368 ways to put eight queens on 64 squares and 16,777,216
with one queen per row; the search below tries 15,720 squares to find all 92 solutions. The same
pattern, a depth-first walk of a tree of partial choices pruned by constraints, drives Sudoku solvers,
SAT solvers and the scheduling of exams.

## steps

1. Start in the top row with an empty board.
2. In the current row try the columns from the left; a square is free when no queen above shares its column or either of its diagonals.
3. Place a queen on the first free square and go down to the next row, which starts again from its first column.
4. When a row has no free square left, take back the queen of the row above and move it on to its next free column: a backtrack.
5. A queen placed in the last row completes a solution: count it, and keep searching until the top row has tried all its columns.

## complexity-interpretation

The bound is exponential in n: the tree of partial boards grows faster than any polynomial, and the
search visits every node of it that survives the pruning. Every entry into a row tries each of its n
columns once, so the tries are n · (1 + placements − solutions), and every entry into a row below the
first ends in exactly one backtrack, so the backtracks are placements − solutions. For eight queens
that is 2,056 placements, 15,720 tries and 1,964 backtracks; for nine, 8,393 placements and 72,378
tries for 352 solutions. Three sets of flags make each square's test constant work.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/n-queens), choose **Step** and
run the reference request below, then read the queens each row took, row by row: the busiest rows
are just past the middle, and the last row's count is the number of solutions. Then try n = 2 and 3,
which have no solution, and n = 6, which has fewer solutions than n = 5.

```json input
{"n":8}
```

## teaching

Ask learners to solve the 4 × 4 board by hand before running it, keeping a tally of the squares they
try and the queens they take back, and then compare their tallies with `tries` and `backtracks`. The
broken exercises contrast a loud and a quiet failure: forgetting a diagonal admits attacking boards and
the count, the first solution and the placements are refused, while counting every backtrack twice
leaves the solutions right, and only the identities of the search, in the package's own check and in
the independent oracle, refuse it. Say aloud what the Lean file proves: that every placement its own model lists is a
peaceful one, not that the model finds them all, and not that this Rhai computes it.

## accessibility

The picture draws one bar per row of the board, as long as the queens the search placed in that row,
the busiest row full width. Nothing is said by colour alone, as the caption under the picture gives
the row's number and how many queens it took as words and numbers. The result's `placed_by_row` holds
the same counts as data and `first` the first solution's column in each row, so a screen reader can
follow the search row by row. The Step slider moves with the arrow keys.

## objective.back-up-early

Place queens row by row and back up the moment one is attacked.

## objective.count-every-solution

Count every solution, not just the first: 92 for eight queens.

## misconception.stops-at-the-first

Backtracking stops at the first solution; this search runs to the end of the tree and counts every one, so the 8 x 8 board costs 15,720 tries whichever solution comes first.
