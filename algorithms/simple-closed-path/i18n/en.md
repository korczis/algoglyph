---
schema: algoglyph.i18n/v1
id: simple-closed-path
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A surveyor walks a field, writes down where the posts stand and wants to stretch one fence through
all of them. Joined in the order they were written down, the fence crosses itself. Standing at the
lowest post and turning slowly from right to left, one meets the others in an order that never does.
Graham's scan for the convex hull starts from the same order.

## steps

1. Take the lowest point, the leftmost of those, as the anchor.
2. Sort the other points by angle around it, the nearer first on a common ray.
3. Find the last ray, the points at the largest angle, and turn their order around: the farther first.
4. Join the points in this order and close the path back to the anchor.

Without step 3 the closing edge would run back over the points it has just visited.

## complexity-interpretation

The sort takes about n log n orientation tests, and joining the points is one pass. Checking the
result pair by pair is far more work, n² pairs of edges, so the order is not only simple to find but
worth trusting: a path made by angle does not need the check.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/simple-closed-path) and run the
request below. In `steps` the points `[0,2]` and `[0,1]` share the last ray, and the farther one comes
first. Then add `[1,1]`: it lies on the ray of `[2,2]` and is visited before it, because that ray is
not the last.

```json input
{"points":[[0,0],[2,0],[2,2],[0,1],[0,2]]}
```

## teaching

Give learners seven dots and ask for a fence with no crossing; most find one, few can say why it
works. The first broken exercise forgets the last ray and is wrong only when that ray holds two
points, so random tests often miss it. The second sorts clockwise: the polygon is still simple and
only the trace differs, which separates what is promised from how it is reached.

## accessibility

The trace is a table with one row per vertex: its number, coordinates and ray. Nothing is said by
colour alone. The plate names the anchor and each joined vertex in text. The number of points and the
steps are sliders that move with the arrow keys.

## objective.sort-by-angle

Order the points by angle around the lowest one with one orientation test per pair, breaking ties by distance.

## objective.star-shaped

Explain why joining them in that order gives a polygon star-shaped from the anchor, which cannot cross itself.

## objective.last-ray

Take the points on the last ray farther first, so the closing edge back to the anchor does not run over them.

## misconception.given-order

The points can be joined in the order they were given; that order crosses itself as soon as two edges of it meet, and the angle around one fixed point is what prevents it.

## misconception.path-is-the-hull

The path is the hull; it visits every point, so it dents inwards, and the hull keeps only the corners.

## misconception.nearest-first-everywhere

Nearest first is right on every ray; on the last one the way back to the anchor would then run over the points just visited.
