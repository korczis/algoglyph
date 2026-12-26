---
# Derived by `node scripts/i18n.mjs --write` from algorithms/point-in-polygon (i18n/*.md, algorithm.rhai, contract.json), algorithms/point-in-polygon/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: point-in-polygon
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Point in polygon

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?file=algorithms%2Fpoint-in-polygon%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Whether each query point lies inside a polygon, by the parity of the crossings of a horizontal ray from the point to the right: odd is inside.

## Motivation

Which district does this address lie in, which button was clicked, is the drone still over the field?
Each asks whether a point lies inside an outline. The eye answers at once, a program has only a list
of corners. A single ray is enough: walk from the point outward and count how often you cross the
boundary.

## How it works

The polygon is its vertices `[x, y]` in order, closed back to the first, on integer coordinates. An edge counts when one end is strictly above the ray and the other on or below it, so a vertex on the ray is counted once, not twice, and a horizontal edge never; whether the crossing lies right of the point is one orientation test. `inside` is the answer for each point and `crossings` its count; a point on the boundary gets whatever this rule gives it. `edges_examined` is m per point for m edges, and `orientation_tests` one per spanning edge. `steps` has one row per point: the edges at its height, how many of them lie right of it, and the answer.

### Step by step

1. Cast a ray from the point to the right.
2. Go round the polygon edge by edge, the last vertex joined back to the first.
3. Skip an edge unless one end is strictly above the ray and the other on or below it.
4. For the others, one orientation test says whether the edge lies right of the point; if so, count it.
5. An odd count means inside, an even one outside.

The rule in step 3 gives each edge its lower end but not its upper one, so a corner on the ray is never counted by mistake.

## Assumptions

- polygon holds 3 to 400 vertices and points 1 to 1,000 points, each [x, y] with integers of at most 100,000,000 in size.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `points` | [array] | `[[1,3], [4,4], [7,5], [4,1], … 7 items]` | at most 1000 items | the query points [x, y], integers of at most 100 000 000 in size |
| `polygon` | [array] | `[[0,0], [8,0], [8,6], [6,6], … 8 items]` | at most 400 items | the vertices [x, y] in order, integers of at most 100 000 000 in size |

## Output

| Field | Type |
|---|---|
| `count_inside` | integer |
| `crossings` | list of integers |
| `edges_examined` | integer |
| `inside` | list of yes-or-no values |
| `orientation_tests` | integer |
| `steps` | list of records (crossings, outcome, spanning, x, y) |

## Complexity

**O(m) per query for a polygon of m edges**

Every point looks at every edge, so m edges and q points cost m · q looks and no preparation. Only
edges at the height of the point need the orientation test, usually few. For many points in one
polygon, sorting the edges by height first pays off; this algorithm does not do it.

## Learning objectives

- Decide inclusion by the parity of the crossings of a horizontal ray from the point to the right; odd is inside.
- Count an edge only when one end is strictly above the ray and the other on or below it, so a vertex on the ray is counted once, not twice.
- Tell whether a crossing lies right of the point with a single orientation test.

## Common misconceptions

- A ray through a vertex crosses two edges, so it must be counted twice; the half-open rule counts it once where the boundary passes through, and twice or not at all where it only touches.
- Inside means surrounded; by parity the centre of a five-pointed star drawn in one line is outside, because the boundary goes round it twice.
- The test decides points on the boundary; it gives them an answer, but which one depends on the edge.

## Exercises

- **count-both-ends** · Let a rising edge count when it ends exactly on the ray, then run it and read which properties the independent oracle names.
- **count-both-sides** · Count every edge at the height of the point, left or right of it. Why is every point outside now?
- **check-lies** · The edge counted at both ends again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/point-in-polygon) and run the
request below, a star drawn in one line. Its centre has two crossings and is outside by parity,
although it looks enclosed; the point in the upper arm has one and is inside. Then move the first
point down by one and predict the count before you run it.

```json input
{"polygon":[[0,10],[6,-8],[-10,3],[10,3],[-6,-8]],"points":[[0,0],[0,7]]}
```

## What the independent oracle checks

- `crossings-by-the-half-open-rule`: each count is that of the edges meeting the ray right of the point, an edge holding its lower end only, and odd is inside
- `inside-by-winding-number`: off the boundary, a point is inside exactly when the polygon goes round it an odd number of times
- `counts-are-tallies`: the points inside, the edges examined and the orientation tests add up
- `ray-trace-replays`: each point has one row with the edges at its height, those right of it and the answer

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own crossing count, that the direction of the polygon does not matter, that an even number of edges spans any height and that a point left of every vertex is outside, and states the crossings of each reference case to Lean; that odd parity means inside in the sense of the Jordan curve theorem is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Let learners draw a ray through a corner and argue how often it crosses; the half-open rule settles
it. The first broken exercise counts an upper end too and turns the middle of a diamond inside out.
The second forgets which side the edge is on, and every count becomes even, which Lean proves for any
closed polygon. The oracle also counts how often the outline goes round a point, with no ray at all.

## Accessibility

The trace is a table with one row per point: its coordinates, the edges at its height, the crossings,
and the word `inside` or `outside`. Nothing is said by colour alone. The plate gives the count for
the current point as text. The number of vertices and points and the steps are sliders that move with
the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"points":[[1,3],[4,4],[7,5],[4,1],[9,2],[-1,2],[4,2]],"polygon":[[0,0],[8,0],[8,6],[6,6],[6,2],[2,2],[2,6],[0,6]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.point-in-polygon) · [its plate](https://korczis.github.io/algoglyph/#/p/point-in-polygon) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?file=algorithms%2Fpoint-in-polygon%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"points":[[1,3],[4,4],[7,5],[4,1],[9,2],[-1,2],[4,2]],"polygon":[[0,0],[8,0],[8,6],[6,6],[6,2],[2,2],[2,6],[0,6]]}' \| just capabilities invoke algoglyph.point-in-polygon -` |
| HTTP | `POST /capabilities/algoglyph.point-in-polygon/invoke` (`just capabilities http`) |
| MCP | `algoglyph_point-in-polygon` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:ee0f116e72a85f590194e7c28bf49cf00ab0c59085b2e56f5c28a1dbd8f929cd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/point-in-polygon/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:05516c6bba7f3aeb3b92c4a404a5f11c222eb1d08c58f9103fb18b7f918e98ef` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
