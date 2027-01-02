---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dag-shortest-paths (i18n/*.md, algorithm.rhai, contract.json), algorithms/dag-shortest-paths/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dag-shortest-paths
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Shortest paths in a DAG

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?file=algorithms%2Fdag-shortest-paths%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Shortest distances from one source in a directed graph without cycles, whose edge weights may be negative: put the vertices in a topological order, then relax the edges out of each reached vertex once, in that order.

## Motivation

Steps of a recipe, courses of a degree, cells of a spreadsheet: whatever has a before and an after makes a
graph without cycles. The cheapest way through it can then be found in one sweep, even when some steps pay
instead of cost. Aligning two strings and cutting a line of text into words are the same task in disguise.

## How it works

Every edge points forward in the order, so when a vertex's turn comes nothing can lower its distance any more, and one pass is enough. The order is Kahn's: the vertices no edge enters in increasing order, then each vertex once its last predecessor has been taken. A graph with a directed cycle has no such order and is refused. `dist` is null where the source does not reach; `parent` is the vertex each distance came from, −1 for the source and the unreached. Each row of `steps` is one reached vertex in its turn: its final distance, the edges out of it, and how many of them offered a shorter way.

### Step by step

1. Count the edges that enter each vertex and write down the vertices that none enters.
2. Take the written vertices one after another. Cross out the edges that leave the vertex; when the last edge into another vertex is crossed out, write that one at the end of the row.
3. Give the source the distance 0 and leave the others without one.
4. Go through the row from left to right. If the vertex has a distance, see for each edge out of it whether going over it reaches its head more cheaply, and lower the distance there.
5. At the end of the row all distances are final.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

The edge from u to v with the weight w lowers the distance of its head when the way over it is cheaper.

## Assumptions

- vertices is an integer from 1 to 300; edges is a list of at most 3,000 integer triples [from, to, weight] with both ends from 0 to vertices − 1, |weight| ≤ 1,000,000 and no directed cycle; and source is one of the vertices.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[1,4,5], [1,2,3], [2,4,-4], [2,6,7], … 9 items]` | at most 3000 items | directed edges [from, to, weight], \|weight\| ≤ 1,000,000, without a cycle |
| `source` | integer | `1` | from 0, to 299 | the vertex the distances are measured from |
| `vertices` | integer | `7` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `dist` | list of integers |
| `edge_checks` | integer |
| `order` | list of integers |
| `parent` | list of integers |
| `reached` | integer |
| `relaxations` | integer |
| `steps` | list of records (distance, edges, shorter, vertex) |

## Complexity

**O(V + E)**

Every vertex and every edge is handled once to find the order and at most once more to relax, so doubling
the graph doubles the work. Dijkstra's method needs a priority queue on top of that and Bellman–Ford a
round for every vertex in the worst case; the missing cycles are what pays for the saving.

## Learning objectives

- Build a topological order first, then relax each reached vertex's out-edges exactly once, in that order.
- Explain why one pass suffices, every predecessor being final before a vertex is reached, so that negative weights do no harm.
- Compare its relaxations with Bellman–Ford's rounds on the layered DAG of the shortest-paths lab.

## Common misconceptions

- Negative weights do not force a slower algorithm on a DAG; where Dijkstra's greedy settling could go wrong, the topological order still gives the distances Bellman–Ford does in a single pass.
- One pass works because the edges are sorted by weight; the weights play no part in the order, only the directions of the edges do.
- The source has to come first in the order; vertices before it cannot be reached from it, and the pass skips them.

## Exercises

- **lengths-without-sign** · Take the absolute value of every weight, then run it and read which properties the independent oracle names. Which way to vertex 1 is now preferred, and what does it really cost?
- **take-them-by-number** · Relax the vertices by their numbers instead of in topological order. Which vertex is looked at too early here, and which one is therefore never reached?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths) and run the
request below. Vertex 3 is offered 9 first and 1 later, over the edge that pays. Then change the source to
2: the vertices before it stay without a distance. Add the edge `[3,0,1]` and the request is refused.

```json input
{"vertices":4,"source":0,"edges":[[0,1,2],[1,3,7],[1,2,6],[2,3,-7]]}
```

## What the independent oracle checks

- `dag-order-points-every-edge-forward`: the order holds every vertex once, and every edge leads from an earlier vertex to a later one
- `dag-distances-least-of-all-paths`: a vertex has a distance exactly when the source reaches it, and it is the least cost of any path
- `dag-parents-carry-the-distances`: the distance of every reached vertex is that of its parent and an edge between them; the source and the unreached have no parent
- `one-pass-replays`: the reached vertices relax their edges once, in the documented order, and the counts and parents are those the pass leaves

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that one pass over edges in a topological order of their tails leaves the least cost of any walk from the source, whatever the signs of the weights, and states the order and the distances of each reference case; nothing proves that every graph without a cycle has such an order, or that algorithm.rhai computes this model.

## Teaching notes

Lay the vertices out in a row and let learners check that no arrow points left; then ask what could still
lower a distance when its turn comes. The first broken exercise treats a gain as a cost. The second keeps
the arithmetic right and spoils only the order, and a whole part of the graph disappears.

## Accessibility

The trace is a table with one row per reached vertex: its final distance, the edges out of it, and how many
of them offered a shorter way. A vertex out of reach has the distance null, never a colour alone. The plate
states the reached vertices and the farthest distance as text; a slider sets the size and works from the
keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[1,4,5],[1,2,3],[2,4,-4],[2,6,7],[4,3,2],[6,3,-6],[3,5,1],[4,5,9],[0,2,1]],"source":1,"vertices":7}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-shortest-paths) · [its plate](https://korczis.github.io/algoglyph/#/p/dag-shortest-paths) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?file=algorithms%2Fdag-shortest-paths%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[1,4,5],[1,2,3],[2,4,-4],[2,6,7],[4,3,2],[6,3,-6],[3,5,1],[4,5,9],[0,2,1]],"source":1,"vertices":7}' \| just capabilities invoke algoglyph.dag-shortest-paths -` |
| HTTP | `POST /capabilities/algoglyph.dag-shortest-paths/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dag-shortest-paths` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:46c9b81107692a9695059cf59558d1fe548180571cb1d83c2838a283e4845a52` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dag-shortest-paths/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:04ecc1c3febf4efb0a359ac300455c2d8739b400679e554cce8364035dd25b11` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
