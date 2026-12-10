---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:f51492c104c2231d7ca3f37f497a61d76fc5a174dca499a72382882928650830
contract_version: 1
digest: sha256:7a9e6501423868fe8944229497932658dfb7745acc195cb512bf2debbf0759f7
entry: breadth-first-search
id: algoglyph.breadth-first-search
params:
- goal
- grid.height
- grid.walls
- grid.width
- start
source: algorithm.rhai
summary: 'The fewest moves from start to goal on a 4-connected grid of open cells and walls: visit the cells in rings of equal distance, from a first-in first-out queue, and remember where each cell was first reached from.'
title: Breadth-first search on a grid
views:
- readouts
- grid
- points
---

# Breadth-first search on a grid

The fewest moves from start to goal on a 4-connected grid of open cells and walls: visit the cells in rings of equal distance, from a first-in first-out queue, and remember where each cell was first reached from.

With every move costing one, the first time the goal leaves the queue its distance is the cheapest cost, the same number Dijkstra and A* report on the same grid. `distances` holds every cell's distance from the start, -1 where it was never reached; `processed` counts the cells taken from the queue. The request has the shape `algoglyph.pathfinding.compare` reads, so one grid feeds both.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `goal` | point | [18, 6] | at most 65536 items |
| `grid.height` | integer | 13 | 1 to 64 |
| `grid.walls` | json | [[10, 0], [10, 1], [10, 3], [10, 4], … 12 items] | at most 4096 items |
| `grid.width` | integer | 21 | 1 to 64 |
| `start` | point | [2, 6] | at most 65536 items |

## Result of the reference request

| Field | Value |
|---|---|
| `cost` | 24 |
| `distances` | [[8, 7, 6, 7, … 21 items], [7, 6, 5, 6, … 21 items], [6, 5, 4, 5, … 21 items], [5, 4, 3, 4, … 21 items], … 13 items] |
| `path` | [[2, 6], [3, 6], [4, 6], [5, 6], … 25 items] |
| `processed` | 219 |
| `status` | "found" |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cost`, `processed`, `status`
- a grid of `distances`
- a points of `path`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.breadth-first-search) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/breadth-first-search) |
| CLI | `echo '{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}' \| just capabilities invoke algoglyph.breadth-first-search -` |
| Rhai | `breadth_first_search(#{ … })` or `invoke("algoglyph.breadth-first-search", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.breadth-first-search/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_breadth-first-search` of `algoglyph capabilities mcp` |
