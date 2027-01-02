---
schema: algoglyph.i18n/v1
id: floyd-warshall
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A road atlas prints a triangle of distances between all its cities. Filling it by searching from every
city works, but in 1962 Robert Floyd printed a program of a few lines that does it with three nested
loops, building on Stephen Warshall's method for the question whether a way exists at all. The same loops
find the widest bridge clearance or the most reliable connection when "add" and "smaller" change meaning.

## steps

1. Write 0 on the diagonal and the lightest edge of each pair into the matrix. Leave the other entries empty.
2. Take the first vertex as an intermediate stop.
3. For every pair, see whether going to the stop and on from there is shorter than the entry; if it is, write it down.
4. Repeat with each further vertex as the stop.
5. After the last one every way may pass every vertex, so the entries are the least distances.
6. If an entry on the diagonal is ever negative, stop: a trip back to the start pays, so nothing is shortest.

```math
d_{ij} \leftarrow \min(d_{ij}, d_{ik} + d_{kj})
```

With the stop k allowed, the way from i to j is the shorter of the entry and of the way through k.

## complexity-interpretation

Three loops over the vertices make V³ steps whatever the number of edges: 40 vertices take 64,000, twice
as many take eight times that. On a dense graph this is hard to beat because each step is one addition and
one comparison. On a sparse one, a search from every vertex is faster.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/floyd-warshall) and run the request
below. The direct edge from 0 to 1 costs 9, but the last round finds the way through vertex 2 for 3. Now
add the edge `[1,0,-4]`: the circle 0, 2, 1 costs −1, and the answer reports a negative cycle.

```json input
{"vertices":3,"edges":[[0,2,4],[2,1,-1],[0,1,9]]}
```

## teaching

Hang the matrix on the wall and play it with one learner as the stop who asks every pair, "would you go
through me?". The first broken exercise forgets the last stop and is wrong only where that vertex helps,
so it survives careless tests. Then ask why the stop must be the outermost loop.

## accessibility

The trace is a table with one row per round: the round, the vertex every way may now pass and how many
entries it improved. An entry with no way is null in the answer and blank in the plate's matrix, never a
colour alone. The rounds and the negative cycle are readouts in text, and the number of vertices is a
slider that moves with the arrow keys.

## objective.one-stop-at-a-time

Improve all-pairs distances through one intermediate vertex at a time, round k letting every path pass through vertex k.

## objective.read-the-matrix

Read the matrix of d[i][j], coloured from short to long and blank where no path is known yet.

## objective.negative-on-the-diagonal

Recognise a negative cycle by a negative entry on the diagonal at the end.

## misconception.negative-weights-break-it

Negative weights do not break Floyd–Warshall; only a negative cycle does, and it shows as a negative entry on the diagonal.

## misconception.any-loop-order

The three loops may stand in any order; the intermediate vertex belongs outside, since round k relies on the ways through the vertices before it being finished.

## misconception.one-pass-is-enough

One pass over the matrix is a multiplication; it is one intermediate vertex, and only after all n of them is every way allowed to pass every vertex.
