---
# Derived by `node scripts/i18n.mjs --write` from algorithms/plucker-coordinates (i18n/*.md, algorithm.rhai, contract.json), algorithms/plucker-coordinates/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: plucker-coordinates
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Plücker line coordinates

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/plucker-coordinates?file=algorithms%2Fplucker-coordinates%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Six numbers for a line in space, and from them how two lines pass each other: one sum of six products, the side product, with no intersection computed and no division.

## Motivation

A ray hits a triangle when it passes all three edges on the same side. A camera's rays, a robot's
joint axes and the edges of a scene are all lines in space, and the question asked of them millions
of times is on which side one passes another. Computing the nearest points first needs a division
that fails for parallel lines and rounds for nearly parallel ones. Six numbers for each line answer
the question with one sum of products.

## How it works

A line is `[x1, y1, z1, x2, y2, z2]`, directed from its first point a to its second point b, on integer coordinates of at most 50 000 in size. Its coordinates are the direction b − a and the moment a × b. The side product of two lines is the direction of each times the moment of the other. It is positive when the second line passes counterclockwise around the first, seen with the first pointing at the viewer, and negative when it passes clockwise. It is zero exactly when the lines share a plane: they `meet` in one point, are `parallel`, or are the `same` line, and which of the three is read from the same six numbers. Every number stays below 2^53, so nothing is rounded here or in a program that reads the answer as doubles.

### Step by step

1. Take a line through the points a and b, directed from a to b. Write down its direction u = b − a and its moment a × b.
2. For two lines multiply the direction of each by the moment of the other, coordinate by coordinate, and add the six products. This is the side product.
3. A positive sum means that the second line passes counterclockwise around the first, seen with the first pointing at you; a negative one means clockwise.
4. When the sum is zero, the lines share a plane. Compare the directions: if they are not proportional, the lines meet in one point.
5. If the directions are proportional, compare the moments by the same factor: if they agree, both are one line, otherwise the lines are parallel.

## Assumptions

- lines is a list of 2 to 60 lines [x1, y1, z1, x2, y2, z2] of integers at most 50 000 in size, each through two distinct points; lines may meet, be parallel and repeat.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `lines` | [array] | `[[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]]` | at most 60 items | lines [x1, y1, z1, x2, y2, z2] through two points on integers of at most 50 000 in size |

## Output

| Field | Type |
|---|---|
| `coordinates` | [array] |
| `coplanar` | integer |
| `multiplications` | integer |
| `pairs` | list of records (i, j, relation, side) |
| `passing` | integer |
| `side_products` | integer |

## Complexity

**O(n) to reduce n lines to six numbers each, then one sum of six products for each of the n(n − 1)/2 pairs**

Reducing a line costs six multiplications and is done once. After that every pair costs six
multiplications and five additions, and only pairs in one plane cost a few more. The number of pairs
grows with the square of the number of lines, so a scene does not compare everything with
everything; a tree of boxes decides first which edges a ray can come near. The side product has
about three times the digits of a coordinate, which is why coordinates are bounded by 50 000 here:
up to that size every number is an integer that a double holds exactly.

## Learning objectives

- Write a line in space as six numbers, the direction from its first point to its second and the moment, and say why the moment is the same at every point of the line.
- Read from the sign of one sum of six products on which side a second line passes the first, and connect that number with the volume of the tetrahedron of the four points.
- Tell apart the three ways the sum can be zero, lines that meet, parallel lines and one line given twice, from the same six numbers.

## Common misconceptions

- Two lines in space usually meet somewhere; in space they usually pass each other, and meeting is the special case in which the side product is exactly zero.
- A side product of zero means that the lines meet; it means that they share a plane, and parallel lines do so without a common point.
- The six numbers belong to the two points; other points of the same line multiply all six by one factor, and with it the side product, so the sign stays unless the direction is turned around.

## Exercises

- **half-the-product** · Multiply only the direction of the first line by the moment of the second and leave the other half out. Run it and find why the answer now depends on where the origin is.
- **zero-means-meet** · Say that two lines meet whenever the side product is zero, without looking at the directions. Run it and find the pairs that share a plane and do not meet in one point.
- **turned-moment** · Take the moment as b × a instead of a × b. Every side changes its sign; read which properties notice, and which numbers stay as they were.
- **check-lies** · The moment taken as b × a again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference request and find line 0, the axis. Predict for each other line on which side it passes, then read the first five pairs.
2. Run `unit-turn`, `turned-around` and `both-reversed`. Say what reversing one line does to the sign, and what reversing both does.
3. Run `longer-pieces`: the lines are those of `unit-turn`, given by points 3 and 5 apart. Where does the factor 15 come from?
4. Run `meet-off-the-grid`. The lines meet at (1/2, 1/2, 1/2); no step of the script computes that point. How does it know?
5. Run `miss-by-one-at-the-bound` and `meet-at-the-bound`, which differ by one unit in one coordinate of 50 000, and compare the two side products.
6. Run the broken variants and read what the independent oracle says about each pair.

## What the independent oracle checks

- `coordinates-hold-both-points`: each line has six coordinates: the direction from its first point to its second, and a moment p × direction that is the same at both points
- `sides-are-volumes`: pairs holds every pair i < j once, in order, and side is the determinant of the four points, six times the signed volume of their tetrahedron
- `relations-by-rank`: relation follows the rank of the four points: 4 and the sign of the volume, 3 for lines that meet or are parallel, 2 for the same line
- `counts-are-the-closed-form`: n(n − 1)/2 side products, split into passing and coplanar pairs, and 6 multiplications a line, 6 a pair, 6 more a coplanar pair and 6 more a parallel one

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs for a model on integer points. The side product is six times the signed volume of the four points, its sign does not depend on which points give the directed line, it is zero exactly when one plane holds both lines, each of the five answers is given exactly when it is true, lines that meet do so in one point only, and with coordinates of at most 50 000 no product or sum reaches 2^53. Not proved: that algorithm.rhai or the oracle computes this model, or the counts; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Hold one pencil upright and point it at your eye: it becomes a dot. Move a second pencil past it and
say whether it goes around the dot with the clock or against it. Turn the first pencil around and ask
again, then turn the second as well. The sign changes with every turn, and exchanging the two pencils
does not change it. Only then write the six numbers down. Leave zero for last, and let the class find
all three ways in which two pencils can lie in one plane.

## Accessibility

The result is a list of pairs with a number and a word for each, so it can be read without the
picture. Every step has a caption that names the two lines, says how they lie and gives the side
product. The second line of the pair is dashed as well as coloured, and a parallel line is a ring
where a passing one is an arrow, so nothing is said by colour alone. The Step slider moves with the
arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"lines":[[0,0,-5,0,0,5],[2,-3,0,2,3,1],[-2,-3,1,-2,3,0],[-4,0,0,4,0,0],[3,1,0,3,1,7],[0,0,9,0,0,2]]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.plucker-coordinates) · [its plate](https://korczis.github.io/algoglyph/#/p/plucker-coordinates) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/plucker-coordinates?file=algorithms%2Fplucker-coordinates%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"lines":[[0,0,-5,0,0,5],[2,-3,0,2,3,1],[-2,-3,1,-2,3,0],[-4,0,0,4,0,0],[3,1,0,3,1,7],[0,0,9,0,0,2]]}' \| just capabilities invoke algoglyph.plucker-coordinates -` |
| HTTP | `POST /capabilities/algoglyph.plucker-coordinates/invoke` (`just capabilities http`) |
| MCP | `algoglyph_plucker-coordinates` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:01561506ca05fc218670c43d0fb3bd89f2f62a94c4658c20dfb5b0ab0be3d87c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/plucker-coordinates/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f1ebd8c42db60b2a76d573aa7bb15753d74f61fa55bbb052b10e29fc6c4fd1d8` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
