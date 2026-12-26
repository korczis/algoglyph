---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gift-wrapping (i18n/*.md, algorithm.rhai, contract.json), algorithms/gift-wrapping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gift-wrapping
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Gift wrapping

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?file=algorithms%2Fgift-wrapping%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The convex hull of a set of points by walking around it (Jarvis's march): from the lowest point, each step takes as the next corner the point that has every other point on its left.

## Motivation

Stretch a rubber band around a handful of nails and let go: the shape it takes is the convex hull. It
bounds a set of measurements, tells whether two shapes can collide and gives the area a herd or a
fleet covered. Wrapping the set as one wraps a parcel, edge by edge, is the most direct way to find
it.

## How it works

Each step scans every point and keeps a candidate, replacing it with any point strictly to its right, or on its line and farther away: one orientation test per point, no angles and no division. Among candidates on one line the farthest wins, so a point in the middle of a hull edge is never taken as a corner. `hull` lists the corners counter-clockwise from the lowest point (the leftmost of the lowest), `indices` their input positions. Every step tests every point but its corner and its first candidate, so `orientation_tests` is h(n − 2) for h corners. The points are distinct integers `[x, y]`. `steps` has one row per edge of the hull: the corner, where it lies and the corner the march goes on to.

### Step by step

1. Start at the lowest point, the leftmost of those. It is surely a corner.
2. Take any other point as the candidate for the next corner.
3. Test every remaining point: if it lies right of the line to the candidate, or on it and farther away, it becomes the candidate.
4. After the last point the candidate has all the others on its left. Go there.
5. Repeat until the march is back at the start.

The farthest point on a line wins because a nearer one would lie in the middle of an edge.

## Assumptions

- points holds 3 to 1,000 different points [x, y] with integers of at most 100,000,000 in size.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `points` | [array] | `[[3,1], [0,0], [4,0], [8,0], … 13 items]` | at most 1000 items | distinct points [x, y], integers of at most 100 000 000 in size |

## Output

| Field | Type |
|---|---|
| `hull` | [array] |
| `indices` | list of integers |
| `orientation_tests` | integer |
| `steps` | list of records (corner, next, x, y) |
| `vertices` | integer |

## Complexity

**O(nh) orientation tests for h hull vertices; O(n²) when every point is on the hull**

Each corner costs n − 2 orientation tests, so the work is that number times the corners. With ten
corners among a thousand points it is about ten passes over the data, less than sorting them would
take. When every point is a corner, as on a circle, it is n passes, and Graham's scan wins.

## Learning objectives

- Walk around the set from the lowest point, each step keeping the candidate that has all the others on its left, with one orientation test per point and no angles or division.
- Explain why, among candidates on one line, the farthest wins, so points in the middle of a hull edge are never taken as corners.
- Relate the work to the hull, n − 2 orientation tests for every hull vertex, so quick on a uniform set and quadratic on a circle, where every point is a corner.

## Common misconceptions

- The march needs angles; one orientation test tells which of two candidates lies further right, exactly, with no angle and no division.
- A point on the boundary is a corner; one in the middle of an edge lies on the hull but is no corner, and the farthest candidate on a line leaves it out.
- It is slow because it is quadratic; the work is n − 2 orientation tests for each corner, so a set with few corners is wrapped faster than it could be sorted.

## Exercises

- **turn-the-other-way** · Keep the candidate with every point on its right instead of its left, then run it and read which properties the independent oracle names. What shape comes out?
- **nearest-on-the-line** · Prefer the nearest of the candidates on one line. Which corner is missed?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/gift-wrapping) and run the
request below. The hull has four corners and `orientation_tests` is 4 · 4 = 16. Move the point
`[2,2]` anywhere inside: nothing changes. Then move it outside, to `[6,2]`: a fifth corner appears and
the tests rise to 20.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## What the independent oracle checks

- `hull-by-monotone-chain`: the corners are those of the monotone chain, counter-clockwise from the lowest point, each with its place in the input
- `march-cost-counted`: each corner costs one orientation test for every point but itself and its first candidate
- `march-trace-replays`: the rows are the edges of the hull in order, each from a corner to the next, the last back to the start

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the whole convex hull lies on the left of every edge the check accepts and that a corner never lies inside an edge, and states the hull of each reference case to Lean for its own march; that the march returns the hull on every input is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Play it with people as points and a rope. The first broken exercise turns the other way and still
finds a convex shape, but clockwise, which shows that the order of the corners is part of the answer.
The second takes the nearest point on a line and cuts a corner off. The oracle finds the hull by a
different method, so it cannot repeat a mistake of the march.

## Accessibility

The trace is a table with one row per edge: the corner, its coordinates and the next corner. Nothing
is said by colour alone. The plate names the current corner and candidate in text and gives the number
of corners and tests. The number of points and the steps are sliders that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gift-wrapping) · [its plate](https://korczis.github.io/algoglyph/#/p/gift-wrapping) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?file=algorithms%2Fgift-wrapping%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.gift-wrapping -` |
| HTTP | `POST /capabilities/algoglyph.gift-wrapping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gift-wrapping` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:8ae61dafc0f85c27ba00b7d7c70dc340ab6ac26b06ac65dee1ffadfe269fb086` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/gift-wrapping/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a2baf41baee6c259ac7f56311a79bf629c75d5ebef1b6960be71a6773b6d613d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
