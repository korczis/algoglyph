---
schema: algoglyph.i18n/v1
id: dag-path-labels
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A plan checker must know that every route to an effect passes a waiting period and a quorum, and
that none passes an outcome nobody could judge. A build system asks which of its paths to a target
cross an untrusted step; a protocol review asks how many of the ways to a state skip an
authentication. Each is a question about all the paths of a graph and about which marks they pass.
Walking the paths one by one is hopeless, since their number grows exponentially; counting them by
their labels, one vertex at a time, answers every such question with one short list per vertex.

## steps

1. Search depth-first from the source, following each vertex's edges in the order they are listed. An edge back to a vertex still on the search's path closes a cycle: name it and stop, since infinitely many paths would follow.
2. Take the vertices in the reverse of the order in which they finish: a topological order of everything the source reaches.
3. Give the source one path, the empty one, with no labels.
4. In that order, carry each vertex's list along every edge out of it: each entry's labels joined with the edge's label, its count added to the entry of the same labels at the far end.
5. Stop a count at 2^53 − 1 and say so, so that a JavaScript reader receives every number exactly.

A vertex's list is final when its turn comes, since every edge into it starts at a vertex placed earlier.

```math
c_v[S \cup \{l\}] \leftarrow c_v[S \cup \{l\}] + c_u[S]
```

Over the edge from u to v with the label l, the count c of the paths with the labels S goes to the entry
with l joined to them.

## complexity-interpretation

The search follows each edge out of a reached vertex once, so `edges_examined` equals the edges
whose start the source reaches. Each of those edges then carries one entry per union of labels
present at its tail, which `carried` counts: m when every label is 0, and at most 256 · m with
eight flags. The table of counts takes 256 numbers per reached vertex. The number of paths can
grow like 2^n, but the work does not: it never depends on how many paths there are.

## experiment

1. Run the reference graph and step through the trace: the vertices are placed first, then each edge carries its tail's list.
2. Read the list of vertex 7. Which of its paths passed flag 1 and flag 2, and how many passed flag 4?
3. Remove the edge `[2, 8, 4]` and run again: every path to 7 now passes no flag 4. Decide from the list alone whether every path to 7 passes flag 1.
4. Run the case `saturating`: 2^56 paths reach the last vertex, and the count stops at 2^53 − 1.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Start with a small graph and a pencil: list every path from the source to a vertex and write down
which flags each passed. Then show that the list at a vertex is exactly the lists of its incoming
edges' tails, each shifted by the edge's label: nothing else can arrive there, since a path to v
ends with an edge into v. That is why the order matters; a vertex can only pass on its list once
every edge into it has delivered, and a topological order is the order in which that is true. A
cycle breaks the argument, because a vertex on it would wait for itself, and indeed it has
infinitely many paths.

## accessibility

The picture names its state in text: how many steps are shown, how many vertices are placed, and
each vertex's number of paths. Every step has a caption with the vertex placed, or the edge that
carried a list and how many entries it carried, so a screen reader can follow the run step by
step. The Step slider moves with the arrow keys.

## objective.labels-of-a-path

Say what a path's labels are (the union of its edges' labels) and read, for a vertex, how many paths arrive with each union.

## objective.carry-in-order

Carry the counts along every edge in a topological order, and explain why each path is then counted exactly once.

## objective.every-path-question

Decide a question of the kind "does every path to v pass label 1?" from v's list alone, and see why a reached cycle makes the counts infinite.

## misconception.too-early

A vertex can be processed as soon as one edge reaches it; it must wait until every edge into it has carried its count, which a topological order guarantees.

## misconception.last-label

A path's labels are the labels of its last edge; they are the union over all its edges, so a flag passed once stays passed.

## misconception.parallel-edges

Two edges with the same ends are one path; each edge is its own path, and with different labels they land in different entries.

## misconception.any-cycle

A cycle anywhere makes counting impossible; only a cycle the source reaches does, and one it does not reach changes nothing.
