---
schema: algoglyph.i18n/v1
id: gift-wrapping
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Stretch a rubber band around a handful of nails and let go: the shape it takes is the convex hull. It
bounds a set of measurements, tells whether two shapes can collide and gives the area a herd or a
fleet covered. Wrapping the set as one wraps a parcel, edge by edge, is the most direct way to find
it.

## steps

1. Start at the lowest point, the leftmost of those. It is surely a corner.
2. Take any other point as the candidate for the next corner.
3. Test every remaining point: if it lies right of the line to the candidate, or on it and farther away, it becomes the candidate.
4. After the last point the candidate has all the others on its left. Go there.
5. Repeat until the march is back at the start.

The farthest point on a line wins because a nearer one would lie in the middle of an edge.

## complexity-interpretation

Each corner costs n − 2 orientation tests, so the work is that number times the corners. With ten
corners among a thousand points it is about ten passes over the data, less than sorting them would
take. When every point is a corner, as on a circle, it is n passes, and Graham's scan wins.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gift-wrapping) and run the
request below. The hull has four corners and `orientation_tests` is 4 · 4 = 16. Move the point
`[2,2]` anywhere inside: nothing changes. Then move it outside, to `[6,2]`: a fifth corner appears and
the tests rise to 20.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## teaching

Play it with people as points and a rope. The first broken exercise turns the other way and still
finds a convex shape, but clockwise, which shows that the order of the corners is part of the answer.
The second takes the nearest point on a line and cuts a corner off. The oracle finds the hull by a
different method, so it cannot repeat a mistake of the march.

## accessibility

The trace is a table with one row per edge: the corner, its coordinates and the next corner. Nothing
is said by colour alone. The plate names the current corner and candidate in text and gives the number
of corners and tests. The number of points and the steps are sliders that move with the arrow keys.

## objective.march-around

Walk around the set from the lowest point, each step keeping the candidate that has all the others on its left, with one orientation test per point and no angles or division.

## objective.farthest-on-a-line

Explain why, among candidates on one line, the farthest wins, so points in the middle of a hull edge are never taken as corners.

## objective.work-follows-the-hull

Relate the work to the hull, n − 2 orientation tests for every hull vertex, so quick on a uniform set and quadratic on a circle, where every point is a corner.

## misconception.needs-angles

The march needs angles; one orientation test tells which of two candidates lies further right, exactly, with no angle and no division.

## misconception.boundary-point-is-a-corner

A point on the boundary is a corner; one in the middle of an edge lies on the hull but is no corner, and the farthest candidate on a line leaves it out.

## misconception.always-quadratic

It is slow because it is quadratic; the work is n − 2 orientation tests for each corner, so a set with few corners is wrapped faster than it could be sorted.
