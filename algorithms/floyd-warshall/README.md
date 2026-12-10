---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:b9d63bb1d1b20641c93a1e32936034ac35c280e7cee5727ba24dacefd4699ea0
contract_version: 1
digest: sha256:9d75ad270ad7dde38d30fafa402b80480107478958bc44017c6d85d5cae88527
entry: floyd-warshall
id: algoglyph.floyd-warshall
params:
- edges
- vertices
source: algorithm.rhai
summary: 'The shortest distance between every pair of vertices of a directed graph with weighted edges, negative weights allowed: enter the edges into a matrix, then in round k let every path pass through vertex k, keeping d[i][k] + d[k][j] wherever it beats d[i][j].'
title: Floyd–Warshall
views:
- readouts
- table
- grid
- chart
---

# Floyd–Warshall

The shortest distance between every pair of vertices of a directed graph with weighted edges, negative weights allowed: enter the edges into a matrix, then in round k let every path pass through vertex k, keeping d[i][k] + d[k][j] wherever it beats d[i][j].

One round enters the edges and one follows for each of the n intermediate vertices, so the rounds are n + 1. `dist[i][j]` is the distance from i to j, null where no path exists; each row of `by_round` is one round, its intermediate vertex (−1 for the round that enters the edges) and how many entries it improved. Negative weights do not break the method, only a negative cycle does: it shows as a negative entry on the diagonal, and the rounds stop at the first round that leaves one.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], … 9 items] | at most 1600 items |
| `vertices` | integer | 5 | 1 to 40 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_round` | [{"improved":9,"round":0,"via":-1}, {"improved":2,"round":1,"via":0}, {"improved":3,"round":2,"via":1}, {"improved":1,"round":3,"via":2}, {"improved":9,"round":4,"via":3}, {"improved":3,"round":5,"via":4}] |
| `dist` | [[0, 1, -3, 2, -4], [3, 0, -4, 1, -1], [7, 4, 0, 5, 3], [2, -1, -5, 0, -2], [8, 5, 1, 6, 0]] |
| `finite_pairs` | 25 |
| `improved_by_round` | [9, 2, 3, 1, 9, 3] |
| `negative_cycle` | false |
| `rounds` | 6 |
| `vertices` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `finite_pairs`, `negative_cycle`, `rounds`, `vertices`
- a table of `by_round` (["improved", "round", "via"])
- a grid of `dist`
- a chart of `improved_by_round`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-warshall) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/floyd-warshall) |
| CLI | `echo '{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}' \| just capabilities invoke algoglyph.floyd-warshall -` |
| Rhai | `floyd_warshall(#{ … })` or `invoke("algoglyph.floyd-warshall", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.floyd-warshall/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_floyd-warshall` of `algoglyph capabilities mcp` |
