---
schema: algoglyph.i18n/v1
id: dominator-tree
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A compiler asks which instructions run before a given one on every path through a function; a
security review asks which checks every request must pass before it reaches a file; a release
plan asks which approvals no route to an effect can skip. Each is the same question about a graph
with a starting point: which vertices does every path from the root to w pass? The dominator tree
answers it for every w at once, and the answer is short: one parent per vertex.

## steps

1. Search depth-first from the root, following each vertex's edges in the order they are listed, and number the vertices in the order they are entered.
2. From the last number down, give each vertex w its semidominator: the least number among its predecessors, or among the semidominators found on the tree path above a predecessor numbered after w.
3. Put w in the bucket of its semidominator, and link w to its parent in the forest.
4. Empty the parent's bucket: a vertex whose least semidominator on its tree path is its own semidominator gets that as its dominator; the others get the vertex on the path for now.
5. In increasing number, replace each provisional answer by the dominator of the vertex it names.

The parents found last form the dominator tree; a vertex the root does not reach has none.

```math
P = \{ v : v \to w \}, \qquad Q = \{ s_u : u > w,\ u \to^{*} v \in P \}, \qquad s_w = \min(P \cup Q)
```

Vertices stand for their numbers. P holds the predecessors v of w, and Q the semidominators of the
vertices u numbered after w that lie on the tree path to one of them. The least of all is the
semidominator s of w.

## complexity-interpretation

The search follows each edge out of a reached vertex once, so `edges_examined` equals the edges
whose start the root reaches. The forest is asked about each edge into a reached vertex once and
about each vertex once more when its bucket is emptied; path compression keeps those answers near
O(log n) each, so the run takes O(m log n). Lengauer and Tarjan's balanced version brings it to
O(m α(m, n)); this package keeps the simple one, which is faster on graphs of this size.

## experiment

1. Run the reference graph and step through the trace: the search numbers all 13 vertices, then the semidominators come from the last number down.
2. Read the idom of vertex 10: 7. Every path to 10 passes 3 and 7; find the edges that make it so.
3. Remove the edge `[0, 3]` and run again: 3 and everything only it led to are no longer reached, and their dominators become -1.
4. Run the graph of the case `semidominator-is-not-idom` and compare the `semi` and `idom` of vertex 5.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Start from the definition and a pencil: take one vertex out and ask whether the root still reaches
w. That test decides dominance, and the oracle of this package uses nothing else; it is slow, one
search per vertex, but it cannot be wrong. Then show why the depth-first search helps: every
dominator of w lies on the tree path to w, so only that path's vertices are candidates. The
semidominator is the highest point a path can climb to from outside that path, and it is a first
answer; when some vertex between it and w climbs higher still, the dominator is higher too, and the
last pass reads it there.

## accessibility

The picture names its state in text: how many steps are shown, how many vertices are numbered and
how many have their dominator, and each vertex says which of these it is. Every step has a caption
with the vertex and its number, semidominator or dominator, so a screen reader can follow the run
step by step. The Step slider moves with the arrow keys.

## objective.which-vertices

Say which vertices every path from the root to a vertex must pass, and name the last of them, its immediate dominator.

## objective.semidominators

Number the vertices by a depth-first search and find each one's semidominator, from the last number down, without trying every path.

## objective.correction

See why a semidominator is only a first answer, and how the last pass corrects it to the immediate dominator.

## misconception.dfs-parent

The immediate dominator is the parent in the depth-first search tree; it is the parent only when no other path reaches the vertex around it.

## misconception.semi-is-idom

The semidominator is the immediate dominator; it is one only when no path climbs above it on the way down, and the last pass corrects the others.

## misconception.unreached

A vertex the root does not reach is dominated by every vertex, or by the root; it has no dominator at all, since no path reaches it.

## misconception.every-path

Dominance needs every path to be tried; taking one vertex out and searching once decides it, and Lengauer and Tarjan need not even that.
