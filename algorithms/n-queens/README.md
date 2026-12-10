---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:3d664300ce5e7f4951c17d20bfce6788d4e147c0e5162dc80e77205b0b7bc6c8
contract_version: 1
digest: sha256:a10f4dd27faa4321410f0c1dcb340cefa4522849e67d8f5d6dd0fe5d8e11f82a
entry: n-queens
id: algoglyph.n-queens
params:
- n
source: algorithm.rhai
summary: 'Place n queens on an n × n board so that none attacks another, row by row: in each row try every column, take a square only if no queen above shares its column or either diagonal, and when a row has no free square left take back the queen above it and move it on.'
title: Eight queens by backtracking
views:
- readouts
- grid
- chart
- chart
- grid
---

# Eight queens by backtracking

Place n queens on an n × n board so that none attacks another, row by row: in each row try every column, take a square only if no queen above shares its column or either diagonal, and when a row has no free square left take back the queen above it and move it on.

The search keeps three sets of flags, the columns and the two diagonals, and does not stop at the first solution: it runs to the end of the tree and counts every one, 92 for eight queens. `tries` counts the squares tried, every column of a row once per visit to the row; `placed_on` counts how often a queen was placed on each square and `placed_by_row` how many queens each row took, which peaks in the rows just past the middle, since near the top there are few partial boards to extend and near the bottom few of them survive. A backtrack is a row left with no free square while a queen stands above it. `board` is the first solution found, 1 for a queen, and `first` its column in each row.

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
