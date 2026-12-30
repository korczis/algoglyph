---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bellman-ford (i18n/*.md, algorithm.rhai, contract.json), algorithms/bellman-ford/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bellman-ford
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bellman–Ford

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bellman-ford?file=algorithms%2Fbellman-ford%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Shortest distances from one source in a directed graph whose edge weights may be negative: in rounds, relax every edge out of a reached vertex, lowering the distance at its head wherever the edge offers a shorter way, until a round changes nothing.

## Motivation

A currency trader changes money along a chain of rates, a hybrid car regains charge downhill, a router
hears of distances only from its neighbours. In the first two a step can cost less than nothing, and
Dijkstra's method, which never looks back at a finished vertex, then gives wrong answers. Bellman and Ford
published the patient way in the 1950s: go over all edges again and again until nothing improves.

## How it works

After round k every vertex whose shortest path has at most k edges has its final distance, so with no negative cycle reachable V − 1 rounds always suffice and the rounds end early with one that changes nothing. A V-th round that still lowers a distance reveals a negative cycle; it is found by walking the parent edges back from the vertex that round lowered last, and `cycle` lists it in edge order. Each row of `by_round` is one round: the edges relaxed, the vertices reached for the first time, and the total decrease of the distances that were already finite. `dist` is null where the source does not reach; `parent` is the vertex each distance came from, −1 for the source and the unreached.

### Step by step

1. Give the source the distance 0 and leave the others without one.
2. Go through all edges in the given order. For each whose tail has a distance, see whether going over it reaches its head more cheaply.
3. If it does, lower the distance of the head and remember the tail as its parent.
4. When a whole round changes nothing, stop: the distances are final.
5. If round V still changes something, the source reaches a negative cycle. Walk the parents back from the last vertex changed to find it.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

The edge from u to v with the weight w lowers the distance of its head when the way over it is cheaper.

## Assumptions

- vertices is an integer from 1 to 100; edges is a list of at most 2,000 integer triples [from, to, weight] with both ends from 0 to vertices − 1 and |weight| ≤ 1,000,000; and source is one of the vertices.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[4,5,35], [5,4,35], [4,7,37], [5,7,28], … 15 items]` | at most 2000 items | directed edges [from, to, weight], \|weight\| ≤ 1,000,000 |
| `source` | integer | `0` | from 0, to 99 | the vertex the distances are measured from |
| `vertices` | integer | `8` | from 1, to 100 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `by_round` | list of records (decrease, reached, relaxed, round) |
| `cycle` | list of integers |
| `decrease_by_round` | list of integers |
| `dist` | list of integers |
| `edge_checks` | integer |
| `parent` | list of integers |
| `reached` | integer |
| `relaxations` | integer |
| `rounds` | integer |
| `status` | text |

## Complexity

**O(VE)**

Each round looks at up to E edges and there are at most V rounds, so doubling a graph makes the worst case
four times slower. The order of the edges decides how close you get: along the path all is done in one
round and a second one confirms it, against the path every round settles one more vertex.

## Learning objectives

- Relax every edge out of a reached vertex in rounds, and watch the distances fall round by round until a round changes nothing, which ends the rounds early.
- Explain why V − 1 rounds always suffice when no negative cycle is reachable, and why a V-th round that still improves a distance reveals one.
- Find the negative cycle by walking parent edges back from the vertex the last round improved.

## Common misconceptions

- Negative edge weights do not by themselves make a negative cycle; the signed input has negative edges but, by construction, no negative cycle.
- V − 1 rounds are always needed; the rounds end with the first that changes nothing, and a lucky order of the edges makes that the second.
- Adding a constant to every weight removes the negative edges safely; it charges a path once per edge, so another path can become the shortest.

## Exercises

- **lengths-without-sign** · Take the absolute value of every weight, then run it and read which properties the independent oracle names. Which way to vertex 1 is now preferred, and what does it really cost?
- **stop-too-early** · End the search with a round that changed one distance instead of none. The edges stand in the worst order here; which vertex is never reached?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bellman-ford) and run the request
below. The edges of a path stand in the worst order, so it takes four rounds. Reverse the list and two are
enough. Then add the edge `[3,1,-3]`: the ring of the vertices 1, 2 and 3 now loses 1 with every turn, and
the answer names it.

```json input
{"vertices":4,"source":0,"edges":[[2,3,1],[1,2,1],[0,1,1]]}
```

## What the independent oracle checks

- `distances-least-from-source`: a vertex has a distance exactly when the source reaches it, and without a negative cycle it is the least cost of any walk
- `negative-cycle-told-and-shown`: the status says whether the source reaches a negative cycle, and the cycle shown is one, of edges of the graph
- `parents-lead-to-the-source`: without a negative cycle the parents of every reached vertex lead back to the source, and the edges on the way add up to its distance
- `relaxation-rounds-replay`: every round relaxes the edges in the given order, and the counts, distances and parents are those the rounds leave

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that k rounds bound the cost of every walk of at most k edges, that a round which changes nothing leaves the least costs, and that no round does so while the source reaches a negative cycle, and states the distances of each reference case; nothing proves that algorithm.rhai computes this model.

## Teaching notes

Let learners be vertices that shout their best distance to their neighbours once per round; the rounds
then need no explanation. The first broken exercise treats a gain as a cost and misses the cheap detour.
The second stops one round early, which looks harmless until the edges stand in the wrong order.

## Accessibility

The trace is a table with one row per round: edges relaxed, vertices reached for the first time, and the
total decrease. A vertex out of reach has the distance null, never a colour alone. The plate states the
rounds, the reached vertices and the negative cycle as readouts in text, and its controls are sliders and
menus that work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bellman-ford) · [its plate](https://korczis.github.io/algoglyph/#/p/bellman-ford) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bellman-ford?file=algorithms%2Fbellman-ford%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}' \| just capabilities invoke algoglyph.bellman-ford -` |
| HTTP | `POST /capabilities/algoglyph.bellman-ford/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bellman-ford` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:1f00c7a972a48264b5672a056e8211bf4c4fa76e8cf9389dc57ebf25de42ff09` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bellman-ford/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5db4a8c6f70063879c47cbb492dbc4f92373d16faf95099c5a8db60f0bb8d115` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
