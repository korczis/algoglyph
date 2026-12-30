---
schema: algoglyph.i18n/v1
id: transitive-closure
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

May a member of this group open that file, does a change of one library touch that program, can money
sent from one account end in another? Each asks whether a chain of single steps exists. Asked once, a
search answers; asked all day, the answers are better worked out ahead for every pair. Stephen Warshall
published the short triple loop for it in 1962.

## steps

1. Draw a matrix with a row and a column for every vertex. Fill the diagonal, since a vertex reaches itself, and a cell for every edge.
2. Take vertex 0 as the stop every way may now pass.
3. Look at each row whose cell in the column of that stop is filled: its vertex reaches the stop, so add to it everything in the row of the stop.
4. Do the same with vertex 1, then 2 and so on, each stop once.
5. After the last stop the filled cells of a row are the vertices its vertex reaches.

```math
r_{ij} \leftarrow r_{ij} \lor (r_{ik} \land r_{kj})
```

With the stop k allowed, i reaches j if it did before, or if it reaches k and k reaches j.

## complexity-interpretation

Each of the V rounds goes over a matrix of V × V cells, so doubling the number of vertices makes the work
eight times larger, however few edges there are. For a sparse graph a search from every vertex is cheaper.
What speaks for the matrix is that a row can be added to another as whole machine words.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/transitive-closure) and run the
request below. The way from 0 to 4 stops at 3, 2 and 1, against the order of the rounds, and still each
round joins two pieces that are ready. Look for the round in which vertex 0 gains the most.

```json input
{"vertices":5,"edges":[[0,3],[3,2],[2,1],[1,4]]}
```

## teaching

Ask before the first round which pairs a way with vertex 0 as its only stop can join; that question,
repeated for each round, is the whole proof. The first broken exercise reads the matrix along the wrong
diagonal and shows what a filled cell means. The second leaves one stop out and loses exactly the ways
that need it.

## accessibility

The trace is a table with one row per round: the vertex every way may now pass and the number of cells
filled. The result is a list of vertex numbers for each vertex, so nothing depends on telling filled cells
from empty ones by eye. The plate states the matrix writes and the reachable pairs as text, and its
menu and sliders work from the keyboard.

## objective.fill-the-matrix

Fill in who can reach whom, one intermediate vertex at a time, a filled cell (i, j) of the matrix saying that i reaches j.

## objective.vertex-as-stepping-stone

Watch round k use vertex k as the stepping stone, every row that reaches k gaining k's row.

## objective.component-rows-agree

See the vertices of one strong component end with identical rows, since each reaches whatever the others reach.

## misconception.loops-in-any-order

The three loops may stand in any order; the intermediate vertex has to be the outer one, or a way through two stops can be missed.

## misconception.round-counts-edges

Round k finds the ways of k edges; it finds the ways whose stops are among the first k + 1 vertices, however many edges they have.

## misconception.itself-only-on-a-cycle

A vertex reaches itself only when it lies on a cycle; here every vertex reaches itself, by the way that takes no edge.
