---
id: n-queens
title: Eight queens by backtracking
taxonomy: foundations/exhaustive
status: live
engine: grid
sources:
  - id: sedgewick-aic-1990
    ref: Advanced Topics
tags:
  - backtracking
  - constraint search
complexity: "exponential in n; the 8 x 8 board has 92 solutions"
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - Place queens row by row and back up the moment one is attacked.
  - 'Count every solution, not just the first: 92 for eight queens.'
  misconceptions:
  - 'Backtracking stops at the first solution; this search runs to the end of the tree and counts every one, so the 8 x 8 board costs 15,720 tries whichever solution comes first.'
  exercises:
  - id: predict-the-four-board
    prompt: Before you run it, find the solutions of the 4 x 4 board by hand, the first one a row-by-row, left-to-right search meets, and how many queens the last row takes; then run it and read the counts.
    input: { n: 4 }
  - id: forget-a-diagonal
    prompt: Break the safety test so it forgets one of the two diagonals, then run it on eight queens and read which properties the independent oracle names.
    input: { n: 8 }
    mutations:
    - { find: 'if !used[c] && !down[row + c] && !up[row - c + n - 1] {', replace: 'if !used[c] && !down[row + c] {' }
    violates: [queens-count-matches-known, queens-first-is-first-solution, queens-placements-replay]
  - id: double-the-backtracks
    prompt: Count every backtrack twice. The solutions and the first board are still right, and only the count of the search is wrong; run it and read which identity the oracle refuses.
    input: { n: 6 }
    mutations:
    - { find: 'backtracks += 1;', replace: 'backtracks += 2;' }
    violates: [queens-tries-and-backtracks]
  - id: check-lies
    prompt: The same forgotten diagonal with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { n: 8 }
    mutations:
    - { find: 'if !used[c] && !down[row + c] && !up[row - c + n - 1] {', replace: 'if !used[c] && !down[row + c] {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [queens-count-matches-known, queens-first-is-first-solution, queens-placements-replay]
interaction: Choose the board size; the search places a queen row by row in the first free column, shades the squares it attacks and backs up when a row has no free square left, counting every solution to the end of the tree.
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: queens-n-from-1-to-9, statement: 'n is an integer from 1 to 9, the package''s declared board sizes.' }
  oracle: queens-reference
  properties:
  - queens-count-matches-known
  - queens-first-is-first-solution
  - queens-board-shows-first
  - queens-placements-replay
  - queens-tries-and-backtracks
  trace:
    path: placed_by_row
    adapter: queens-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that every placement its own model of the search lists has n queens on the board with no two attacking, and states each reference case's count and first solution to Lean; nothing proves that algorithm.rhai computes that model, that the model lists every solution in general, or the search's other counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.NQueens
      title: n queens, the reference cases stated to Lean
      statement: solutions {n} = {solutions} ∧ firstSolution {n} = {first}
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if !used[c] && !down[row + c] && !up[row - c + n - 1] {', replace: 'if !used[c] && !down[row + c] {' }
    editViolates: queens-count-matches-known
    editLabel: the number of solutions
    stepWord: Row
    lieViolates: [queens-count-matches-known, queens-first-is-first-solution]
algorithm:
  paradigm: backtracking
---

Place queens row by row, back up the moment one is attacked, and count the dead ends.

Queens go down one row at a time. In each row every column is tried; a square is taken only if no queen above it shares its column or either diagonal, which the search keeps as three sets of flags. When a row has no free square left, the queen above it is taken back and moved on: a backtrack.

The search does not stop at the first solution. It runs to the end of the tree and frames the board at each complete placement, so the readout reaches the problem's known solution count: 92 for eight queens.

The bar under each square counts how often it was tried. The chart breaks the effort down by row: most queens are placed and taken back in the rows just past the middle, because near the top there are few partial boards to extend and near the bottom few of them survive.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `n` | integer | 8 | 1 to 9 |

## Result of the reference request

| Field | Value |
|---|---|
| `backtracks` | 1964 |
| `board` | [[1, 0, 0, 0, … 8 items], [0, 0, 0, 0, … 8 items], [0, 0, 0, 0, … 8 items], [0, 0, 0, 0, … 8 items], … 8 items] |
| `first` | [0, 4, 7, 5, … 8 items] |
| `n` | 8 |
| `placed_by_row` | [8, 42, 140, 344, … 8 items] |
| `placed_on` | [[1, 1, 1, 1, … 8 items], [6, 5, 5, 5, … 8 items], [21, 18, 15, 16, … 8 items], [46, 48, 42, 36, … 8 items], … 8 items] |
| `placements` | 2056 |
| `solutions` | 92 |
| `tries` | 15720 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `backtracks`, `n`, `placements`, `solutions`, `tries`
- a grid of `board`
- a chart of `first`
- a chart of `placed_by_row`
- a grid of `placed_on`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.n-queens) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/n-queens) |
| CLI | `echo '{"n":8}' \| just capabilities invoke algoglyph.n-queens -` |
| Rhai | `n_queens(#{ … })` or `invoke("algoglyph.n-queens", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.n-queens/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_n-queens` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
