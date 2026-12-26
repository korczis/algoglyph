---
# Derived by `node scripts/i18n.mjs --write` from algorithms/graham-scan (i18n/*.md, algorithm.rhai, contract.json), algorithms/graham-scan/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: graham-scan
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Graham scan

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/graham-scan?file=algorithms%2Fgraham-scan%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The convex hull of a set of points: sort them by angle around the lowest point, then walk them with a stack, popping every point that would make a right turn or no turn at all.

## Motivation

Finding the hull edge by edge is slow when many points lie on it. Ronald Graham's idea of 1972 was to
put the points in a good order first: seen from the lowest point, sorted by angle, the corners come
one after another and every wrong turn shows at once. The price is one sort, whatever the shape of
the set.

## How it works

The anchor is the lowest point, the leftmost of those. Every other point lies at an angle in [0, π) from it, so one orientation test orders two of them exactly, nearer first on a common ray. The scan pushes each point in that order and pops the top while the last three do not turn strictly left, so the stack is a convex chain at every step and keeps only corners. `hull` lists the corners counter-clockwise from the anchor, `indices` their input positions. Each point is pushed once and popped at most once: `pops` is n − h for h corners, and `scan_tests`, the scan's orientation tests without the sort's, at most 2(n − 2). The points are distinct integers `[x, y]`. `steps` has one row per point in angular order: how many points it popped and how many the stack then holds.

### Step by step

1. Take the lowest point, the leftmost of those, as the anchor and put it on a stack.
2. Sort the others by angle around the anchor, the nearer first on a common ray.
3. Take the next point. While the last two points of the stack and this one do not turn strictly left, pop the top.
4. Push the point.
5. After the last point the stack holds the corners, counter-clockwise from the anchor.

A popped point lies inside a triangle of points that stay, or between two of them, so it can never be a corner.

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
| `pops` | integer |
| `scan_tests` | integer |
| `steps` | list of records (depth, point, popped, x, y) |
| `vertices` | integer |

## Complexity

**O(n log n), dominated by the angular sort**

The sort takes about n log n comparisons and sets the cost. The scan after it is linear although it
has a loop within a loop: each point is pushed once and popped at most once, so there are n − h pops
for h corners and at most 2(n − 2) tests. The shape of the set hardly matters, unlike in gift
wrapping.

## Learning objectives

- Sort the points by angle around the lowest point with orientation tests, one cross product ordering two points exactly on integer coordinates, nearer first along a common ray.
- Keep a stack and pop the top while the last three points make a right turn or no turn at all, so the stack is a convex chain at every step.
- Explain why the scan is linear, each point pushed once and popped at most once, so the angular sort sets the cost.

## Common misconceptions

- Sorting by angle needs the angles; one orientation test orders two points around the lowest one, exactly on integers.
- A popped point may be needed later; it lies inside a triangle of points that stay, so no later point can make it a corner.
- The scan is quadratic because it pops in a loop; a point is pushed once and popped at most once, so all the pops together are fewer than the points.

## Exercises

- **keep-straight-points** · Stop popping when the last three points lie on one line, then run it and read which properties the independent oracle names.
- **farthest-first** · Order the points on one ray from the farthest to the nearest. Which corner does the scan throw away?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/graham-scan) and run the request
below. Follow `depth` in `steps`: it falls where points are popped, and it ends at 4, the number of
corners. Two points are popped, the one in the middle of a side and the one inside, so `pops` is 6 − 4.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## What the independent oracle checks

- `hull-by-monotone-chain`: the corners are those of the monotone chain, counter-clockwise from the lowest point, each with its place in the input
- `scan-cost-counted`: every point that is no corner is popped once, and the orientation tests are those of a replayed scan
- `scan-trace-replays`: the rows take the points in angular order, each with the points it popped and the depth of the stack

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the stack turns strictly left at every step, whatever the order of the points, and that it holds only points it was given, and states the hull of each reference case to Lean for its own sort and scan; that no point is left outside is not proved in general, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let learners sort a few points around the lowest one by eye, then justify each comparison with an
orientation test. The first broken exercise keeps points in the middle of a side as corners. The
second changes only how ties on a ray are broken and loses a real corner, a mistake that random points
seldom show. Lean proves that the stack turns left at every step, whatever the order.

## Accessibility

The trace is a table with one row per point: its number and coordinates, how many points it popped and
the depth of the stack. Nothing is said by colour alone. The plate says in text which point is pushed
and which are popped, and gives the number of corners and tests. The number of points and the steps
are sliders that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.graham-scan) · [its plate](https://korczis.github.io/algoglyph/#/p/graham-scan) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/graham-scan?file=algorithms%2Fgraham-scan%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.graham-scan -` |
| HTTP | `POST /capabilities/algoglyph.graham-scan/invoke` (`just capabilities http`) |
| MCP | `algoglyph_graham-scan` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:1e2714f639acea25950ca64248aab1f547f6de0a64985ba4f750716e9ce625f4` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/graham-scan/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:0b428a1ce3c4f9705e267c86b8d352332081eca9d32b490e5240a695aa755194` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
