---
# Derived by `node scripts/i18n.mjs --write` from algorithms/fibonacci-sphere (i18n/*.md, algorithm.rhai, contract.json), algorithms/fibonacci-sphere/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: fibonacci-sphere
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Fibonacci sphere layout

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/fibonacci-sphere?file=algorithms%2Ffibonacci-sphere%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

A home on the sphere for every vertex of a graph: points spread evenly by the golden angle, taken by the vertices in breadth-first order, and a measure of what that order is worth.

## Motivation

A graph drawn in space needs a place for every vertex before anything else can be done with it.
Points at random leave holes and clumps, and a grid of parallels and meridians crowds the poles. One
rule gives n places that are spread evenly for every n: go down in equal steps and turn each time by
the golden angle. What is left to choose is which vertex takes which place, and that choice can be
measured.

## How it works

Point i of n lies at height y = 1 − (2i + 1)/n and is turned by i golden angles π(3 − √5) about the axis. The heights are the middles of n bands of equal height, and bands of equal height have equal area (Archimedes); the turn never comes back to a meridian it has used. `placed` lists the vertices in the order of the points, each with the vertex it was met `from` (−1 where a search starts); after a search ends, the next one starts from the smallest vertex left. An edge given twice counts twice.

`mean_edge_chord` is the mean straight distance between the ends of the edges; a loop joins a vertex with itself in every order, so it is left out. `mean_pair_chord` is the mean over all pairs of points: what the edges would measure on average if the vertices took the points in a random order. A layout that keeps neighbours together stays below it. The angle is reduced in whole numbers and its cosine and sine summed from their series, with + − · / and the square root only, so every machine gets the same bits; a coordinate is within 5e-16 of the true one for every size allowed here.

### Step by step

1. Cut the sphere into n bands of equal height. By Archimedes' theorem they have equal area. Point i lies in the middle of band i, at height 1 − (2i + 1)/n.
2. Turn point i by i golden angles, each (3 − √5)/2 of a turn, about 137.5 degrees. Take the whole quarter turns out first, in whole numbers; sum the cosine and sine of the small angle that is left.
3. Search the graph breadth first from the start: a vertex takes the next point when it is met, and its own edges are looked at when its turn comes.
4. When the search has nothing left to ask, start again from the smallest vertex without a point, until none is left.
5. Take the mean distance between the ends of the edges, and the mean distance over all pairs of points. The second is what a random order would give on average.

## Assumptions

- vertices is an integer from 2 to 400, start is one of the vertices 0 to n − 1, and edges is a list of 1 to 4000 pairs [from, to] of vertices; an edge may be given twice, some but not all may be loops, and the graph may be in pieces.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,3], [3,0], … 13 items]` | at most 4000 items | undirected edges [from, to], at least one of them between two different vertices |
| `start` | integer | `0` | from 0, to 399 | the vertex that takes the first point, the highest of all |
| `vertices` | integer | `12` | from 2, to 400 | how many points; the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `edges_examined` | integer |
| `mean_edge_chord` | number |
| `mean_pair_chord` | number |
| `placed` | list of records (from, vertex, x, y, z) |
| `searches` | integer |

## Complexity

**O(V + E) to place the vertices; the random-assignment baseline adds O(V²), one chord for every pair of points**

Placing the vertices costs one step for each vertex and two for each edge (one for a loop), so it grows with the size
of the graph. Finding the mean over all pairs takes n(n − 1)/2 distances, 79,800 of them for 400
points. The search and the edges cost at most 12,400 steps together, so at that size the pairs are most of the
work; in a small graph with many edges they are not. It depends on n alone, so a program that lays out many graphs of one
size needs it once.

## Learning objectives

- Spread points evenly on a sphere by the golden angle, a stable home for a 3D graph.
- Hand the points to the vertices in breadth-first order from the start, and say why neighbours then tend to sit on nearby turns of the spiral.
- Compare the mean distance along the edges with the mean over every pair of the n points, which is what a random order would give on average.

## Common misconceptions

- That 4/3, the mean distance between two random points of the sphere, is the baseline at every size; for n points the baseline is the mean over their pairs, which is well above 4/3 for a handful of points and tends to it only as n grows.

## Exercises

- **rational-turn** · Turn by exactly three eighths of a turn instead of the golden angle, which is less than three degrees more. Run it and find why the points line up on eight meridians.
- **pole-to-pole** · Put the first point on the north pole and the last on the south pole, with equal steps between. Run it and find which caps now hold too many points.
- **one-way-edges** · Follow every edge only from its first vertex to its second. Run it and find the vertices that now start a search of their own.
- **check-lies** · Three eighths of a turn again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference request. Is the mean over the edges below the mean over all pairs? By how much?
2. Run `path-from-its-end`, where vertex i takes point i. Its mean over the edges is above the mean over all pairs. Why are two points that follow each other so far apart?
3. Run `start-in-the-middle`, the same path from its middle vertex. What does the search do to the order, and why are the edges shorter now?
4. Run `every-pair-an-edge`. Predict both means before you look, and say why no order can change them.
5. Run the variant `rational-turn`. Three eighths of a turn is 135 degrees, less than three degrees from the golden angle. Count the meridians that hold points.
6. Run the variant `pole-to-pole` and read which cap the oracle names. Compare the number of points in it with its share of the area.

## What the independent oracle checks

- `placed-breadth-first`: placed lists every vertex once, in breadth-first order from start, each with the vertex it was met from; a search ends before the next one starts at the smallest vertex left
- `points-on-the-lattice`: the point in place i of n has height 1 − (2i + 1)/n and is turned by i golden angles; every coordinate is within 5e-16 of the lattice computed in 160-bit integers
- `evenly-spread`: measured on the returned points: above every parallel lie as many points as its cap has share of the area, give or take a half, and the nearest neighbour of every point is between 2.6/√n and 3.6/√n away
- `chords-are-the-means`: mean_edge_chord is the mean distance of the ends of the edges, loops left out, and mean_pair_chord the mean over all pairs of points, each within the rounding that its own number of additions can make, at most 1e-12
- `counts-are-the-lists`: edges_examined is twice the edges, once for a loop, and searches is the number of pieces of the graph

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs for a model in whole numbers. Each point has the middle height of its band and a cap holds its share of the points, give or take a half; no whole number of turns is within 1/(3k) of k golden turns, so no two points share a meridian; the script's constants are the golden angle to within 2^−97 of a turn, and taking out the quarter turns in whole numbers is exact; the search with its queue gives exactly the breadth-first order that a rule without a queue describes, with every tie, new start and vertex met from, places every vertex once and examines every edge twice, a loop once. Not proved: that algorithm.rhai or the oracle computes this model, Archimedes' theorem, the series and rounding of cosine and sine, the distances, or the mean over all orders; the error and the spread are measured for every size from 2 to 400.

## Teaching notes

Give the class an orange and twelve pins, and ask for places that are as even as possible. Then turn
the orange by the same angle for each pin, going down in equal steps. With a quarter of a turn the
pins fall into four rows; with a third, into three. Ask which angle never makes rows. Every fraction
of a turn fails after as many pins as its denominator, so the angle must be no fraction, and the
golden one stays farthest from all of them.

## Accessibility

The result lists the vertices in the order of their points, with three coordinates each, so it can be
read without the picture. Every step has a caption that names the vertex, the one it was met from,
its place and its height. The newest vertex is larger as well as coloured, and points at the back are
fainter; how far back a point lies is not in the caption, but follows from its coordinates in the list. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6],[6,4],[2,7],[7,8],[9,10],[10,11],[11,9]],"start":0,"vertices":12}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.fibonacci-sphere) · [its plate](https://korczis.github.io/algoglyph/#/p/fibonacci-sphere) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/fibonacci-sphere?file=algorithms%2Ffibonacci-sphere%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6],[6,4],[2,7],[7,8],[9,10],[10,11],[11,9]],"start":0,"vertices":12}' \| just capabilities invoke algoglyph.fibonacci-sphere -` |
| HTTP | `POST /capabilities/algoglyph.fibonacci-sphere/invoke` (`just capabilities http`) |
| MCP | `algoglyph_fibonacci-sphere` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:7a8174dac21d111264a98d64fc052135ba9dec4b01e145de76054d19d45fe19f` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/fibonacci-sphere/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:11724bb67292096976e024f3b7bc19fc1a9a3c3c7aa4d731bd0cd706c18ecd32` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
