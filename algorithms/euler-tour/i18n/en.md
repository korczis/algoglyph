---
schema: algoglyph.i18n/v1
id: euler-tour
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Can every bridge of Königsberg be crossed once in a single walk? Leonhard Euler answered in 1736 by
counting: a walk that passes through a place uses two of its bridges, so at most two places may have
an odd number. Carl Hierholzer later showed how to find the walk when one exists. The same question
is asked today of street sweepers, plotters and the pieces of a genome.

## steps

1. Put the start on a stack.
2. Look at the vertex on top. If it has an unused edge, walk it, mark it used and put the vertex at its other end on the stack.
3. If it has none, take it off the stack and emit it with the edge that led to it.
4. Repeat until the stack is empty, then read what was emitted from its end.

Backing up is what joins the cycles: a vertex with edges left starts a new cycle, which is emitted before the walk that led to that vertex.

## complexity-interpretation

Each vertex reads its list of edges once, from a pointer that never moves back, and an edge stands in
the lists of both its ends. So an edge is examined twice, a loop once, and the work grows with the
number of edges, not with the number of possible tours. The stack holds at most one vertex more than
there are edges.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/euler-tour) and run the request
below, two triangles that share vertex 2. In `steps`, find the first `emit` and see that the walk is
back at the start with edges left over; the second triangle is walked only after that. Then remove
the last edge: two degrees become odd, neither at the start, and `trail` turns false.

```json input
{"vertices":5,"start":0,"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2]]}
```

## teaching

Begin with the count of odd vertices, before any algorithm: learners can decide by hand whether a
drawing can be traced without lifting the pen. The first broken exercise walks edges twice, the
second emits every edge once but in the wrong order, so only the joints of the tour give it away. A
graph has many right tours, so the oracle compares none of them; it checks what each must satisfy.

## accessibility

The trace is a table with one row per step: the word `walk` or `emit`, the vertex, the edge and the
number of vertices on the stack. Nothing is said by colour alone. The plate gives the tour, the odd
vertices and the edges examined as text, and a vertex can be chosen as the start. The Step slider
moves with the arrow keys.

## objective.splice-cycles

Build a walk that uses every edge exactly once by splicing cycles, with a stack of the vertices walked.

## objective.even-degrees

Check the input's condition, a connected graph whose degrees are all even, which is exactly when a closed Euler tour exists. The midpoints are why the Graph readout can show more vertices than the control asks for.

## objective.stuck-at-the-start

Watch the walk get stuck only where its current cycle began, back up emitting vertices, and walk and splice in a new cycle wherever a vertex still has unused edges.

## misconception.stuck-is-failure

A walk that gets stuck has not failed; with every degree even it can only get stuck where its current cycle began, and the edges it has not used are spliced in as further cycles as it backs up.
