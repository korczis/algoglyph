---
id: dag-path-labels
title: Paths of a DAG, counted by the labels they pass
taxonomy: graphs/digraphs
status: live
engine: custom
interaction: "Tap a vertex to make it the source; the Flags control sets how many flags the edges carry."
sources:
  - id: cormen-2022
    ref: "Topological sort, and single-source paths in a directed acyclic graph relaxed in topological order"
  - id: mohri-2002
    ref: "The generic single-source distance over a semiring on an acyclic graph, computed in topological order; here counts over unions of labels"
tags:
  - dag
  - path counting
  - dynamic programming
  - semiring
complexity: "O(n + m · 2^b), b ≤ 8 label bits"
related:
  - topological-sort
  - dag-shortest-paths
  - dominator-tree
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Say what a path's labels are (the union of its edges' labels) and read, for a vertex, how many paths arrive with each union.
    - Carry the counts along every edge in a topological order, and explain why each path is then counted exactly once.
    - Decide a question of the kind "does every path to v pass label 1?" from v's list alone, and see why a reached cycle makes the counts infinite.
  prerequisites:
    - topological-sort
  misconceptions:
    - A vertex can be processed as soon as one edge reaches it; it must wait until every edge into it has carried its count, which a topological order guarantees.
    - A path's labels are the labels of its last edge; they are the union over all its edges, so a flag passed once stays passed.
    - Two edges with the same ends are one path; each edge is its own path, and with different labels they land in different entries.
    - A cycle anywhere makes counting impossible; only a cycle the source reaches does, and one it does not reach changes nothing.
  exercises:
  - id: last-label-only
    prompt: Join each path's labels by taking only the edge's label instead of the union. Find the vertex of the reference graph whose list changes and say which path forgot a flag.
    input: { vertices: 9, source: 0, edges: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 1], [2, 8, 4], [3, 8, 0], [4, 5, 0], [4, 6, 0], [5, 6, 2], [6, 7, 0], [5, 8, 0], [8, 7, 0]] }
    mutations:
    - { find: 'let g = f | e[2];', replace: 'let g = e[2];' }
    violates: [paths-by-pulling, path-counts-recount, path-trace-replays]
  - id: in-listed-order
    prompt: Carry the counts in the order the vertices are numbered instead of the topological order. On this graph vertex 2 is reached through 3; find the paths that are lost because 2 carried its count before 3 had sent it.
    input: { vertices: 4, source: 0, edges: [[0, 3, 0], [3, 2, 1], [2, 1, 2], [0, 1, 0]] }
    mutations:
    - { find: 'for u in order {', replace: "for u in 0..n {\n            if count[u].len() == 0 { continue; }" }
    violates: [paths-by-pulling, totals-add-up, path-counts-recount, path-trace-replays]
  - id: forget-the-cap
    prompt: Raise the cap to the largest whole number Rhai holds, so the counts no longer stop at 2^53 − 1. Run the case saturating and read what a JavaScript reader receives for the last vertex, and why the oracle refuses it.
    input: { vertices: 57, source: 0, edges: [[0, 1, 0], [0, 1, 1], [1, 2, 0], [1, 2, 1], [2, 3, 0], [2, 3, 1], [3, 4, 0], [3, 4, 1], [4, 5, 0], [4, 5, 1], [5, 6, 0], [5, 6, 1], [6, 7, 0], [6, 7, 1], [7, 8, 0], [7, 8, 1], [8, 9, 0], [8, 9, 1], [9, 10, 0], [9, 10, 1], [10, 11, 0], [10, 11, 1], [11, 12, 0], [11, 12, 1], [12, 13, 0], [12, 13, 1], [13, 14, 0], [13, 14, 1], [14, 15, 0], [14, 15, 1], [15, 16, 0], [15, 16, 1], [16, 17, 0], [16, 17, 1], [17, 18, 0], [17, 18, 1], [18, 19, 0], [18, 19, 1], [19, 20, 0], [19, 20, 1], [20, 21, 0], [20, 21, 1], [21, 22, 0], [21, 22, 1], [22, 23, 0], [22, 23, 1], [23, 24, 0], [23, 24, 1], [24, 25, 0], [24, 25, 1], [25, 26, 0], [25, 26, 1], [26, 27, 0], [26, 27, 1], [27, 28, 0], [27, 28, 1], [28, 29, 0], [28, 29, 1], [29, 30, 0], [29, 30, 1], [30, 31, 0], [30, 31, 1], [31, 32, 0], [31, 32, 1], [32, 33, 0], [32, 33, 1], [33, 34, 0], [33, 34, 1], [34, 35, 0], [34, 35, 1], [35, 36, 0], [35, 36, 1], [36, 37, 0], [36, 37, 1], [37, 38, 0], [37, 38, 1], [38, 39, 0], [38, 39, 1], [39, 40, 0], [39, 40, 1], [40, 41, 0], [40, 41, 1], [41, 42, 0], [41, 42, 1], [42, 43, 0], [42, 43, 1], [43, 44, 0], [43, 44, 1], [44, 45, 0], [44, 45, 1], [45, 46, 0], [45, 46, 1], [46, 47, 0], [46, 47, 1], [47, 48, 0], [47, 48, 1], [48, 49, 0], [48, 49, 1], [49, 50, 0], [49, 50, 1], [50, 51, 0], [50, 51, 1], [51, 52, 0], [51, 52, 1], [52, 53, 0], [52, 53, 1], [53, 54, 0], [53, 54, 1], [54, 55, 0], [54, 55, 1], [55, 56, 0], [55, 56, 1]] }
    mutations:
    - { find: '    9007199254740991', replace: '    9223372036854775807' }
    violates: [paths-by-pulling, totals-add-up, saturated-when-exceeded]
  - id: check-lies
    prompt: The last label only again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 9, source: 0, edges: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 1], [2, 8, 4], [3, 8, 0], [4, 5, 0], [4, 6, 0], [5, 6, 2], [6, 7, 0], [5, 8, 0], [8, 7, 0]] }
    mutations:
    - { find: 'let g = f | e[2];', replace: 'let g = e[2];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [paths-by-pulling, path-counts-recount, path-trace-replays]
algorithm:
  paradigm: dynamic-programming
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: labelled-graph-in-range, statement: 'vertices is an integer from 1 to 200, source is one of them and edges is a list of at most 1000 triples [from, to, label], both ends in 0 to vertices − 1 and the label in 0 to 255; self-loops, repeated edges, cycles and vertices the source does not reach are allowed.' }
  oracle: paths-pulled-exactly
  properties:
  - acyclic-by-peeling
  - paths-by-pulling
  - totals-add-up
  - saturated-when-exceeded
  - order-matches-documented
  - path-counts-recount
  - path-trace-replays
  trace:
    path: events
    adapter: path-label-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs for a model of a graph as a list of labelled edges, repeated edges apart: a path's labels are the union of its edges' labels, so a flag once passed stays in every extension; the paths of each length are enumerated explicitly, and the enumeration is proved to hold exactly the paths from the source; a path of positive length to v is a path to the tail of an edge into v extended by it; and counting the walks of length k + 1 by labels equals summing, over the edges into v, the walks of length k to their tails whose labels joined with the edge's give the same union, which is the step the package carries along each edge. Not proved: that the package's depth-first order is topological, that no path on an acyclic graph is as long as its number of vertices, or anything about algorithm.rhai, the JavaScript oracle or the Rust kernel; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DagPathLabels
      title: Path labels, the reference cases stated to Lean
      statement: 'States 9007199254740991 (edges {edges}) {source} {vertices} {acyclic} {paths}'
      proof: 'accepts_sound (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'let g = f | e[2];', replace: 'let g = e[2];' }
    editViolates: paths-by-pulling
    editLabel: the paths by labels, pulled backwards exactly
    stepWord: Step
    lieViolates: [paths-by-pulling, path-trace-replays]
bounds:
  model: "entries carried: each edge out of a reached vertex carries one entry per union of labels that reaches its tail"
  best: "m on a graph whose labels are all 0 (every vertex has one entry)"
  worst: "256 · m when every union of eight flags reaches every vertex"
---

Counts the paths from a source to every vertex of a directed graph, sorted by which labels they passed.

Each edge carries a label, a set of up to eight flags written as a number from 0 to 255, and a
path's labels are the union of its edges' labels. For every vertex the answer is a short list of
[labels, paths]: how many paths from the source arrive having passed exactly those flags. A
question such as "does every path to v pass flag 1, and none of them flag 4?" is then read off
v's list without walking a single path. A plan checker asks exactly that: every route to an
effect must pass a waiting period and a quorum, and none may pass an unknown outcome.

The counts are carried forward in a topological order: when a vertex's turn comes, every edge into
it has already delivered its paths, so its list is final and it passes it on, each entry's labels
joined with the edge's. `algorithm.lean` proves why this counts every path exactly once; the
oracle recounts by pulling the paths backwards in exact arithmetic, which shares no step with the
script. A cycle the source reaches would give infinitely many paths, so the package names it
instead of counting.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 1], … 12 items] | at most 1000 items |
| `source` | integer | 0 | 0 to 199 |
| `vertices` | integer | 9 | 1 to 200 |

## Result of the reference request

| Field | Value |
|---|---|
| `acyclic` | true |
| `carried` | 15 |
| `cycle` | [] |
| `edges` | 12 |
| `edges_examined` | 12 |
| `events` | [{"event":"place","place":0,"vertex":0}, {"event":"place","place":1,"vertex":1}, {"event":"place","place":2,"vertex":2}, {"event":"place","place":3,"vertex":4}, … 21 items] |
| `order` | [0, 1, 2, 4, … 9 items] |
| `paths` | [[[0, 1]], [[0, 1]], [[0, 1]], [[0, 1]], … 9 items] |
| `reachable` | 9 |
| `saturated` | false |
| `source` | 0 |
| `total` | [1, 1, 1, 1, … 9 items] |
| `vertices` | 9 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `acyclic`, `carried`, `edges`, `edges_examined`, `reachable`, `saturated`, `source`, `vertices`
- a table of `events` (["event", "place", "vertex", "from", … 7 items])
- a chart of `order`
- a chart of `total`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-path-labels) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dag-path-labels) |
| CLI | `echo '{"edges":[[0,1,0],[1,2,0],[2,3,0],[2,4,1],[2,8,4],[3,8,0],[4,5,0],[4,6,0],[5,6,2],[6,7,0],[5,8,0],[8,7,0]],"source":0,"vertices":9}' \| just capabilities invoke algoglyph.dag-path-labels -` |
| Rhai | `dag_path_labels(#{ … })` or `invoke("algoglyph.dag-path-labels", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dag-path-labels/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dag-path-labels` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
