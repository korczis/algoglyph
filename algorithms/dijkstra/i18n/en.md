---
schema: algoglyph.i18n/v1
id: dijkstra
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Route planners, network routing protocols and game path-finding all ask the same question: the
cheapest way from one place to another when every step has a cost. Trying every path is hopeless,
since their number grows exponentially with the size of the graph. Dijkstra's algorithm answers in
O(E log V) time by never reconsidering a vertex once it is settled, and that greedy choice is
correct exactly because no cost is negative. The same idea, with an estimate added to the cost,
is A*.

## steps

1. Give the start the cost 0 and push it onto a priority queue ordered by cost (ties in push order).
2. Pop the cheapest entry. If its vertex is already settled, or the entry is dearer than the vertex's cost now, it is stale: drop it and pop again.
3. Otherwise settle the vertex: its cost is final. If it is the target, stop.
4. Relax every edge out of it, in input order: if the cost through it is strictly lower than the head's cost so far, lower that cost, remember the edge as the head's parent and push the head.
5. When the queue is empty and the target was never settled, there is no path.

The path is read back from the target along the parents.

```math
d(s) = 0, \qquad d(v) = \min_{(u,v) \in E} \bigl( d(u) + c(u,v) \bigr)
```

The start costs nothing. Every other vertex costs the least, over the edges that lead into it, of the
cost of the edge's tail plus the cost of the edge.

## complexity-interpretation

The bound counts heap operations, not seconds. Every improving relaxation pushes once, so the
queue holds at most E entries and each push or pop costs O(log E) = O(log V) comparisons. The run
reports exactly how many vertices it settled (`expansions`), how many entries it pushed (`pushed`)
and how many stale entries it dropped (`stale_skipped`); lazy deletion trades those stale pops for
a heap that never needs a decrease-key operation. Stopping at the target often settles only part
of the graph.

```math
\log E \le \log V^2 = 2 \log V
```

A graph without parallel edges has at most V² edges, so the logarithm of the number of edges is at most
twice the logarithm of the number of vertices.

## experiment

1. Run the reference graph and step through the trace: the direct edge A → B costs 13, but the run settles B at 10 through C, D and E.
2. Find the stale pop of D at 8: D was first pushed at 8, then improved to 5 through C.
3. Make a cost negative: the precondition refuses the request before the script runs, because a settled vertex would no longer be final.
4. Ask for a target that no edge reaches: the answer is `no_path` with a null cost, never 0.
5. Try the broken variants and read which property the independent oracle names for each.

## teaching

Start from breadth-first search: with every cost equal to 1 it settles vertices layer by layer,
which is Dijkstra's algorithm with a plain queue. Then let the costs differ and ask why the cheapest
frontier vertex can be settled at once: any other path to it leaves the settled region through a
frontier vertex that costs at least as much, and the remaining edges cannot make it cheaper. The
argument breaks with one negative edge, which is the natural bridge to Bellman–Ford. The certificate
the oracle checks (potentials that no edge can lower) is the same argument written as inequalities.

## accessibility

The graph view names every vertex, its state (settled, on the frontier or unreached) and its cost
so far in text, and the edge being relaxed carries its cost and whether it improved. The trace is
a list of operations with a caption for each, so a screen reader can follow the run step by step.
The Step slider moves with the arrow keys.

## objective.settle-order

Settle vertices in order of distance from a binary heap, relaxing the edges of each one settled.

## objective.tree-repointed

Watch the shortest-path tree re-pointed whenever a relaxation improves a distance, and count the improving relaxations.

## objective.compare-regions

Compare the ragged settled region on the grid's random digit weights with the clean diamond of breadth-first search, and the rough disc on the geometric input.

## misconception.negative-weights

Dijkstra's algorithm does not handle negative weights; a settled vertex is final only because no edge is negative, which is why the signed inputs are offered to Bellman–Ford and not here.
