---
# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.
check: true
contract_digest: sha256:b1ae2f22e456255091794bfa9a6d5d1deeba06935a0aff4b22f5d8218e203486
contract_version: 1
digest: sha256:e4ddcd8202e75b139c85581866266f9a79cb8ec7e825ec0cdc5092e6d65af182
entry: bellman-ford
id: algoglyph.bellman-ford
params:
- edges
- source
- vertices
source: algorithm.rhai
summary: 'Shortest distances from one source in a directed graph whose edge weights may be negative: in rounds, relax every edge out of a reached vertex, lowering the distance at its head wherever the edge offers a shorter way, until a round changes nothing.'
title: Bellman–Ford
views:
- readouts
- table
- chart
- chart
- chart
---

# Bellman–Ford

Shortest distances from one source in a directed graph whose edge weights may be negative: in rounds, relax every edge out of a reached vertex, lowering the distance at its head wherever the edge offers a shorter way, until a round changes nothing.

After round k every vertex whose shortest path has at most k edges has its final distance, so with no negative cycle reachable V − 1 rounds always suffice and the rounds end early with one that changes nothing. A V-th round that still lowers a distance reveals a negative cycle; it is found by walking the parent edges back from the vertex that round lowered last, and `cycle` lists it in edge order. Each row of `by_round` is one round: the edges relaxed, the vertices reached for the first time, and the total decrease of the distances that were already finite. `dist` is null where the source does not reach; `parent` is the vertex each distance came from, −1 for the source and the unreached.

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[4, 5, 35], [5, 4, 35], [4, 7, 37], [5, 7, 28], … 15 items] | at most 2000 items |
| `source` | integer | 0 | 0 to 99 |
| `vertices` | integer | 8 | 1 to 100 |

## Result of the reference request

| Field | Value |
|---|---|
| `by_round` | [{"decrease":0,"reached":3,"relaxed":3,"round":1}, {"decrease":12,"reached":4,"relaxed":5,"round":2}, {"decrease":24,"reached":0,"relaxed":2,"round":3}, {"decrease":0,"reached":0,"relaxed":0,"round":4}] |
| `cycle` | [] |
| `decrease_by_round` | [0, 12, 24, 0] |
| `dist` | [0, 93, 26, 99, … 8 items] |
| `edge_checks` | 47 |
| `parent` | [-1, 5, 0, 7, … 8 items] |
| `reached` | 8 |
| `relaxations` | 10 |
| `rounds` | 4 |
| `status` | "ok" |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edge_checks`, `reached`, `relaxations`, `rounds`, `status`
- a table of `by_round` (["decrease", "reached", "relaxed", "round"])
- a chart of `decrease_by_round`
- a chart of `dist`
- a chart of `parent`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bellman-ford) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bellman-ford) |
| CLI | `echo '{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}' \| just capabilities invoke algoglyph.bellman-ford -` |
| Rhai | `bellman_ford(#{ … })` or `invoke("algoglyph.bellman-ford", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bellman-ford/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bellman-ford` of `algoglyph capabilities mcp` |
