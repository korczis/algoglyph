---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:aec99f1edf60fc43b5e8a4a7888320195d17ea226b6af75ed0656a047411830d
contract_version: 1
digest: sha256:3587a1d2f2887288366fb3ed91fb6780c0e52527a1731763f5c99d94767277ab
entry: topological-sort
id: algoglyph.topological-sort
params:
- edges
- vertices
source: algorithm.rhai
summary: 'Order the vertices of a directed acyclic graph so that every edge points forward: run a depth-first search from every vertex not yet visited and take the reverse of the order in which the vertices finish.'
title: Topological sort
views:
- readouts
- table
- chart
- chart
---

# Topological sort

Order the vertices of a directed acyclic graph so that every edge points forward: run a depth-first search from every vertex not yet visited and take the reverse of the order in which the vertices finish.

A vertex finishes only after everything it points to, and the k-th to finish takes place n − 1 − k, so the last places fill first and the root of the last search takes place 0. Each row of `events` is one vertex entered or finished, with its depth and, on finishing, its place; the searches start from the vertices in increasing order and follow each vertex's edges in the order they are listed, so every edge is examined once. An edge to a vertex still on the search's path closes a cycle: then there is no topological order, the search stops and `cycle` lists that cycle's vertices in edge order. `backward` counts the edges that point backward in the order: 0 on every acyclic graph.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[2, 3], [0, 6], [0, 1], [2, 0], … 15 items] | at most 3000 items |
| `vertices` | integer | 13 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `acyclic` | true |
| `backward` | 0 |
| `cycle` | [] |
| `edges` | 15 |
| `edges_examined` | 15 |
| `events` | [{"depth":0,"event":"enter","place":-1,"vertex":0}, {"depth":1,"event":"enter","place":-1,"vertex":6}, {"depth":2,"event":"enter","place":-1,"vertex":4}, {"depth":2,"event":"finish","place":12,"vertex":4}, … 26 items] |
| `order` | [8, 7, 2, 3, … 13 items] |
| `place` | [4, 6, 2, 3, … 13 items] |
| `searches` | 4 |
| `vertices` | 13 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `acyclic`, `backward`, `edges`, `edges_examined`, `searches`, `vertices`
- a table of `events` (["depth", "event", "place", "vertex"])
- a chart of `order`
- a chart of `place`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.topological-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/topological-sort) |
| CLI | `echo '{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}' \| just capabilities invoke algoglyph.topological-sort -` |
| Rhai | `topological_sort(#{ … })` or `invoke("algoglyph.topological-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.topological-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_topological-sort` of `algoglyph capabilities mcp` |
