---
schema: algoglyph.i18n/v1
id: fibonacci-sphere
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A graph drawn in space needs a place for every vertex before anything else can be done with it.
Points at random leave holes and clumps, and a grid of parallels and meridians crowds the poles. One
rule gives n places that are spread evenly for every n: go down in equal steps and turn each time by
the golden angle. What is left to choose is which vertex takes which place, and that choice can be
measured.

## steps

1. Cut the sphere into n bands of equal height. By Archimedes' theorem they have equal area. Point i lies in the middle of band i, at height 1 − (2i + 1)/n.
2. Turn point i by i golden angles, each (3 − √5)/2 of a turn, about 137.5 degrees. Take the whole quarter turns out first, in whole numbers; sum the cosine and sine of the small angle that is left.
3. Search the graph breadth first from the start: a vertex takes the next point when it is met, and its own edges are looked at when its turn comes.
4. When the search has nothing left to ask, start again from the smallest vertex without a point, until none is left.
5. Take the mean distance between the ends of the edges, and the mean distance over all pairs of points. The second is what a random order would give on average.

## complexity-interpretation

Placing the vertices costs one step for each vertex and two for each edge (one for a loop), so it grows with the size
of the graph. Finding the mean over all pairs takes n(n − 1)/2 distances, 79,800 of them for 400
points. The search and the edges cost at most 12,400 steps together, so at that size the pairs are most of the
work; in a small graph with many edges they are not. It depends on n alone, so a program that lays out many graphs of one
size needs it once.

## experiment

1. Run the reference request. Is the mean over the edges below the mean over all pairs? By how much?
2. Run `path-from-its-end`, where vertex i takes point i. Its mean over the edges is above the mean over all pairs. Why are two points that follow each other so far apart?
3. Run `start-in-the-middle`, the same path from its middle vertex. What does the search do to the order, and why are the edges shorter now?
4. Run `every-pair-an-edge`. Predict both means before you look, and say why no order can change them.
5. Run the variant `rational-turn`. Three eighths of a turn is 135 degrees, less than three degrees from the golden angle. Count the meridians that hold points.
6. Run the variant `pole-to-pole` and read which cap the oracle names. Compare the number of points in it with its share of the area.

## teaching

Give the class an orange and twelve pins, and ask for places that are as even as possible. Then turn
the orange by the same angle for each pin, going down in equal steps. With a quarter of a turn the
pins fall into four rows; with a third, into three. Ask which angle never makes rows. Every fraction
of a turn fails after as many pins as its denominator, so the angle must be no fraction, and the
golden one stays farthest from all of them.

## accessibility

The result lists the vertices in the order of their points, with three coordinates each, so it can be
read without the picture. Every step has a caption that names the vertex, the one it was met from,
its place and its height. The newest vertex is larger as well as coloured, and points at the back are
fainter; how far back a point lies is not in the caption, but follows from its coordinates in the list. The Step slider moves with the arrow keys.

## objective.spread-by-one-angle

Spread points evenly on a sphere by the golden angle, a stable home for a 3D graph.

## objective.order-of-the-search

Hand the points to the vertices in breadth-first order from the start, and say why neighbours then tend to sit on nearby turns of the spiral.

## objective.the-right-baseline

Compare the mean distance along the edges with the mean over every pair of the n points, which is what a random order would give on average.

## misconception.four-thirds-at-every-size

That 4/3, the mean distance between two random points of the sphere, is the baseline at every size; for n points the baseline is the mean over their pairs, which is well above 4/3 for a handful of points and tends to it only as n grows.
