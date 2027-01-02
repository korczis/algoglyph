---
# Derived by `node scripts/i18n.mjs --write` from algorithms/geofence-margin (i18n/*.md, algorithm.rhai, contract.json), algorithms/geofence-margin/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: geofence-margin
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Signed margin to a geofence

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/geofence-margin?file=algorithms%2Fgeofence-margin%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

How far a position is inside a geofence, in metres, or how far outside (negative), and what that says about the side it is on once the accuracy of the position is counted: inside, outside or unknown.

## Motivation

A phone reports a position and an accuracy, and a program must say whether its owner left an area.
Two wrong answers are easy: to call a fix 5 m outside the line an exit when the fix is only good to
30 m, and to measure to the wrong part of the boundary. One signed number, the margin in metres,
answers both: its sign is the side, its size is how far the nearest boundary is, and comparing it
with the accuracy says whether the side is known at all.

## How it works

Positions are `[latitude, longitude]` in degrees times 10^7, integers. `geometry` is a list of lists of them: a circle has one list holding its centre, a corridor one list holding its path, a polygon its outline and then its holes. `size_m` is the circle's radius or the corridor's half width, and 0 for a polygon.

A circle uses the haversine great-circle distance to its centre. A polygon tests even-odd containment over all its rings, so a hole is outside, and takes the distance to the nearest edge in a planar frame centred on the outline's bounding box. A corridor takes the distance to each segment in a frame centred on that segment, and subtracts the nearest from its half width. `steps` has one row for each edge, in the order they are tried.

The side is decided only beyond a band of `hysteresis_m + accuracy_m` around the boundary. Inside the band, its ends included, the answer is unknown, never a guess.

The planar frames do not hold across the antimeridian or at a pole, so a shape that spans one or touches the other is refused. Sine, cosine and arc tangent are computed here with the four operations, `floor` and the square root, in the same order as the Rust kernel (`algoglyph_kernels::geo`), so both give the same bits.

### Step by step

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

## Assumptions

- The position is [latitude, longitude] within ±90° and ±180° in degrees times 10^7, and the three sizes are whole metres from 0 to 4294967295; size_m is 0 for a polygon.
- A circle has one centre, a corridor one path of at least 2 distinct positions and a polygon rings of at least 3; no shape touches a pole or spans the antimeridian.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `accuracy_m` | integer | `10` | from 0, to 4294967295 | how far the true position may be from the measured one |
| `geometry` | [array] | `[[[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]], [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]]` | at most 32 items | a list of lists of positions: [[centre]], [path] or [outline, hole, …] |
| `hysteresis_m` | integer | `15` | from 0, to 4294967295 | extra band around the boundary |
| `point` | list of integers | `[1005000, 1030000]` | at most 2 items | the position [latitude, longitude], degrees times 10^7 |
| `shape` | text | `"polygon"` |  |  |
| `size_m` | integer | `0` | from 0, to 4294967295 | the radius or the half width; 0 for a polygon |

## Output

| Field | Type |
|---|---|
| `band_m` | number |
| `crossings` | integer |
| `margin_m` | number |
| `nearest_m` | number |
| `side` | text |
| `steps` | list of records (crosses, distance_m, edge, nearest_m, ring) |

## Complexity

**O(n) per position for a shape of n edges; O(1) for a circle**

One position costs one pass over the edges, with a square root, a few multiplications and, for a
corridor, one cosine for each edge. Nothing is sorted or indexed, so a polygon of 500 edges costs 500
times an edge whether the position is near or far. With many fences per position a bounding box for
each fence is the usual first filter; this package does not do that.

## Learning objectives

- Read one signed number, positive inside and negative outside, as the answer for a circle, a polygon with holes and a corridor.
- Find the nearest point of a segment by projecting onto its line and clamping the projection to the two ends.
- Decide a side only beyond a band of hysteresis plus accuracy, and answer unknown within it.

## Common misconceptions

- A position is always inside or outside; with an accuracy of 30 m a fix 20 m from the edge supports neither answer.
- The distance to an edge is the distance to its line; past an end of the edge the line can be much nearer than the edge.
- A hole needs a rule of its own; counting the crossings of every ring together already puts it outside.

## Exercises

- **line-for-segment** · Remove the clamp, so that each edge becomes its whole line, then run it and read which property the independent oracle names. The side is still right, the distance is not.
- **hole-forgotten** · Count only the crossings of the outline, so that the hole no longer matters, and put the position into the hole. The nearest edge is still right and the sign is wrong.
- **accuracy-forgotten** · Leave the accuracy out of the band. A fix 20 m inside a circle, accurate to 10 m, with 15 m of hysteresis, is now called inside; which property refuses it?
- **check-lies** · The same missing clamp with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [Smart Cell of the package](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin)
and run the request below: the position is 20 m inside the circle and the band is 25 m, so the side is
unknown. Set `accuracy_m` to 4 and it becomes inside, with the same margin. Then run the reference
request, whose position lies between the outline and a hole, and find the row of `steps` where the
hole's edge becomes the nearest.

```json input
{"shape":"circle","geometry":[[[1000000,1000000]]],"size_m":100,"point":[1007195,1000000],"hysteresis_m":15,"accuracy_m":10}
```

## What the independent oracle checks

- `geofence-side-follows-margin`: the side is inside above hysteresis + accuracy, outside below its negative, and unknown between, the ends included
- `geofence-containment-by-winding`: a polygon's margin is positive exactly where the winding number of its rings, over integers, is odd
- `geofence-margin-by-areas`: the margin is the one that areas and lengths give in the same planar frames, up to rounding
- `geofence-margin-on-the-sphere`: the margin is the spherical cross-track margin, within the error of a planar frame, E² (1 + tan φ) / R + 2 cm
- `geofence-steps-replay`: there is one step for each edge in order, nearest_m is the running minimum, and the last one gives the margin

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a model over exact rationals, that inside and outside exclude each other, that a larger accuracy error can only turn a side into unknown, that a decided side holds at the true position when the margin is 1-Lipschitz, that a circle's and a corridor's margin grow with their size, and that the clamped point is the nearest of its segment. Nothing proves that algorithm.rhai computes that model, and the polygon's Lipschitz bound is a hypothesis.

## Teaching notes

Ask learners for the answer at a hole's centre before they run it, and where the rule for holes is
written: nowhere, the parity does it. The first broken exercise removes the clamp, and the side stays
right while the distance is wrong, which shows that a correct side proves little. The oracle uses other
methods on purpose: a winding number over integers and distances on the sphere. Lean proves statements
about a model over exact rationals; the script works in floating point and is checked by the oracle and
by a fixture from native code, and that difference is worth saying aloud.

## Accessibility

The picture draws the shape, the position as a dot and the edges tried so far as thick lines, green
when the ray crosses them and blue otherwise. The caption says the same in words: the number of the
edge, its distance, whether the ray crosses it and the nearest distance so far. The result's `steps`
hold these facts as data, so no step depends on colour or on seeing the picture.

## Run it

The reference request, as the package runs it:

```json input
{"accuracy_m":10,"geometry":[[[950000,950000],[950000,1050000],[1050000,1050000],[1050000,950000]],[[990000,990000],[990000,1010000],[1010000,1010000],[1010000,990000]]],"hysteresis_m":15,"point":[1005000,1030000],"shape":"polygon","size_m":0}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin) · [its plate](https://korczis.github.io/algoglyph/#/p/geofence-margin) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/geofence-margin?file=algorithms%2Fgeofence-margin%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"accuracy_m":10,"geometry":[[[950000,950000],[950000,1050000],[1050000,1050000],[1050000,950000]],[[990000,990000],[990000,1010000],[1010000,1010000],[1010000,990000]]],"hysteresis_m":15,"point":[1005000,1030000],"shape":"polygon","size_m":0}' \| just capabilities invoke algoglyph.geofence-margin -` |
| HTTP | `POST /capabilities/algoglyph.geofence-margin/invoke` (`just capabilities http`) |
| MCP | `algoglyph_geofence-margin` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:0dc4d4bd11379c079fba76ded109e0f577e6f3861a358542c1273482d47502fa` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/geofence-margin/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:59e3c6498992785c11125e51f0c7ce7a8e273278fd6ac8f6a3074716d697d4d2` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
