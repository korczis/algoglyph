---
schema: algoglyph.i18n/v1
id: kosaraju-scc
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Pages that link to each other in a circle, modules that import one another, companies that own each other:
seen from outside, each such group is one thing. Finding the groups by asking every pair whether they reach
each other takes far too long. S. Rao Kosaraju noticed in 1978 that two ordinary searches do it, provided
one of them goes the wrong way.

## steps

1. Search depth first against the edges, starting again from the next vertex whenever the search ends. Write each vertex down when nothing is left to follow from it.
2. Read the list from its end. Take the first vertex there without a component.
3. Follow the edges the right way from it, and never enter a vertex that already has a component. Everything you reach is one component.
4. Repeat from the next vertex of the list without a component until none is left.

## complexity-interpretation

Both searches look at each edge once, so the work grows in step with the graph: twice the vertices and
edges, twice the time. Tarjan's method needs one search only, but keeps more in mind on the way.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc) and run the request
below. The ring of 0, 1 and 2 leads on to vertex 3, and still 3 is found first and alone. Add the edge
`[3,0]` and one component is left.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,0],[2,3]]}
```

## teaching

Ask where a search along the edges may start without running out of its component; the answer, in one that
no edge leaves, is what the first pass finds. The first broken exercise forgets to turn round. The second
begins at the wrong end of the list, in a component that leads on to others.

## accessibility

The trace is a table with one row per vertex and pass, and says in words which way the search went. The
components are lists of numbers, never told apart by colour alone. The plate states their number and the
largest one as text, and its menu and sliders work from the keyboard.

## objective.against-then-along

Run a DFS on the reverse graph, then one on the graph in reverse postorder, each tree of the second being a strong component.

## objective.colour-per-tree

Watch the second pass take its roots in reverse finishing order and paint each tree it grows a colour of its own, so that vertices that can reach each other share a colour.

## objective.acyclic-means-single

See every component of the layered DAG be a single vertex, since no vertex of a DAG reaches back to itself.

## misconception.one-search-is-enough

One search along the edges would be enough; from a vertex that leads out of its component it runs on into the next one and mixes the two.

## misconception.both-the-same-way

The two searches may both follow the edges; one of them has to go against, or the order of finishing says nothing about where to begin.

## misconception.second-depth-first

The second search has to be depth first as well; any search will do there, since only the set of vertices it reaches counts.
