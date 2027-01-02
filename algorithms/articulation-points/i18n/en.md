---
schema: algoglyph.i18n/v1
id: articulation-points
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Which one router, if it fails, cuts part of the network off? Which person, if they leave, is the
last link between two teams? Such a vertex is an articulation point, or cut vertex. What is left
between them are the blocks, the parts that survive the loss of any single vertex, and knowing both
says where a second connection is worth its price.

## steps

1. Search depth first and give each vertex its entry time; its low point starts at the same number.
2. Put every edge on a second stack when it is first walked, tree edge or way back up.
3. A way back up lowers the low point to the entry time of the vertex it reaches.
4. When a vertex is finished, compare its low point with its parent's entry time. If it is not
   earlier, nothing below climbs above the parent: take the edges off the second stack down to the
   edge between them. They are one block.
5. The parent is then a cut vertex, unless it is the root. A root is one only when it has two tree
   children or more.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c \ge t_v
```

The low point l of v is the least of its own entry time t, of the entry times its ways back up reach,
and of the low points of its children c. If a child's low point is not earlier than the entry of v, the
two close a block.

## complexity-interpretation

One depth-first search finds the cut vertices and the blocks together. Every edge is examined from
both ends except the tree edges, which are not walked back, and each edge goes on the second stack
once and comes off once, so the work grows with V + E. Deleting every vertex in turn and counting
the pieces, which is how the oracle judges the answer, costs V times as much.

## experiment

1. Run the reference graph and step until the first block closes: it is the single edge 5–6.
2. Add the edge `[6, 0]`. The two triangles and the edges between them become one block, and no cut
   vertex is left there.
3. Change `start` to 3. The blocks close in another order; the cut vertices stay.
4. Make vertex 2 a leaf by removing the edges `[1, 2]` and `[2, 0]`: it separates nothing any more.
5. Run the broken variants and read which property the independent oracle names for each.

## teaching

The root is the trap. Every other vertex has something above it to be cut off from; the root has
not, so one tree child proves nothing and two prove everything. Let the class search a triangle from
each corner and then a path from its middle. A second question worth asking is why the comparison
here allows equality and the one for bridges does not: a cycle through the vertex saves the edge
above it, and it does not save the vertex.

## accessibility

The picture names its state in text: how many vertices were entered and how many cut vertices were
found; each low point stands beside its vertex. Every vertex and every edge carries its state in
words as well as in colour, and every event has a caption, so a screen reader can follow the run
step by step. The Step slider moves with the arrow keys.

## objective.low-points-decide

Find the articulation points with one depth-first search and low points, a vertex being one exactly when some child's subtree has no back edge climbing above it.

## objective.read-the-low-points

Read the low points off the DFS tree (the thick edges) and the back edges (the frontier colour) they are computed from.

## objective.count-the-blocks

Count the biconnected blocks, the pieces that stay connected when any single vertex is removed, which share at most one vertex with each other, always an articulation point.

## misconception.a-cycle-spares

Lying on a cycle does not spare a vertex; one where a cycle meets a branch or another cycle is still the only way between them, and the plate counts those apart as articulation points on a cycle.

## misconception.every-bridge-end

Every end of a bridge is a cut vertex; an end with no other edge is not, since deleting it leaves the rest in one piece.
