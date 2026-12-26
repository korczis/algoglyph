---
schema: algoglyph.i18n/v1
id: hamilton-path
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A drill visits every hole of a circuit board, a reader every room of a museum, and neither wants to pass
the same place twice. Whether such a tour exists is easy to check once somebody shows it and hard to
find out: no method is known that avoids trying, in the worst case, a number of ways that explodes with
the size of the graph.

## steps

1. Start a path at one vertex.
2. Extend it to a neighbour that is not on it yet, first to the one with the fewest free neighbours.
3. If every vertex is on the path, it is found.
4. If the end has no free neighbour left, retreat: take the last vertex off and try the next choice.
5. When a start is exhausted, begin at the next one. When all are, there is no path.

With the pruning on, a path is also given up when its end no longer reaches all the vertices still
missing, and a vertex with a single edge, which can only be an end, is the only kind of start tried.

## complexity-interpretation

Each vertex added can multiply the number of paths to try, so twenty vertices may be instant and forty
hopeless. The pruning cuts whole branches and changes nothing about the answer, but no pruning is known
that helps on every graph. That is why the search has a budget and may answer `stopped`.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/hamilton-path) and run the request
below: a star of three tips has no path and the pruned search says so with 0 steps. Set `prune` to false
and count the `steps` it takes to be equally sure. Then add the edge `[1,2]` and a path appears.

```json input
{"vertices":4,"prune":true,"max_steps":100,"edges":[[0,1],[0,2],[0,3]]}
```

## teaching

Draw a small map and let learners look for the tour with a pencil and an eraser: the eraser is the
retreat. Ask how they know there is none, which is where trying everything begins. The second broken
exercise forgets the eraser and denies a path that exists. The oracle counts paths without building one,
by adding and subtracting walks.

## accessibility

The trace is a table with one row per move: start, extend or retreat, the vertex and the length of the
path. Nothing is said by colour alone. The plate names the ends of a path found in text. The number of
vertices and the steps are sliders that move with the arrow keys, and the pruning is a switch.

## objective.search-exhaustively

Search exhaustively with backtracking, extending the path by a neighbour not on it and clearing the last vertex at every retreat, from each start in turn.

## objective.order-and-abandon

Try the neighbours with the fewest free neighbours first, and abandon a path as soon as its end can no longer reach every remaining vertex.

## objective.use-the-structure

Use the structure of the input, a rectangular grid always having a path (row by row, like a snake) and three vertices of degree one ruling a path out at once.

## objective.compare-with-plain

Switch the pruning off and watch the plain search try every start and every branch instead.

## misconception.pruning-is-inexact

Pruning does not make the search inexact; both prunings cut only branches that cannot succeed, so with them on or off the search finds a path exactly when one exists.

## misconception.connected-is-enough

A graph where every vertex has an edge has such a path; a star of three rays has none, since each ray's tip would have to be an end.

## misconception.stopped-means-none

Stopped means none; it means the steps ran out, and a longer search could still find a path.
