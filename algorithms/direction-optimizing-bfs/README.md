---
id: direction-optimizing-bfs
title: Direction-optimizing BFS
taxonomy: graphs/search
status: live
engine: custom
sources:
  - id: beamer-2012
    ref: "Sections IV and V: the bottom-up step and the rule that chooses the side; Section VI.B: the values of α and β"
tags:
  - bfs
  - frontier
  - shortest paths
complexity: "O(V + E) top-down; O(V + E) for each bottom-up level at worst, which passes every vertex and looks at links into those not yet reached"
interaction: "Tap a vertex to start from it."
related:
  - breadth-first-search
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Find each vertex's distance from the source in links, one level at a time, and name the vertex a shortest path comes from.
    - Say what a level costs from each side, and see why looking for a parent is cheap once the frontier is large.
    - Follow the rule that chooses the side, and read from the counts what it saved or lost against a plain search.
  prerequisites:
    - breadth-first-search
  misconceptions:
    - The two sides may give different distances; they find the same vertices at every level and only the work differs, though a vertex may name another parent as good.
    - Bottom-up is always the cheaper side; with a small frontier most vertices look through all their links and find nothing.
    - A bottom-up vertex may stop at any neighbour already reached; only one from the frontier will do, since one reached in this very level is a link too far.
  exercises:
  - id: any-reached-neighbour
    prompt: Let a vertex looking for a parent accept any neighbour already reached, not only one from the frontier. Find the vertices whose distances go wrong and the link that misled each.
    input: { links: [[1, 2], [3, 5], [], [4], [], [6], []], source: 0, alpha: 14, beta: 24 }
    mutations:
    - { find: 'if distance[u] == level {', replace: 'if distance[u] >= 0 {' }
    violates: [fewest-links, side-by-the-rule, link-counts-recount, level-trace-replays]
  - id: count-vertices-not-links
    prompt: Turn bottom-up by the number of vertices on the frontier instead of the links out of them. The distances stay right; read which level is now found from the other side and what it costs.
    input: { links: [[1, 2], [3, 4, 5, 6, 7], [3, 4, 5, 6, 7], [], [], [], [], []], source: 0, alpha: 2, beta: 24 }
    mutations:
    - { find: 'from_frontier * input.alpha > to_unseen', replace: 'size * input.alpha > to_unseen' }
    violates: [side-by-the-rule, link-counts-recount, level-trace-replays]
  - id: keep-looking
    prompt: Drop the break, so a vertex that has found its parent looks at the rest of its links too. Read how often it is found, and what the bottom-up step loses.
    input: { links: [[1, 2, 3], [4], [4], [4], []], source: 0, alpha: 14, beta: 24 }
    mutations:
    - { find: 'break;', replace: '' }
    violates: [link-counts-recount, level-trace-replays]
  - id: check-lies
    prompt: Any reached neighbour accepted again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { links: [[1, 2], [3, 5], [], [4], [], [6], []], source: 0, alpha: 14, beta: 24 }
    mutations:
    - { find: 'if distance[u] == level {', replace: 'if distance[u] >= 0 {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [fewest-links, side-by-the-rule, link-counts-recount, level-trace-replays]
algorithm:
  paradigm: search
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: links-in-range, statement: 'links is a list of 1 to 4096 lists, one per vertex, each naming vertices from 0 to one less than the number of lists, with at most 65536 links from one vertex and 200000 in all; source is a vertex; alpha is an integer from 0 to 1000000 and beta one from 1 to 1000000; links back to the same vertex, repeated links, cycles and vertices the source does not reach are allowed.' }
  oracle: hops-by-relaxation
  properties:
  - fewest-links
  - parent-one-link-nearer
  - side-by-the-rule
  - link-counts-recount
  - level-trace-replays
  trace:
    path: events
    adapter: level-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled proofs, for a model of a graph as a list of links, that the certificate the package's check reads (the source at 0, no link that leads more than one farther, a parent one nearer for every other labelled vertex) is met only by the true distances, so it is met by one labelling at most, and that a level found top-down holds the same vertices as the level found bottom-up. Nothing proves that algorithm.rhai computes this model, nor its queue, its counters or the rule with alpha and beta, nor that the JavaScript oracle does; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.DirectionOptimizingBfs
      title: Direction-optimizing breadth-first search, the reference cases stated to Lean
      statement: 'Certified (linksOf {links}) {source} (label {distance})'
      proof: reads_sound (by decide +kernel)
  cases: cases.json
  walk:
    edit: { find: 'if distance[u] == level {', replace: 'if distance[u] >= 0 {' }
    editViolates: fewest-links
    editLabel: distances found by relaxation
    stepWord: Step
    lieViolates: [fewest-links, side-by-the-rule, link-counts-recount, level-trace-replays]
bounds:
  model: "links examined: each look at a link, from either end"
  best: "one per vertex reached at a bottom-up level whose vertices each find a parent at their first link"
  worst: "every link into the vertices not yet reached, at each bottom-up level; a deep search beside many of them may meet the runtime's limit of 200 million operations"
---

Finds how many links away from a source every vertex is, looking from whichever side costs less.

A breadth-first search works in levels: the vertices one link away, then those two away, and so on. Going top-down it follows every link out of the current level, the frontier. On a graph where a few steps reach almost everything, such as a website whose menu is on every page or a network of friends, one middle level holds most of the vertices, and nearly all its links lead back to something already seen.

Beamer, Asanović and Patterson turn that level around. Every vertex not yet reached looks through the links into it and stops at the first that comes from the frontier. When the frontier is large the first few links usually suffice, so most links are never looked at. A rule with two numbers chooses the side before each level. The distances do not depend on the choice, though a vertex may name another parent as near: `algorithm.lean` proves that both sides find the same vertices at one level, and the package reports the work of the plain search beside its own, so a graph where turning around costs more shows it.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `alpha` | integer | 14 | 0 to 1000000 |
| `beta` | integer | 24 | 1 to 1000000 |
| `links` | json | [[1, 2, 3], [0, 4, 5, 6], [0, 5, 7, 8], [0, 1, 2, 9], … 16 items] | at most 4096 items |
| `source` | integer | 0 | 0 to 4095 |

## Result of the reference request

| Field | Value |
|---|---|
| `bottom_up_levels` | 4 |
| `distance` | [0, 1, 1, 1, … 16 items] |
| `edges` | 62 |
| `edges_examined` | 27 |
| `events` | [{"distance":0,"event":"reach","parent":-1,"vertex":0}, {"distance":1,"event":"reach","parent":0,"vertex":1}, {"distance":1,"event":"reach","parent":0,"vertex":2}, {"distance":1,"event":"reach","parent":0,"vertex":3}, … 20 items] |
| `farthest` | 4 |
| `parent` | [-1, 0, 0, 0, … 16 items] |
| `reachable` | 15 |
| `source` | 0 |
| `top_down_edges` | 60 |
| `vertices` | 16 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bottom_up_levels`, `edges`, `edges_examined`, `farthest`, `reachable`, `source`, `top_down_edges`, `vertices`
- a chart of `distance`
- a table of `events` (["distance", "event", "parent", "vertex", … 9 items])
- a chart of `parent`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direction-optimizing-bfs) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/direction-optimizing-bfs) |
| CLI | `echo '{"alpha":14,"beta":24,"links":[[1,2,3],[0,4,5,6],[0,5,7,8],[0,1,2,9],[0,1,2,3,10],[0,1,2,3,4],[0,1,2,3,11],[0,1,2,3,6],[0,1,2,3,12],[0,1,2,3,13],[0,4,11],[0,6,10],[0,8,14],[0,9,12],[0,12,13],[0,14]],"source":0}' \| just capabilities invoke algoglyph.direction-optimizing-bfs -` |
| Rhai | `direction_optimizing_bfs(#{ … })` or `invoke("algoglyph.direction-optimizing-bfs", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.direction-optimizing-bfs/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_direction-optimizing-bfs` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
