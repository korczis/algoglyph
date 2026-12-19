---
schema: algoglyph.i18n/v1
id: topological-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Build systems, package managers, spreadsheets and workflow engines share one question: given which
things depend on which, in what order can they be done? A topological order answers it: every
dependency stands before what needs it. When the dependencies go round in a circle there is no such
order, and the useful answer is the circle itself, because that is what a person has to break.

## steps

1. Go through the vertices from 0 up and start a depth-first search at each one not yet entered.
2. On entering a vertex, put it on the search path and follow its edges in the order they are listed.
3. An edge to a vertex not yet entered: enter it. An edge to a finished vertex: go on.
4. An edge to a vertex still on the path closes a cycle: stop and report the path from that vertex on.
5. When a vertex has no edge left, it is finished: give it the last place still free and take it off the path.

If no cycle was found, reading the places from 0 up gives the order.

## complexity-interpretation

On an acyclic graph each vertex is entered and finished once and each listed edge is examined once,
so the work grows with V + E and not with the number of possible orders. `edges_examined` reports
the count: it equals the number of edges when there is no cycle, and can be smaller when a cycle
stops the search early. The run also counts its searches: one for each vertex that no earlier
search had entered.

## experiment

1. Run the reference graph and step through the trace: vertex 4 finishes first and takes place 12, the last one.
2. Add the edge `[4, 0]`. The run stops with a cycle; follow its vertices and find each edge in the list.
3. Add a self-loop such as `[5, 5]`: a cycle may be a single vertex.
4. Reorder the edges of the reference graph. The order may change, and every edge still points forward.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Ask first how to check an answer, before how to find one. An order is checked by looking at each
edge once, a cycle by following it round, and neither check needs to know how the answer was found.
Then compare two methods. Depth-first search fills the order from the end: a vertex is placed when
everything after it is placed. Kahn's algorithm fills it from the start: take a vertex with no
remaining incoming edge. When Kahn's algorithm gets stuck, every vertex left has a predecessor that
is left too; walking backward among finitely many vertices must repeat one, and that is a cycle.

## accessibility

The picture names its state in text: how many events are shown, how many vertices are placed and
how many are on the search path, and each vertex says whether it is placed, on the path or not
entered. Every event has a caption with the vertex, its depth and its place, so a screen reader can
follow the run step by step. The Step slider moves with the arrow keys.

## objective.reverse-postorder

Put every edge pointing forward by taking the reverse postorder of a DFS.

## objective.last-places-first

Watch the vertices take their place in the final order as they finish, the last places filling first, since a vertex finishes only after everything it points to.

## objective.root-in-place-0

Find the root of the last search in place 0, with every edge running from an earlier place to a later one.

## misconception.one-order

A graph has one topological order; most acyclic graphs have many, and which one comes out depends on the order of the searches and of the edges.

## misconception.compares-keys

A topological sort compares keys like any other sort; it only reads which vertices are joined, so two vertices with no path between them may stand in either order.

## misconception.order-of-entry

Taking the vertices as the search enters them is enough; a vertex must wait until everything it points to has finished.

## misconception.best-order-on-a-cycle

On a graph with a cycle the algorithm still returns the best order it can; no order exists then, and the cycle itself is the answer.
