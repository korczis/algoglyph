---
schema: algoglyph.i18n/v1
id: direction-optimizing-bfs
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

How many clicks is a page from the home page? How many introductions away is a stranger? How far
does a change spread through the packages that depend on it? Each counts links on a graph where a
few steps reach almost everything. That is where a plain breadth-first search wastes most of its
work: once most of the graph is seen, nearly every link it follows leads back.

## steps

1. Turn the links around too, so that each vertex knows who links to it. Put the source on the frontier at distance 0.
2. Before each level after the first, choose the side. Going down, turn up when the frontier has grown and the links out of it, times alpha, outnumber the links into the vertices not yet reached. Going up, turn down when the frontier has shrunk and its size, times beta, is below the number of vertices.
3. Top-down: follow every link out of the frontier; a vertex seen for the first time gets the next distance and the frontier vertex as its parent.
4. Bottom-up: let every vertex not yet reached look through the links into it, and stop at the first that comes from the frontier.
5. The vertices found are the new frontier. Stop when a level finds none.

A vertex no level finds has distance -1: no links lead to it from the source.

```math
\alpha\,m_f > m_u, \qquad \beta\,n_f < n
```

The search turns up when the links m out of a growing frontier, times alpha, outnumber the links into
the vertices not yet reached. It turns down when the size of a shrinking frontier, times beta, is below
the number n of vertices.

## complexity-interpretation

Top-down looks at each link out of a reached vertex once, which is `top_down_edges`. A bottom-up
level costs at most the links into the vertices not yet reached, and usually far fewer, because a
vertex stops at its first hit. Those that find nothing look through all their links and will do so
again at the next bottom-up level, so on a long thin graph, or beside a crowd the source cannot
reach, the search may examine more than the plain one. Such a level also passes every vertex, reached or
not, which `edges_examined` does not count; a deep search that keeps looking from below beside many
links it cannot use may meet the runtime's limit of 200 million operations. `edges_examined` is what it did examine;
compare the two before you believe the name.

## experiment

1. Run the reference site and step through the trace. The first level goes down, the second already comes from below.
2. Compare `edges_examined` with `top_down_edges`, then set alpha to 0 and run again: the distances are the same and the two counts are equal.
3. Set alpha to 2 and beta to 3: the search turns up for one level only.
4. Run the case `bottom-up-costs-more` and find the vertices whose links are read for nothing at every level after the first.
5. Run the broken variants and read which properties the independent oracle names for each.

## teaching

Ask the class who has already heard the news. While few have, it is quicker for those few to tell
the others; once most have, it is quicker for the rest to ask the first person they meet. Then ask
who may count as an answer: someone who heard in this very round is a step too far, which is why a
vertex accepts only a neighbour from the frontier. Last, let the class draw a graph on which asking
costs more than telling.

## accessibility

The picture names its state in text: how many steps are shown, how many vertices are reached, how
many levels are finished and how many links were examined. Each vertex says its distance and each
finished level its side and cost, and an arrow up or down tells the sides apart without colour.
Every step has a caption, so a screen reader can follow the run. The Step slider moves with the
arrow keys.

## objective.distances

Find each vertex's distance from the source in links, one level at a time, and name the vertex a shortest path comes from.

## objective.cost-of-a-side

Say what a level costs from each side, and see why looking for a parent is cheap once the frontier is large.

## objective.the-rule

Follow the rule that chooses the side, and read from the counts what it saved or lost against a plain search.

## misconception.different-distances

The two sides may give different distances; they find the same vertices at every level and only the work differs, though a vertex may name another parent as good.

## misconception.always-cheaper

Bottom-up is always the cheaper side; with a small frontier most vertices look through all their links and find nothing.

## misconception.any-neighbour

A bottom-up vertex may stop at any neighbour already reached; only one from the frontier will do, since one reached in this very level is a link too far.
