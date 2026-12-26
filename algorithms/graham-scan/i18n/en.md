---
schema: algoglyph.i18n/v1
id: graham-scan
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Finding the hull edge by edge is slow when many points lie on it. Ronald Graham's idea of 1972 was to
put the points in a good order first: seen from the lowest point, sorted by angle, the corners come
one after another and every wrong turn shows at once. The price is one sort, whatever the shape of
the set.

## steps

1. Take the lowest point, the leftmost of those, as the anchor and put it on a stack.
2. Sort the others by angle around the anchor, the nearer first on a common ray.
3. Take the next point. While the last two points of the stack and this one do not turn strictly left, pop the top.
4. Push the point.
5. After the last point the stack holds the corners, counter-clockwise from the anchor.

A popped point lies inside a triangle of points that stay, or between two of them, so it can never be a corner.

## complexity-interpretation

The sort takes about n log n comparisons and sets the cost. The scan after it is linear although it
has a loop within a loop: each point is pushed once and popped at most once, so there are n − h pops
for h corners and at most 2(n − 2) tests. The shape of the set hardly matters, unlike in gift
wrapping.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/graham-scan) and run the request
below. Follow `depth` in `steps`: it falls where points are popped, and it ends at 4, the number of
corners. Two points are popped, the one in the middle of a side and the one inside, so `pops` is 6 − 4.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## teaching

Let learners sort a few points around the lowest one by eye, then justify each comparison with an
orientation test. The first broken exercise keeps points in the middle of a side as corners. The
second changes only how ties on a ray are broken and loses a real corner, a mistake that random points
seldom show. Lean proves that the stack turns left at every step, whatever the order.

## accessibility

The trace is a table with one row per point: its number and coordinates, how many points it popped and
the depth of the stack. Nothing is said by colour alone. The plate says in text which point is pushed
and which are popped, and gives the number of corners and tests. The number of points and the steps
are sliders that move with the arrow keys.

## objective.sort-by-angle

Sort the points by angle around the lowest point with orientation tests, one cross product ordering two points exactly on integer coordinates, nearer first along a common ray.

## objective.convex-stack

Keep a stack and pop the top while the last three points make a right turn or no turn at all, so the stack is a convex chain at every step.

## objective.linear-scan

Explain why the scan is linear, each point pushed once and popped at most once, so the angular sort sets the cost.

## misconception.needs-angles

Sorting by angle needs the angles; one orientation test orders two points around the lowest one, exactly on integers.

## misconception.popped-too-early

A popped point may be needed later; it lies inside a triangle of points that stay, so no later point can make it a corner.

## misconception.quadratic-pops

The scan is quadratic because it pops in a loop; a point is pushed once and popped at most once, so all the pops together are fewer than the points.
