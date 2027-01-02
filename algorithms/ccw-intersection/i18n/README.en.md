---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ccw-intersection (i18n/*.md, algorithm.rhai, contract.json), algorithms/ccw-intersection/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ccw-intersection
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Orientation and segment intersection

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ccw-intersection?file=algorithms%2Fccw-intersection%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Whether three points turn left, and from that, which pairs of segments share a point: every pair is tested with four orientation tests, each the sign of one cross product, with no slope and no division.

## Motivation

A map must know whether the outline of an area crosses itself, because then "inside" no longer
means what the person who drew it thinks: the middle of a star drawn in one stroke counts as
outside. A circuit board must know whether two tracks touch, a game whether a path hits a wall.
Each is the question whether two segments share a point, and it has to be answered exactly: a
rounded slope turns a miss by one unit into a hit.

## How it works

A segment is `[x1, y1, x2, y2]` on integer coordinates, where every test is exact. Two segments cross when the endpoints of each lie strictly on opposite sides of the other's line; when a test is zero, they touch exactly when that endpoint lies within the other segment's bounding box. `pairs` lists the intersecting pairs `[i, j]`, i < j, in the order they are tested; `pairs_tested` is n(n − 1)/2 and `orientation_tests` four per pair, 2n(n − 1).

### Step by step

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

## Assumptions

- segments is a list of 2 to 300 segments [x1, y1, x2, y2] of integers at most 100 000 000 in size, each with two distinct endpoints; segments may repeat, touch and overlap.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `segments` | [array] | `[[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]]` | at most 300 items | segments [x1, y1, x2, y2] on integers of at most 100 000 000 in size |

## Output

| Field | Type |
|---|---|
| `count` | integer |
| `orientation_tests` | integer |
| `pairs` | [array] |
| `pairs_tested` | integer |

## Complexity

**four orientation tests per pair, 2n(n − 1) for n segments**

Every pair is tested, whatever the input: n(n − 1)/2 pairs with four orientation tests each. That is
fine for hundreds of segments and too slow for a million, where a sweep line tests only segments
that become neighbours. The numbers grow too: a cross product needs about twice the digits of a
coordinate, which is why the coordinates are bounded, and why the Rust kernel computes in 128 bits.

## Learning objectives

- Read the orientation of three points from the sign of one cross product, positive for a left turn, negative for a right turn and zero when they are collinear.
- Decide whether two segments cross from whether the endpoints of each lie strictly on opposite sides of the other's line, and when a test is zero, whether that endpoint lies within the other segment.
- Explain why the test needs no slope and no division, so vertical and collinear segments need no special case.

## Common misconceptions

- Two segments cross whenever the endpoints of one lie on opposite sides of the other's line; that only says the line is crossed, so the test must hold both ways.
- A zero orientation means the segments touch; it only puts a point on the other's line, and the bounding box decides whether it lies on the segment.
- The test needs slopes and rounding tolerances; on integers one cross product is exact and a vertical segment is no exception.

## Exercises

- **one-side-only** · Ask only whether the second segment's endpoints lie on opposite sides of the first one's line. Run it and find where the two segments of this request are, and why the line is crossed but the segment is not.
- **forget-the-box** · Accept a zero orientation without asking whether the endpoint lies in the segment's bounding box. Find the pair of the reference request that is now listed although the segments only share a line.
- **check-lies** · The forgotten box again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference request and read the six pairs against a drawing of the segments.
2. Pairs 0 and 4 lie on one line and are not listed. Which of the tests is zero, and what does the box say?
3. Run the case `star-outline`: neighbours share a corner, and every other pair is listed too, so the outline crosses itself. Then run `square-outline`: only neighbours are listed.
4. Run the case `miss-by-one-at-the-bound` and compute its cross product with doubles.
5. Run the broken variants and read what the independent oracle says about each pair.

## What the independent oracle checks

- `pairs-by-separation`: pairs lists exactly the pairs of segments that no line separates, each once with i < j, in increasing order
- `count-is-the-pairs-listed`: count is the number of pairs listed
- `tests-are-the-closed-form`: every pair is tested once with four orientation tests: n(n − 1)/2 pairs and 2n(n − 1) tests

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs for a model on integer points: the test of four orientations and a box says yes exactly when two segments with distinct ends share a point, in both directions (nothing reported that does not meet, nothing missed), and the six pairs of the reference request are the meeting ones. Not proved: that algorithm.rhai, the JavaScript oracle or the Rust kernel compute this test, or the counts; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Start with three points and a pencil: walking from a to b, is c on the left or on the right? The
sign of one cross product says so. Then draw a segment whose line is crossed by another segment far
beyond its end, and let the class say why the test must be asked both ways. Leave the zero for last:
it does not mean that the segments touch, only that a point is on a line. The Lean file proves both
directions, that a reported pair meets and that no meeting pair is missed.

## Accessibility

The result is a list of pairs of segment numbers and three counts, so it can be read without the
picture. Every step of the run is a caption that names the two segments that meet. The Step slider
moves with the arrow keys, and nothing is said by colour alone.

## Run it

The reference request, as the package runs it:

```json input
{"segments":[[0,0,4,4],[0,4,4,0],[4,4,6,2],[2,2,3,3],[5,5,7,7],[1,-1,1,5]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ccw-intersection) · [its plate](https://korczis.github.io/algoglyph/#/p/ccw-intersection) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ccw-intersection?file=algorithms%2Fccw-intersection%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"segments":[[0,0,4,4],[0,4,4,0],[4,4,6,2],[2,2,3,3],[5,5,7,7],[1,-1,1,5]]}' \| just capabilities invoke algoglyph.ccw-intersection -` |
| HTTP | `POST /capabilities/algoglyph.ccw-intersection/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ccw-intersection` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:3b93abd2be9c419274bbc6f38d354489c5209df70da9cdbcd9787cf0b322fdc4` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ccw-intersection/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:d09cd04bd9e40d1aa7a246e5a829640134e9f9e532c5136b0433d70b0a8b67b1` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
