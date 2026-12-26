---
schema: algoglyph.i18n/v1
id: bipartite-matching
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Applicants and posts, taxis and passengers, exams and rooms: each pair is possible or not, and as many as
possible should come true. Taking the first free partner soon gets stuck although a few swaps would let
everybody in. Harold Kuhn described in 1955 how to look for such swaps, using work of the Hungarians Kőnig
and Egerváry.

## steps

1. Take the next left vertex and look along its edges, one after another.
2. If the right vertex there is free, pair the two and go on with the next left vertex.
3. If it has a partner, ask that partner in the same way to find another right vertex. No right vertex is asked twice in one search.
4. When the chain of questions ends at a free vertex, everyone on it moves to the partner just found, and there is one pair more.
5. When every question fails, leave the left vertex alone; it need not be tried again.

## complexity-interpretation

One search looks at each edge at most once and there is one search per left vertex, so twice as many
vertices with twice as many edges mean about four times the work. In practice most searches end after a few
edges, because a free partner is near.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bipartite-matching) and run the
request below. The last left vertex wants only the right vertex 0, and its search moves all three earlier
pairs: the path has seven edges. Remove the edge `[2,3]` and the search fails; the cover shows why.

```json input
{"left":4,"right":4,"edges":[[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[3,0]]}
```

## teaching

Give learners cards with the names of posts and let them swap at the board. When they are stuck, ask for
a proof that nobody else can be placed: a few people and posts that together take part in every possible
pair. The first broken exercise forbids swaps. The second forgets that every search starts afresh.

## accessibility

The trace is a table with one row per left vertex: edges examined, the length of the path found and the
size of the matching. Pairs and cover are lists of numbers, so nothing depends on seeing which edges are
highlighted. The plate states the size of the matching and of the cover as text, and its slider works from
the keyboard.

## objective.search-and-flip

For each left vertex in turn, search depth-first along alternating paths, any edge to the right and the matched edge back, until a free right vertex is found, and flip the path to grow the matching by one.

## objective.a-flow-in-disguise

Pair up two sides along alternating paths as a flow problem in disguise, Ford–Fulkerson on a network of unit capacities.

## objective.certify-with-a-cover

Certify the matching maximum with a vertex cover of the same size, which König's theorem guarantees in a bipartite graph.

## misconception.try-again-later

That a left vertex whose search failed must be tried again once the matching has grown; a left vertex that fails once never succeeds later, so one pass over the left side is enough.

## misconception.full-means-largest

A matching to which no edge can be added is a largest one; it may still grow when some pairs change partners, and only the lack of an augmenting path proves that it cannot.

## misconception.partner-lost-again

A left vertex that has found a partner may lose it again; an augmenting path gives it another partner and never leaves it alone.
