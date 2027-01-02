---
schema: algoglyph.i18n/v1
id: dynamic-time-warping
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Two recordings of the same movement never share a tempo: an athlete punches slower than the coach,
a speaker stretches one syllable, a sensor samples late. Comparing them frame by frame grades the
rhythm, not the shape. Dynamic time warping pairs every frame of one series with the frame of the
other it corresponds to, and adds up the differences of those pairs, so the grade measures form.
It is the standard way to match gestures, speech and sensor traces against a template.

## steps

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

## complexity-interpretation

Without a band every one of the M · N cells is computed; a band of radius r keeps about (M + N) · r
of them, which is the whole point of the band on long recordings. `cells` in the result counts
exactly the cells inside the band, so the saving can be read off a run. The traceback adds only
M + N steps at most, one per pair of the path.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping) and run
the reference request below: a template of seven frames against a slower attempt of nine. Read the
path: where does it pair one frame of the template with two of the attempt? Then set `band` to 0
and see the request refused, because no path fits; set it to 1 and compare the distance and the
cells with the default.

```json input
{"a":[0.0,1.5,3.25,4.0,3.5,1.25,0.0],"b":[0.0,0.25,1.5,3.0,4.0,4.25,3.5,1.0,0.5],"band":3}
```

## teaching

Ask learners to predict the path of two identical series, then of a series against itself played
twice as slowly, before they run either. The broken exercise drops the absolute value from the cost:
the path is still a valid warping path and its own costs still add up, so only the independent
recomputation of the least warping cost exposes it. Say aloud that the Lean
file proves the table optimal for its own exact model, not for the script; the script is
conformance-tested against a dynamic programme written apart from it, and every MCP answer
carries a lower-bound certificate.

## accessibility

The IDE shows the trace as a table, one row per pair of the path with its frame of `a`, its frame of
`b`, its cost and the running total, so nothing depends on colour or on reading a picture. The
result's `path` holds the same rows as data for a screen reader, and `distance`, `steps`, `per_step`
and `cells` are plain numbers. The Step slider moves through the pairs with the arrow keys.

## objective.fill-and-trace

Fill a time-warping matrix by its recurrence and trace the optimal path back from the far corner.

## objective.tempo-versus-form

Explain why a frame-for-frame comparison punishes tempo and time warping does not, and read both off the same pair.

## objective.band

Use a Sakoe–Chiba band to save work, and recognise the cost it adds when the true warp leaves it.

## objective.form-or-timing

Tell an error of form (a short extension) from an error of timing by which distance it raises.

## misconception.small-means-same-rhythm

A small warping distance does not mean the attempt had the same rhythm; time warping removes the rhythm before it measures.

## misconception.path-is-unique

The path is not unique where two curves are flat; along a held guard every pairing costs the same and the path is free to wander.

## misconception.band-is-speed-only

A band is not only a speed-up; it is an assumption about how far the tempo may drift, and a wrong assumption grades a good movement badly.
