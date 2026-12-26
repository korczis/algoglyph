---
id: graham-scan
title: Graham scan
taxonomy: geometry/hulls
status: live
engine: geometry
labs:
  - hulls
sources:
  - id: sedgewick-aic-1990
    ref: Geometric Algorithms
tags:
  - convex hull
  - angular sort
  - stack
complexity: "O(n log n), dominated by the angular sort"
related:
  - simple-closed-path
interaction: The Input menu picks a uniform, clustered, circular, disk or lattice set, and the slider sets how many points; attach your own points as a table. After the angular sort each step pushes a point and pops the ones that make a right turn.
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Sort the points by angle around the lowest point with orientation tests, one cross product ordering two points exactly on integer coordinates, nearer first along a common ray.
    - Keep a stack and pop the top while the last three points make a right turn or no turn at all, so the stack is a convex chain at every step.
    - Explain why the scan is linear, each point pushed once and popped at most once, so the angular sort sets the cost.
  misconceptions:
    - Sorting by angle needs the angles; one orientation test orders two points around the lowest one, exactly on integers.
    - A popped point may be needed later; it lies inside a triangle of points that stay, so no later point can make it a corner.
    - The scan is quadratic because it pops in a loop; a point is pushed once and popped at most once, so all the pops together are fewer than the points.
  exercises:
    - id: keep-straight-points
      prompt: Stop popping when the last three points lie on one line, then run it and read which properties the independent oracle names.
      input: { points: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) > 0 {', replace: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) >= 0 {' }
      violates: [hull-by-monotone-chain, scan-cost-counted, scan-trace-replays]
    - id: farthest-first
      prompt: Order the points on one ray from the farthest to the nearest. Which corner does the scan throw away?
      input: { points: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'dist2(pts[o], pts[x]) < dist2(pts[o], pts[y])', replace: 'dist2(pts[o], pts[x]) > dist2(pts[o], pts[y])' }
      violates: [hull-by-monotone-chain, scan-trace-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { points: [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]] }
      mutations:
        - { find: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) > 0 {', replace: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) >= 0 {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [hull-by-monotone-chain, scan-cost-counted, scan-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: distinct-points-on-the-grid, statement: 'points holds 3 to 1,000 different points [x, y] with integers of at most 100,000,000 in size.' }
  oracle: graham-scan-reference
  properties:
  - hull-by-monotone-chain
  - scan-cost-counted
  - scan-trace-replays
  trace:
    path: steps
    adapter: stack-pushes
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the stack turns strictly left at every step, whatever the order of the points, and that it holds only points it was given, and states the hull of each reference case to Lean for its own sort and scan; that no point is left outside is not proved in general, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: GrahamScan
      title: Graham scan, the hulls of the reference cases stated to Lean
      statement: 'graham (List.map pointOf {points}) = List.map pointOf {hull}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) > 0 {', replace: 'if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) >= 0 {' }
    editViolates: hull-by-monotone-chain
    editLabel: the strict left turn
    stepWord: Point
    lieViolates: [hull-by-monotone-chain]
bounds:
  model: orientation tests, the angular sort's comparisons included
  worst: 'O(n log n), set by the angular sort; the scan itself pops n − h points and makes at most 2(n − 2) orientation tests, each point pushed once and popped at most once'
claims:
  - id: every-circle-point-a-corner
    statement: >-
      On a circle all of the default 160 points are hull vertices: the input keeps its points a
      strictly convex ring (every turn strictly left, by the exact test on its grid), so the scan
      pops none and the hull has exactly n vertices, an identity with no margin.
    readout: Hull vertices
    expect: { value: 160, tolerance: 0 }
    setup:
      params: { shape: circle }
data:
  - id: points
    title: Your points
    kind: table
    accepts: [csv, json]
    columns:
      - { key: x, unit: '1', min: -1.0e12, max: 1.0e12 }
      - { key: y, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 3, max: 2000 }
    bytes: 96000
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: Your points are mapped by one scale into the plate's box and rounded to its integer grid, where every orientation test is exact; points that round to one position are merged, and the readout counts them.
---

Sort by angle, then keep a stack and pop every point that makes a right turn: O(n log n).

The points are sorted by angle around the lowest point with orientation tests (one cross product orders two points, exactly, on integer coordinates), nearer first along a common ray. The scan then pushes each point and pops the top while the last three make a right turn or no turn at all, so the stack is a convex chain at every step.

Each point is pushed once and popped at most once, so the scan is linear and the sort sets the cost. The orientation count includes the sort's comparisons.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `points` | json | [[3, 1], [0, 0], [4, 0], [8, 0], … 13 items] | at most 1000 items |

## Result of the reference request

| Field | Value |
|---|---|
| `hull` | [[0, 0], [8, 0], [10, 4], [8, 8], [0, 8]] |
| `indices` | [1, 3, 4, 6, 8] |
| `pops` | 8 |
| `scan_tests` | 18 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 12 items] |
| `vertices` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `vertices`, `pops`, `scan_tests`
- a points of `hull`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.graham-scan) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/graham-scan) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.graham-scan -` |
| Rhai | `graham_scan(#{ … })` or `invoke("algoglyph.graham-scan", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.graham-scan/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_graham-scan` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
