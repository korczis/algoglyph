---
id: simple-closed-path
title: Simple closed path
taxonomy: geometry/primitives
status: live
engine: geometry
sources:
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
tags:
  - polygons
  - angular sort
complexity: "O(n log n), the angular sort"
interaction: The Input menu picks a uniform, clustered, circular, disk or lattice set (the lattice is full of collinear rays), and the slider sets how many points; attach your own points as a table. The path is joined in angular order around the anchor, one vertex per step.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Order the points by angle around the lowest one with one orientation test per pair, breaking ties by distance.
    - Explain why joining them in that order gives a polygon star-shaped from the anchor, which cannot cross itself.
    - Take the points on the last ray farther first, so the closing edge back to the anchor does not run over them.
  misconceptions:
    - The points can be joined in the order they were given; that order crosses itself as soon as two edges of it meet, and the angle around one fixed point is what prevents it.
    - The path is the hull; it visits every point, so it dents inwards, and the hull keeps only the corners.
    - Nearest first is right on every ray; on the last one the way back to the anchor would then run over the points just visited.
  exercises:
    - id: last-ray-nearest-first
      prompt: Leave the points of the last ray nearest first, then run it and read which properties the independent oracle names. Which edge runs over a vertex?
      input: { points: [[0, 0], [2, 0], [2, 2], [0, 1], [0, 2]] }
      mutations:
        - { find: 'while k > 0 && orient(pts[o], pts[last]', replace: 'while k > order.len() && orient(pts[o], pts[last]' }
      violates: [path-never-crosses, angular-trace-replays]
    - id: sort-clockwise
      prompt: Turn the comparison of the angles around. The path still never crosses itself; what is different about it?
      input: { points: [[0, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'return t > 0;', replace: 'return t < 0;' }
      violates: [angular-trace-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { points: [[0, 0], [2, 0], [2, 2], [0, 1], [0, 2]] }
      mutations:
        - { find: 'while k > 0 && orient(pts[o], pts[last]', replace: 'while k > order.len() && orient(pts[o], pts[last]' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [path-never-crosses, angular-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: distinct-points-not-on-one-line, statement: 'points holds 3 to 400 different points [x, y] with integers of at most 100,000,000 in size, not all on one line.' }
  oracle: simple-closed-path-reference
  properties:
  - path-visits-every-point
  - path-never-crosses
  - angular-trace-replays
  trace:
    path: steps
    adapter: polygon-vertices
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that one orientation test orders the points above the anchor by angle and that a certificate keeps two edges apart, and states the path of each reference case to Lean for its own sort; that every such path is simple is not proved, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: SimpleClosedPath
      title: Simple closed path, the polygons of the reference cases stated to Lean
      statement: 'closedPath (List.map pointOf {points}) = List.map pointOf {path}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'while k > 0 && orient(pts[o], pts[last]', replace: 'while k > order.len() && orient(pts[o], pts[last]' }
    editViolates: path-never-crosses
    editLabel: the order on the last ray
    stepWord: Vertex
    lieViolates: [path-never-crosses]
bounds:
  model: orientation tests
  worst: O(n log n), the angular sort
data:
  - id: points
    title: Your points
    kind: table
    accepts: [csv, json]
    columns:
      - { key: x, unit: '1', min: -1.0e12, max: 1.0e12 }
      - { key: y, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 3, max: 1500 }
    bytes: 72000
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: Your points are mapped by one scale into the plate's box and rounded to its integer grid, where every orientation test is exact; points that round to one position are merged, and the readout counts them.
---

Sort points by angle around an anchor and connect them into a polygon that never crosses itself.

The lowest point is the anchor; every other point lies at an angle between 0 and π from it, so one orientation test orders any two by angle, with ties broken by distance. Joining them in that order gives a polygon that is star-shaped from the anchor, and such a polygon cannot cross itself.

Points on the same ray from the anchor need care: on every ray but the last they are taken nearer first, and on the last ray farther first, or the closing edge back to the anchor would run over them. The Lattice input is full of such rays. #/p/graham-scan starts from the same order.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `points` | json | [[6, 3], [1, 1], [3, 4], [7, 0], … 9 items] | at most 400 items |

## Result of the reference request

| Field | Value |
|---|---|
| `anchor` | 4 |
| `order` | [4, 7, 3, 0, … 9 items] |
| `path` | [[3, 0], [5, 0], [7, 0], [6, 3], … 9 items] |
| `steps` | [{"ray":0,"vertex":4,"x":3,"y":0}, {"ray":1,"vertex":7,"x":5,"y":0}, {"ray":1,"vertex":3,"x":7,"y":0}, {"ray":2,"vertex":0,"x":6,"y":3}, … 9 items] |
| `vertices` | 9 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `vertices`, `anchor`
- a points of `path`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.simple-closed-path) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/simple-closed-path) |
| CLI | `echo '{"points":[[6,3],[1,1],[3,4],[7,0],[3,0],[-1,2],[3,2],[5,0],[1,3]]}' \| just capabilities invoke algoglyph.simple-closed-path -` |
| Rhai | `simple_closed_path(#{ … })` or `invoke("algoglyph.simple-closed-path", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.simple-closed-path/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_simple-closed-path` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
