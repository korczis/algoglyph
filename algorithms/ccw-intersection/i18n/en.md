---
schema: algoglyph.i18n/v1
id: ccw-intersection
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

A map must know whether the outline of an area crosses itself, because then "inside" no longer
means what the person who drew it thinks: the middle of a star drawn in one stroke counts as
outside. A circuit board must know whether two tracks touch, a game whether a path hits a wall.
Each is the question whether two segments share a point, and it has to be answered exactly: a
rounded slope turns a miss by one unit into a hit.

## steps

1. Take two segments, ab and cd, and the sign of one cross product for each of c and d against the line ab: left, right or on the line.
2. Do the same for a and b against the line cd.
3. When c and d lie strictly on opposite sides of ab, and a and b strictly on opposite sides of cd, the segments cross.
4. When a sign is zero, that endpoint is on the other's line; it touches the segment exactly when it also lies in the segment's bounding box.
5. Do this for every pair, in order, and list the pairs that meet.

```math
o(a, b, c) = (b_x - a_x)(c_y - a_y) - (b_y - a_y)(c_x - a_x)
```

This is the cross product for the point c against the line ab: positive to the left, negative to the
right and zero on the line.

## complexity-interpretation

Every pair is tested, whatever the input: n(n − 1)/2 pairs with four orientation tests each. That is
fine for hundreds of segments and too slow for a million, where a sweep line tests only segments
that become neighbours. The numbers grow too: a cross product needs about twice the digits of a
coordinate, which is why the coordinates are bounded, and why the Rust kernel computes in 128 bits.

## experiment

1. Run the reference request and read the six pairs against a drawing of the segments.
2. Pairs 0 and 4 lie on one line and are not listed. Which of the tests is zero, and what does the box say?
3. Run the case `star-outline`: neighbours share a corner, and every other pair is listed too, so the outline crosses itself. Then run `square-outline`: only neighbours are listed.
4. Run the case `miss-by-one-at-the-bound` and compute its cross product with doubles.
5. Run the broken variants and read what the independent oracle says about each pair.

## teaching

Start with three points and a pencil: walking from a to b, is c on the left or on the right? The
sign of one cross product says so. Then draw a segment whose line is crossed by another segment far
beyond its end, and let the class say why the test must be asked both ways. Leave the zero for last:
it does not mean that the segments touch, only that a point is on a line. The Lean file proves both
directions, that a reported pair meets and that no meeting pair is missed.

## accessibility

The result is a list of pairs of segment numbers and three counts, so it can be read without the
picture. Every step of the run is a caption that names the two segments that meet. The Step slider
moves with the arrow keys, and nothing is said by colour alone.

## objective.orientation-sign

Read the orientation of three points from the sign of one cross product, positive for a left turn, negative for a right turn and zero when they are collinear.

## objective.both-ways

Decide whether two segments cross from whether the endpoints of each lie strictly on opposite sides of the other's line, and when a test is zero, whether that endpoint lies within the other segment.

## objective.no-slope

Explain why the test needs no slope and no division, so vertical and collinear segments need no special case.

## misconception.one-line-crossed

Two segments cross whenever the endpoints of one lie on opposite sides of the other's line; that only says the line is crossed, so the test must hold both ways.

## misconception.zero-touches

A zero orientation means the segments touch; it only puts a point on the other's line, and the bounding box decides whether it lies on the segment.

## misconception.needs-tolerance

The test needs slopes and rounding tolerances; on integers one cross product is exact and a vertical segment is no exception.
