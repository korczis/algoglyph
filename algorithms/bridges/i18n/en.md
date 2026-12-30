---
schema: algoglyph.i18n/v1
id: bridges
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Which single cable, if cut, splits the network in two? Which road leaves a village unreachable when
it is closed? Such an edge is a bridge. Trying every edge in turn answers the question and costs a
whole search for each; Tarjan showed in 1974 that one depth-first search finds them all.

## steps

1. Search depth first and give each vertex its entry time; its low point starts at the same number.
2. When an edge climbs back to a vertex entered earlier, lower the low point to that vertex's entry
   time.
3. When a vertex is finished, pass its low point up to its parent if it is lower.
4. Then compare: if the low point of the finished vertex is later than its parent's entry time,
   nothing below reaches the parent or above, and the edge between them is a bridge.
5. Skip only the edge a vertex was entered by, not its parent: a second edge to the parent is a way
   round.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c > t_v
```

The low point l of v is the least of its own entry time t, of the entry times its edges back up reach,
and of the low points of its children c. If a child's low point is later than the entry of v, the edge
to it is a bridge.

## complexity-interpretation

One search does all the work, so the cost is that of a depth-first search: each edge is examined
from both ends, except the tree edges, which are not walked back. `scans` is therefore 2E − V + the
number of pieces when there are no loops, whatever the graph looks like. Deleting each edge and
searching again, which is how the oracle judges the answer, costs E times as much.

## experiment

1. Run the reference graph and step to the first bridge: read the low point of the vertex below it.
2. Add the edge `[6, 0]`. The bridges 2–3 and 5–6 now lie on a cycle and are bridges no more.
3. List the edge `[7, 8]` twice: neither copy is a bridge.
4. Change `start`. The low points change, the bridges do not.
5. Run the broken variants and read which property the independent oracle names for each.

## teaching

Start from the definition and let the class delete edges by hand. Somebody soon notices that an edge
on a cycle never matters; that remark is the theorem, and Lean proves it in this package. The low
point is then only a cheap way to ask whether an edge lies on a cycle: it says how high the subtree
below the edge can climb without using it. The usual mistake is to skip the parent vertex instead of
the parent edge; let the class find the graph where that goes wrong.

## accessibility

The picture names its state in text: how many vertices were entered and how many bridges were found;
each low point stands beside its vertex. Every vertex and every edge carries its state in words as
well as in colour, and every event has a caption, so a screen reader can follow the run step by
step. The Step slider moves with the arrow keys.

## objective.low-points-decide

Find the bridges with a depth-first search and low points, a tree edge being one exactly when nothing below it has a back edge reaching its upper end or above.

## objective.cycles-save-edges

See that any edge on a cycle survives, so a bridge is the only link between the two sides it joins.

## objective.compare-the-inputs

Compare the inputs, the random sparse one with many vertices hanging by one edge and the small-world ring with usually no bridge at all, every edge lying on some cycle around the ring.

## misconception.high-degree-saves

An edge between two vertices of high degree cannot be a bridge; only a cycle through the edge saves it, whatever the degrees.

## misconception.both-of-two-parallel

Two edges between the same two vertices are both bridges; each is a way round the other, so neither is.
