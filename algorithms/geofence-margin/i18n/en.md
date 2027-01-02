---
schema: algoglyph.i18n/v1
id: geofence-margin
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

A phone reports a position and an accuracy, and a program must say whether its owner left an area.
Two wrong answers are easy: to call a fix 5 m outside the line an exit when the fix is only good to
30 m, and to measure to the wrong part of the boundary. One signed number, the margin in metres,
answers both: its sign is the side, its size is how far the nearest boundary is, and comparing it
with the accuracy says whether the side is known at all.

## steps

1. Circle: the margin is the radius minus the great-circle distance from the position to the centre.
2. Polygon and corridor: project the positions into a local plane in metres, centred on the outline's bounding box or on each corridor segment.
3. For each edge, project the position onto the edge's line, clamp the projection to the two ends and measure the distance to that point. Keep the smallest.
4. Polygon: count the edges a ray to the east crosses, over all rings together. Odd is inside and the margin is the nearest distance; even is outside and it is its negative.
5. Corridor: the margin is the half width minus the nearest distance.
6. Side: inside above hysteresis plus accuracy, outside below its negative, unknown between, the ends included.

```math
s = \frac{(p - a) \cdot (b - a)}{\lvert b - a \rvert^2}, \qquad t = \min(1, \max(0, s)), \qquad d = \lvert a + t\,(b - a) - p \rvert
```

The position p is projected onto the line of the edge from a to b. The share s of the way, kept between
the two ends, is t, and d is the distance to that point.

## complexity-interpretation

One position costs one pass over the edges, with a square root, a few multiplications and, for a
corridor, one cosine for each edge. Nothing is sorted or indexed, so a polygon of 500 edges costs 500
times an edge whether the position is near or far. With many fences per position a bounding box for
each fence is the usual first filter; this package does not do that.

## experiment

Open the [Smart Cell of the package](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin)
and run the request below: the position is 20 m inside the circle and the band is 25 m, so the side is
unknown. Set `accuracy_m` to 4 and it becomes inside, with the same margin. Then run the reference
request, whose position lies between the outline and a hole, and find the row of `steps` where the
hole's edge becomes the nearest.

```json input
{"shape":"circle","geometry":[[[1000000,1000000]]],"size_m":100,"point":[1007195,1000000],"hysteresis_m":15,"accuracy_m":10}
```

## teaching

Ask learners for the answer at a hole's centre before they run it, and where the rule for holes is
written: nowhere, the parity does it. The first broken exercise removes the clamp, and the side stays
right while the distance is wrong, which shows that a correct side proves little. The oracle uses other
methods on purpose: a winding number over integers and distances on the sphere. Lean proves statements
about a model over exact rationals; the script works in floating point and is checked by the oracle and
by a fixture from native code, and that difference is worth saying aloud.

## accessibility

The picture draws the shape, the position as a dot and the edges tried so far as thick lines, green
when the ray crosses them and blue otherwise. The caption says the same in words: the number of the
edge, its distance, whether the ray crosses it and the nearest distance so far. The result's `steps`
hold these facts as data, so no step depends on colour or on seeing the picture.

## objective.one-number

Read one signed number, positive inside and negative outside, as the answer for a circle, a polygon with holes and a corridor.

## objective.clamp

Find the nearest point of a segment by projecting onto its line and clamping the projection to the two ends.

## objective.band

Decide a side only beyond a band of hysteresis plus accuracy, and answer unknown within it.

## misconception.always-decided

A position is always inside or outside; with an accuracy of 30 m a fix 20 m from the edge supports neither answer.

## misconception.line-is-edge

The distance to an edge is the distance to its line; past an end of the edge the line can be much nearer than the edge.

## misconception.hole-rule

A hole needs a rule of its own; counting the crossings of every ring together already puts it outside.
