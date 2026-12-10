---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:bc66196e01b08d4570e019fe40af5c221a898905f3a8b2d8ea99ec98c6d3fbf4
contract_version: 1
digest: sha256:836d34fc4a59a4e3e356c325b1119725ea8c9a0bd4dab8cfe2a7f8e7224f83e5
entry: dijkstra
id: algoglyph.dijkstra
params:
- edges
- start
- target
source: algorithm.rhai
summary: 'The cheapest path from a start vertex to a target in a directed graph whose edge costs are never negative: take the cheapest vertex off a priority queue, settle it, and relax every edge out of it, lowering the tentative cost at the edge''s head wherever the edge offers a cheaper way.'
title: Dijkstra's algorithm
views:
- readouts
- table
- list
- table
---

# Dijkstra's algorithm

The cheapest path from a start vertex to a target in a directed graph whose edge costs are never negative: take the cheapest vertex off a priority queue, settle it, and relax every edge out of it, lowering the tentative cost at the edge's head wherever the edge offers a cheaper way.

The strategy is the one `algoglyph.graph.dijkstra` documents, so the counters are exact: a binary heap of `[cost, sequence, vertex]` ordered by cost and then by insertion (ties settle in the order they were pushed), adjacency in input order, a push only on a strict improvement, lazy deletion (a popped entry for a vertex already settled, or dearer than its cost now, is stale and skipped), and a stop as soon as the target is settled. `expansions` counts the vertices settled, `pushed` the pushes (the start's included) and `stale_skipped` the stale pops. `settled` lists every settled vertex with its final cost, in settlement order.

The run refuses what the method cannot answer: an empty graph, a negative or non-finite cost, and a start or target that is not a vertex. Each row of `events` is one operation the run performed, in a typed envelope `{ step, kind, payload }`: `frontier` (a push onto the queue, or a stale entry dropped from it), `visit` (a vertex settled at its final cost) and `relaxation` (an edge out of the settled vertex examined, and whether it improved its head). `size` is the number of entries left on the queue after the operation. No path is `status: "no_path"` with `cost: ()` and an empty `path`, never a cost of 0. A cost is any number (the reference request writes its first cost as `13.0`, so the inferred request schema takes fractions); an integer cost reaches the script as a fraction, which sums exactly, and every cost the run reports is a fraction, the start's 0.0 included.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [{"cost":13.0,"from":"A","to":"B"}, {"cost":2,"from":"A","to":"C"}, {"cost":8,"from":"A","to":"D"}, {"cost":3,"from":"C","to":"D"}, … 13 items] | at most 2000 items |
| `start` | string | "A" |  |
| `target` | string | "B" |  |

## Result of the reference request

| Field | Value |
|---|---|
| `cost` | 10.0 |
| `events` | [{"kind":"frontier","payload":{"cost":0.0,"op":"push","size":1,"vertex":"A"},"step":1}, {"kind":"visit","payload":{"cost":0.0,"size":0,"vertex":"A"},"step":2}, {"kind":"relaxation","payload":{"before":null,"cost":13.0,"from":"A","improved":true,"to":"B","via":13.0},"step":3}, {"kind":"frontier","payload":{"cost":13.0,"op":"push","size":1,"vertex":"B"},"step":4}, … 26 items] |
| `expansions` | 5 |
| `path` | ["A", "C", "D", "E", "B"] |
| `pushed` | 10 |
| `settled` | [{"cost":0.0,"vertex":"A"}, {"cost":2.0,"vertex":"C"}, {"cost":5.0,"vertex":"D"}, {"cost":6.0,"vertex":"E"}, {"cost":10.0,"vertex":"B"}] |
| `stale_skipped` | 1 |
| `start` | "A" |
| `status` | "found" |
| `target` | "B" |
| `vertices` | 7 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `cost`, `expansions`, `pushed`, `stale_skipped`, `start`, `status`, `target`, `vertices`
- a table of `events` (["kind", "step"])
- a list of `path`
- a table of `settled` (["cost", "vertex"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dijkstra) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dijkstra) |
| CLI | `echo '{"edges":[{"cost":13.0,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}' \| just capabilities invoke algoglyph.dijkstra -` |
| Rhai | `dijkstra(#{ … })` or `invoke("algoglyph.dijkstra", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dijkstra/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dijkstra` of `algoglyph capabilities mcp` |
