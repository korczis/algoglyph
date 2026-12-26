---
id: dominator-tree
title: Dominator tree (Lengauer–Tarjan)
taxonomy: graphs/digraphs
status: live
engine: custom
sources:
  - id: lengauer-tarjan-1979
    ref: "Sections 2 to 4: semidominators, the algorithm and its simple version"
tags:
  - dominators
  - control flow
  - dfs
complexity: "O(m log n) with simple path compression"
interaction: "Tap a vertex to make it the root."
related:
  - depth-first-search
  - topological-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  objectives:
    - Say which vertices every path from the root to a vertex must pass, and name the last of them, its immediate dominator.
    - Number the vertices by a depth-first search and find each one's semidominator, from the last number down, without trying every path.
    - See why a semidominator is only a first answer, and how the last pass corrects it to the immediate dominator.
  prerequisites:
    - depth-first-search
  misconceptions:
    - The immediate dominator is the parent in the depth-first search tree; it is the parent only when no other path reaches the vertex around it.
    - The semidominator is the immediate dominator; it is one only when no path climbs above it on the way down, and the last pass corrects the others.
    - A vertex the root does not reach is dominated by every vertex, or by the root; it has no dominator at all, since no path reaches it.
    - Dominance needs every path to be tried; taking one vertex out and searching once decides it, and Lengauer and Tarjan need not even that.
  exercises:
  - id: compare-vertex-ids
    prompt: Give each vertex its own id as a semidominator instead of its number from the search, so the comparisons read ids. Find the vertex whose dominator goes wrong and say which number the comparison should have read.
    input: { vertices: 13, root: 0, edges: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12], [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9], [12, 8]] }
    mutations:
    - { find: 'f.semi.push(number[v]);', replace: 'f.semi.push(v);' }
    violates: [idom-by-removal, depth-in-the-tree, semi-by-definition, dominator-trace-replays]
  - id: skip-the-correction
    prompt: Keep each vertex's semidominator as its immediate dominator and drop the correction of the last pass. On this graph vertex 5 is reached from 1 and, around 1, from 4; read which answer the semidominator gives and which the vertices taken out give.
    input: { vertices: 6, root: 0, edges: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3], [3, 5], [1, 5]] }
    mutations:
    - { find: 'idom[w] = idom[idom[w]];', replace: 'idom[w] = semi[w];' }
    violates: [idom-by-removal, depth-in-the-tree, dominator-trace-replays]
  - id: parent-is-dominator
    prompt: When a bucket is emptied, give every vertex in it the parent as its dominator, without asking the forest for the least semidominator on the path. Find the vertex where the parent is too low.
    input: { vertices: 6, root: 0, edges: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3], [3, 5], [1, 5]] }
    mutations:
    - { find: 'idom[v] = if f.semi[u] < f.semi[v] { u } else { p };', replace: 'idom[v] = p;' }
    violates: [idom-by-removal, depth-in-the-tree, dominator-trace-replays]
  - id: check-lies
    prompt: The ids compared again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 13, root: 0, edges: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 1], [2, 4], [2, 5], [3, 6], [3, 7], [4, 12], [5, 8], [6, 9], [7, 9], [7, 10], [8, 5], [8, 11], [9, 11], [10, 9], [11, 0], [11, 9], [12, 8]] }
    mutations:
    - { find: 'f.semi.push(number[v]);', replace: 'f.semi.push(v);' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [idom-by-removal, depth-in-the-tree, semi-by-definition, dominator-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: flowgraph-in-range, statement: 'vertices is an integer from 1 to 200, root is one of them and edges is a list of at most 1000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges, cycles and vertices the root does not reach are allowed.' }
  oracle: dominance-by-removal
  properties:
  - idom-by-removal
  - depth-in-the-tree
  - search-matches-documented
  - semi-by-definition
  - dominator-counts-recount
  - dominator-trace-replays
  trace:
    path: events
    adapter: dominator-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs of dominance as its definition states it, for a model of a graph as a list of edges: the root dominates every vertex it reaches, dominance is reflexive and transitive, a vertex whose removal cuts the root off w dominates w and conversely, and a dominator of w lies on every walk to w, the depth-first search's included. Nothing proves that algorithm.rhai computes Lengauer and Tarjan's semidominators or the correction rightly, nor that the JavaScript oracle or the Rust kernel computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DominatorTree
      title: Dominator tree, the reference cases stated to Lean
      statement: 'States {vertices} (edges {edges}) {root} {idom}'
      proof: accepts_sound (by decide +kernel)
  cases: cases.json
  walk:
    edit: { find: 'idom[v] = if f.semi[u] < f.semi[v] { u } else { p };', replace: 'idom[v] = if f.semi[u] < f.semi[v] { p } else { u };' }
    editViolates: idom-by-removal
    editLabel: the immediate dominators found by taking vertices out
    stepWord: Step
    lieViolates: [idom-by-removal, depth-in-the-tree, semi-by-definition, dominator-trace-replays]
bounds:
  model: "edges examined: each edge out of a vertex the root reaches is followed once by the search"
  best: "m on every input whose vertices are all reached"
  worst: "m on every input"
---

Finds, for each vertex, the last vertex every path from the root must pass, in near-linear time.

Every path from the root to a vertex w passes some vertices: always the root and w itself, and often others. Those are w's dominators, and of the ones other than w, the last on every path is its immediate dominator. Joining each vertex to its immediate dominator gives a tree, the dominator tree, so one array answers every question of the kind "must every route to w pass d?".

Lengauer and Tarjan avoid trying paths. A depth-first search numbers the vertices; each vertex's semidominator, a first answer, is found from the last number down with a forest that remembers the best answer on each tree path; a last pass corrects the vertices whose semidominator is not yet the dominator. `algorithm.lean` proves what dominance means and why taking one vertex out decides it; the oracle judges every answer that way, by a method that shares nothing with the script.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [0, 2], [0, 3], [1, 4], … 21 items] | at most 1000 items |
| `root` | integer | 0 | 0 to 199 |
| `vertices` | integer | 13 | 1 to 200 |

## Result of the reference request

| Field | Value |
|---|---|
| `depth` | [0, 1, 1, 1, … 13 items] |
| `edges` | 21 |
| `edges_examined` | 21 |
| `events` | [{"event":"visit","number":0,"parent":-1,"vertex":0}, {"event":"visit","number":1,"parent":0,"vertex":1}, {"event":"visit","number":2,"parent":1,"vertex":4}, {"event":"visit","number":3,"parent":4,"vertex":12}, … 37 items] |
| `idom` | [-1, 0, 0, 0, … 13 items] |
| `number` | [0, 1, 8, 9, … 13 items] |
| `order` | [0, 1, 4, 12, … 13 items] |
| `parent` | [-1, 0, 0, 0, … 13 items] |
| `reachable` | 13 |
| `root` | 0 |
| `semi` | [-1, 0, 0, 0, … 13 items] |
| `vertices` | 13 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edges`, `edges_examined`, `reachable`, `root`, `vertices`
- a chart of `depth`
- a table of `events` (["event", "number", "parent", "vertex", "semi", "idom"])
- a chart of `idom`
- a chart of `number`
- a chart of `order`
- a chart of `parent`
- a chart of `semi`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dominator-tree) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/dominator-tree) |
| CLI | `echo '{"edges":[[0,1],[0,2],[0,3],[1,4],[2,1],[2,4],[2,5],[3,6],[3,7],[4,12],[5,8],[6,9],[7,9],[7,10],[8,5],[8,11],[9,11],[10,9],[11,0],[11,9],[12,8]],"root":0,"vertices":13}' \| just capabilities invoke algoglyph.dominator-tree -` |
| Rhai | `dominator_tree(#{ … })` or `invoke("algoglyph.dominator-tree", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.dominator-tree/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_dominator-tree` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
