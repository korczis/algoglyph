---
schema: algoglyph.i18n/v1
id: dag-shortest-paths
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Steps of a recipe, courses of a degree, cells of a spreadsheet: whatever has a before and an after makes a
graph without cycles. The cheapest way through it can then be found in one sweep, even when some steps pay
instead of cost. Aligning two strings and cutting a line of text into words are the same task in disguise.

## steps

1. Count the edges that enter each vertex and write down the vertices that none enters.
2. Take the written vertices one after another. Cross out the edges that leave the vertex; when the last edge into another vertex is crossed out, write that one at the end of the row.
3. Give the source the distance 0 and leave the others without one.
4. Go through the row from left to right. If the vertex has a distance, see for each edge out of it whether going over it reaches its head more cheaply, and lower the distance there.
5. At the end of the row all distances are final.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

The edge from u to v with the weight w lowers the distance of its head when the way over it is cheaper.

## complexity-interpretation

Every vertex and every edge is handled once to find the order and at most once more to relax, so doubling
the graph doubles the work. Dijkstra's method needs a priority queue on top of that and Bellman–Ford a
round for every vertex in the worst case; the missing cycles are what pays for the saving.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths) and run the
request below. Vertex 3 is offered 9 first and 1 later, over the edge that pays. Then change the source to
2: the vertices before it stay without a distance. Add the edge `[3,0,1]` and the request is refused.

```json input
{"vertices":4,"source":0,"edges":[[0,1,2],[1,3,7],[1,2,6],[2,3,-7]]}
```

## teaching

Lay the vertices out in a row and let learners check that no arrow points left; then ask what could still
lower a distance when its turn comes. The first broken exercise treats a gain as a cost. The second keeps
the arithmetic right and spoils only the order, and a whole part of the graph disappears.

## accessibility

The trace is a table with one row per reached vertex: its final distance, the edges out of it, and how many
of them offered a shorter way. A vertex out of reach has the distance null, never a colour alone. The plate
states the reached vertices and the farthest distance as text; a slider sets the size and works from the
keyboard.

## objective.order-then-relax-once

Build a topological order first, then relax each reached vertex's out-edges exactly once, in that order.

## objective.why-one-pass

Explain why one pass suffices, every predecessor being final before a vertex is reached, so that negative weights do no harm.

## objective.compare-with-bellman-ford

Compare its relaxations with Bellman–Ford's rounds on the layered DAG of the shortest-paths lab.

## misconception.negative-needs-slower

Negative weights do not force a slower algorithm on a DAG; where Dijkstra's greedy settling could go wrong, the topological order still gives the distances Bellman–Ford does in a single pass.

## misconception.sorted-by-weight

One pass works because the edges are sorted by weight; the weights play no part in the order, only the directions of the edges do.

## misconception.source-comes-first

The source has to come first in the order; vertices before it cannot be reached from it, and the pass skips them.
