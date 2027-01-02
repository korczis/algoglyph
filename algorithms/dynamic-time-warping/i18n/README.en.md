---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dynamic-time-warping (i18n/*.md, algorithm.rhai, contract.json), algorithms/dynamic-time-warping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dynamic-time-warping
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dynamic time warping

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping?file=algorithms%2Fdynamic-time-warping%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The warping distance between two series and the path that attains it: fill the accumulated cost matrix column by column inside a Sakoe–Chiba band (each cell its own |a[i] − b[j]| plus the least of its three predecessors), then trace the optimal path back from the last pair.

## Motivation

Two recordings of the same movement never share a tempo: an athlete punches slower than the coach,
a speaker stretches one syllable, a sensor samples late. Comparing them frame by frame grades the
rhythm, not the shape. Dynamic time warping pairs every frame of one series with the frame of the
other it corresponds to, and adds up the differences of those pairs, so the grade measures form.
It is the standard way to match gestures, speech and sensor traces against a template.

## How it works

A cell (i, j) is inside the band when |i − j·(M − 1)/(N − 1)| ≤ band, as on the plate. `cells` counts the cells computed; `path` holds the pairs from (0, 0) to (M − 1, N − 1), each with its own cost and the running total, and the traceback prefers the diagonal, then the step in `a`, then the step in `b` when costs tie. `distance` is the last total and `per_step` the distance over the path's length. Only addition, subtraction, absolute value, comparison and one division are used, so the numbers are the same on every machine.

### Step by step

1. Lay the two series along the sides of an M × N matrix; cell `(i, j)` pairs frame `i` of `a` with frame `j` of `b`.
2. Keep only the cells inside the Sakoe–Chiba band around the diagonal.
3. Fill the matrix column by column: each cell costs the difference of its two frames plus the least accumulated cost of its three predecessors, below, to the left and diagonally.
4. The last cell holds the warping distance.
5. Trace the path back from the last cell to `(0, 0)`, always to the cheapest predecessor, preferring the diagonal on a tie.

```math
\left\lvert i - j\,\frac{M - 1}{N - 1} \right\rvert \le R
```

A cell is inside the band when its row i is at most the radius R, `band`, from the diagonal at its
column j.

```math
x = D_{i-1,j}, \qquad y = D_{i,j-1}, \qquad z = D_{i-1,j-1}, \qquad D_{i,j} = \lvert a_i - b_j \rvert + \min(x, y, z)
```

The accumulated cost D of a cell is the difference of its two frames plus the least of its three
predecessors x, y and z.

## Assumptions

- a and b are lists of 2 to 128 numbers within ±1e6, the package's declared bounds.
- band is an integer from 0 to 256 whose Sakoe–Chiba band holds a warping path from the first pair to the last.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `a` | list of numbers | `[0, 1.5, 3.25, 4, … 7 items]` | at most 128 items | the first series (the template), 2 to 128 values within ±1e6 |
| `b` | list of numbers | `[0, 0.25, 1.5, 3, … 9 items]` | at most 128 items | the second series (the attempt), 2 to 128 values within ±1e6 |
| `band` | integer | `3` | from 0, to 256 | the Sakoe–Chiba radius: how far, in frames of a, the path may stray from the diagonal |

## Output

| Field | Type |
|---|---|
| `cells` | integer |
| `distance` | number |
| `path` | list of records (cost, i, j, total) |
| `per_step` | number |
| `steps` | integer |

## Complexity

**O(M · N) cells without a band, O((M + N) · r) inside a band of radius r**

Without a band every one of the M · N cells is computed; a band of radius r keeps about (M + N) · r
of them, which is the whole point of the band on long recordings. `cells` in the result counts
exactly the cells inside the band, so the saving can be read off a run. The traceback adds only
M + N steps at most, one per pair of the path.

## Learning objectives

- Fill a time-warping matrix by its recurrence and trace the optimal path back from the far corner.
- Explain why a frame-for-frame comparison punishes tempo and time warping does not, and read both off the same pair.
- Use a Sakoe–Chiba band to save work, and recognise the cost it adds when the true warp leaves it.
- Tell an error of form (a short extension) from an error of timing by which distance it raises.

## Common misconceptions

- A small warping distance does not mean the attempt had the same rhythm; time warping removes the rhythm before it measures.
- The path is not unique where two curves are flat; along a held guard every pairing costs the same and the path is free to wander.
- A band is not only a speed-up; it is an assumption about how far the tempo may drift, and a wrong assumption grades a good movement badly.

## Exercises

- **signed-cost** · Drop the absolute value from the cost the matrix is filled with, then run it and read which property the independent oracle names. The path is still a warping path and its costs still re-add.
- **check-lies** · The same signed cost with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping) and run
the reference request below: a template of seven frames against a slower attempt of nine. Read the
path: where does it pair one frame of the template with two of the attempt? Then set `band` to 0
and see the request refused, because no path fits; set it to 1 and compare the distance and the
cells with the default.

```json input
{"a":[0.0,1.5,3.25,4.0,3.5,1.25,0.0],"b":[0.0,0.25,1.5,3.0,4.0,4.25,3.5,1.0,0.5],"band":3}
```

## What the independent oracle checks

- `warping-path-is-valid`: the path starts at the first pair, ends at the last, moves one frame forward in a, b or both at every step, and stays in the band
- `path-costs-re-add`: each pair's cost is |a[i] − b[j]|, the totals run over them, and the distance is the last total
- `distance-is-the-least-warping-cost`: the distance is the least warping cost, recomputed row by row apart from the package
- `path-counts-follow`: steps is the length of the path, per_step the distance over it, and cells the number of cells in the band

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for its own model over exact rationals, that every entry of the table is the least cost of a warping path to its pair inside the band, or says rightly that there is none, and that each reference distance is that least cost. Nothing proves that algorithm.rhai computes that model or bounds its rounding, nor that its traceback is optimal; the Rhai is conformance-tested against a row-major dynamic programme written apart from it, and every MCP answer is certified by a lower bound from LP duality.

## Teaching notes

Ask learners to predict the path of two identical series, then of a series against itself played
twice as slowly, before they run either. The broken exercise drops the absolute value from the cost:
the path is still a valid warping path and its own costs still add up, so only the independent
recomputation of the least warping cost exposes it. Say aloud that the Lean
file proves the table optimal for its own exact model, not for the script; the script is
conformance-tested against a dynamic programme written apart from it, and every MCP answer
carries a lower-bound certificate.

## Accessibility

The IDE shows the trace as a table, one row per pair of the path with its frame of `a`, its frame of
`b`, its cost and the running total, so nothing depends on colour or on reading a picture. The
result's `path` holds the same rows as data for a screen reader, and `distance`, `steps`, `per_step`
and `cells` are plain numbers. The Step slider moves through the pairs with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"a":[0,1.5,3.25,4,3.5,1.25,0],"b":[0,0.25,1.5,3,4,4.25,3.5,1,0.5],"band":3}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dynamic-time-warping) · [its plate](https://korczis.github.io/algoglyph/#/p/dynamic-time-warping) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping?file=algorithms%2Fdynamic-time-warping%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"a":[0,1.5,3.25,4,3.5,1.25,0],"b":[0,0.25,1.5,3,4,4.25,3.5,1,0.5],"band":3}' \| just capabilities invoke algoglyph.dynamic-time-warping -` |
| HTTP | `POST /capabilities/algoglyph.dynamic-time-warping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dynamic-time-warping` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:1d7c95cd97e378b5bde0f76cc7257724b1832be061ffeb05d2720b112ac2e71b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dynamic-time-warping/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:0e394b8a5b3ff495ec9d9f81ac10cbeee70c8a158f96a23175b1e60d803db28b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
