---
# Derived by `node scripts/i18n.mjs --write` from algorithms/simple-closed-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/simple-closed-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: simple-closed-path
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Simple closed path

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?file=algorithms%2Fsimple-closed-path%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Join a set of points into a polygon that never crosses itself: sort them by angle around the lowest point and connect them in that order.

## Motivation

A surveyor walks a field, writes down where the posts stand and wants to stretch one fence through
all of them. Joined in the order they were written down, the fence crosses itself. Standing at the
lowest post and turning slowly from right to left, one meets the others in an order that never does.
Graham's scan for the convex hull starts from the same order.

## How it works

The anchor is the lowest point, the leftmost of those. Every other point lies at an angle in [0, π) from it, so one orientation test orders two of them, nearer first on a common ray. On the last ray the points are taken farther first, or the closing edge back to the anchor would run over them. `path` is the polygon, starting at the anchor, and `order` the input index of each of its vertices. `steps` has one row per vertex with the number of its ray, counted from 1 by angle; the anchor has 0. The points are distinct integers `[x, y]`, not all on one line.

### Step by step

1. Take the lowest point, the leftmost of those, as the anchor.
2. Sort the other points by angle around it, the nearer first on a common ray.
3. Find the last ray, the points at the largest angle, and turn their order around: the farther first.
4. Join the points in this order and close the path back to the anchor.

Without step 3 the closing edge would run back over the points it has just visited.

## Assumptions

- points holds 3 to 400 different points [x, y] with integers of at most 100,000,000 in size, not all on one line.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `points` | [array] | `[[6,3], [1,1], [3,4], [7,0], … 9 items]` | at most 400 items | distinct points [x, y], integers of at most 100 000 000 in size |

## Output

| Field | Type |
|---|---|
| `anchor` | integer |
| `order` | list of integers |
| `path` | [array] |
| `steps` | list of records (ray, vertex, x, y) |
| `vertices` | integer |

## Complexity

**O(n log n), the angular sort**

The sort takes about n log n orientation tests, and joining the points is one pass. Checking the
result pair by pair is far more work, n² pairs of edges, so the order is not only simple to find but
worth trusting: a path made by angle does not need the check.

## Learning objectives

- Order the points by angle around the lowest one with one orientation test per pair, breaking ties by distance.
- Explain why joining them in that order gives a polygon star-shaped from the anchor, which cannot cross itself.
- Take the points on the last ray farther first, so the closing edge back to the anchor does not run over them.

## Common misconceptions

- The points can be joined in the order they were given; that order crosses itself as soon as two edges of it meet, and the angle around one fixed point is what prevents it.
- The path is the hull; it visits every point, so it dents inwards, and the hull keeps only the corners.
- Nearest first is right on every ray; on the last one the way back to the anchor would then run over the points just visited.

## Exercises

- **last-ray-nearest-first** · Leave the points of the last ray nearest first, then run it and read which properties the independent oracle names. Which edge runs over a vertex?
- **sort-clockwise** · Turn the comparison of the angles around. The path still never crosses itself; what is different about it?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/simple-closed-path) and run the
request below. In `steps` the points `[0,2]` and `[0,1]` share the last ray, and the farther one comes
first. Then add `[1,1]`: it lies on the ray of `[2,2]` and is visited before it, because that ray is
not the last.

```json input
{"points":[[0,0],[2,0],[2,2],[0,1],[0,2]]}
```

## What the independent oracle checks

- `path-visits-every-point`: the path starts at the lowest point and visits every point once, each with its place in the input
- `path-never-crosses`: no two edges of the closed path share a point, but neighbours their common vertex
- `angular-trace-replays`: the rows take the points by angle around the anchor, nearer first on a ray and farther first on the last

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that one orientation test orders the points above the anchor by angle and that a certificate keeps two edges apart, and states the path of each reference case to Lean for its own sort; that every such path is simple is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Give learners seven dots and ask for a fence with no crossing; most find one, few can say why it
works. The first broken exercise forgets the last ray and is wrong only when that ray holds two
points, so random tests often miss it. The second sorts clockwise: the polygon is still simple and
only the trace differs, which separates what is promised from how it is reached.

## Accessibility

The trace is a table with one row per vertex: its number, coordinates and ray. Nothing is said by
colour alone. The plate names the anchor and each joined vertex in text. The number of points and the
steps are sliders that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"points":[[6,3],[1,1],[3,4],[7,0],[3,0],[-1,2],[3,2],[5,0],[1,3]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.simple-closed-path) · [its plate](https://korczis.github.io/algoglyph/#/p/simple-closed-path) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?file=algorithms%2Fsimple-closed-path%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"points":[[6,3],[1,1],[3,4],[7,0],[3,0],[-1,2],[3,2],[5,0],[1,3]]}' \| just capabilities invoke algoglyph.simple-closed-path -` |
| HTTP | `POST /capabilities/algoglyph.simple-closed-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_simple-closed-path` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:d3bc8a50e5ef04d037157431e0da48308b198afe21a9fb28e63fef469809877e` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/simple-closed-path/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:1cd3030bc033f9abcc2bcbf20b7698de2b71700de4ccbf652aa0fb0f5e780492` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
