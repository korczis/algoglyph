---
schema: algoglyph.i18n/v1
id: point-in-polygon
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Which district does this address lie in, which button was clicked, is the drone still over the field?
Each asks whether a point lies inside an outline. The eye answers at once, a program has only a list
of corners. A single ray is enough: walk from the point outward and count how often you cross the
boundary.

## steps

1. Cast a ray from the point to the right.
2. Go round the polygon edge by edge, the last vertex joined back to the first.
3. Skip an edge unless one end is strictly above the ray and the other on or below it.
4. For the others, one orientation test says whether the edge lies right of the point; if so, count it.
5. An odd count means inside, an even one outside.

The rule in step 3 gives each edge its lower end but not its upper one, so a corner on the ray is never counted by mistake.

## complexity-interpretation

Every point looks at every edge, so m edges and q points cost m · q looks and no preparation. Only
edges at the height of the point need the orientation test, usually few. For many points in one
polygon, sorting the edges by height first pays off; this algorithm does not do it.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/point-in-polygon) and run the
request below, a star drawn in one line. Its centre has two crossings and is outside by parity,
although it looks enclosed; the point in the upper arm has one and is inside. Then move the first
point down by one and predict the count before you run it.

```json input
{"polygon":[[0,10],[6,-8],[-10,3],[10,3],[-6,-8]],"points":[[0,0],[0,7]]}
```

## teaching

Let learners draw a ray through a corner and argue how often it crosses; the half-open rule settles
it. The first broken exercise counts an upper end too and turns the middle of a diamond inside out.
The second forgets which side the edge is on, and every count becomes even, which Lean proves for any
closed polygon. The oracle also counts how often the outline goes round a point, with no ray at all.

## accessibility

The trace is a table with one row per point: its coordinates, the edges at its height, the crossings,
and the word `inside` or `outside`. Nothing is said by colour alone. The plate gives the count for
the current point as text. The number of vertices and points and the steps are sliders that move with
the arrow keys.

## objective.parity-decides

Decide inclusion by the parity of the crossings of a horizontal ray from the point to the right; odd is inside.

## objective.half-open-edges

Count an edge only when one end is strictly above the ray and the other on or below it, so a vertex on the ray is counted once, not twice.

## objective.one-orientation-test

Tell whether a crossing lies right of the point with a single orientation test.

## misconception.vertex-counts-twice

A ray through a vertex crosses two edges, so it must be counted twice; the half-open rule counts it once where the boundary passes through, and twice or not at all where it only touches.

## misconception.surrounded-is-inside

Inside means surrounded; by parity the centre of a five-pointed star drawn in one line is outside, because the boundary goes round it twice.

## misconception.boundary-is-decided

The test decides points on the boundary; it gives them an answer, but which one depends on the edge.
