---
id: bipartite-matching
title: Bipartite matching
taxonomy: graphs/flows
status: live
engine: graph
sources:
  - id: sedgewick-aic
    ref: "Part 5: Graph Algorithms"
tags:
  - matching
  - bipartite
  - augmenting paths
complexity: "O(V E)"
interaction: 'The Vertices slider sets how many vertices the two sides hold between them. Each search looks for an alternating path from an unmatched left vertex to a free partner, and flipping that path adds one matched edge.'
related:
  - ford-fulkerson
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
    - ford-fulkerson
  objectives:
    - For each left vertex in turn, search depth-first along alternating paths, any edge to the right and the matched edge back, until a free right vertex is found, and flip the path to grow the matching by one.
    - Pair up two sides along alternating paths as a flow problem in disguise, Ford–Fulkerson on a network of unit capacities.
    - Certify the matching maximum with a vertex cover of the same size, which König's theorem guarantees in a bipartite graph.
  misconceptions:
    - That a left vertex whose search failed must be tried again once the matching has grown; a left vertex that fails once never succeeds later, so one pass over the left side is enough.
    - A matching to which no edge can be added is a largest one; it may still grow when some pairs change partners, and only the lack of an augmenting path proves that it cannot.
    - A left vertex that has found a partner may lose it again; an augmenting path gives it another partner and never leaves it alone.
  exercises:
    - id: never-ask-for-a-change
      prompt: Give up on a right vertex that has a partner instead of asking that partner to take another one, then run it and read which properties the independent oracle names. Which left vertex stays alone?
      input: { left: 2, right: 2, edges: [[0, 0], [0, 1], [1, 0]] }
      mutations:
        - { find: 'way.push([partner[r], 0]);', replace: 'continue;' }
      violates: [no-matching-is-larger, koenig-cover-as-large-as-the-matching, kuhn-searches-replay]
    - id: meet-each-only-once
      prompt: Skip a right vertex that any earlier search has met, not only this one. Why does the second left vertex now find nobody?
      input: { left: 2, right: 2, edges: [[0, 0], [0, 1], [1, 0]] }
      mutations:
        - { find: 'if seen[r] == root {', replace: 'if seen[r] != -1 {' }
      violates: [no-matching-is-larger, koenig-cover-as-large-as-the-matching, kuhn-searches-replay]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { left: 2, right: 2, edges: [[0, 0], [0, 1], [1, 0]] }
      mutations:
        - { find: 'way.push([partner[r], 0]);', replace: 'continue;' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [no-matching-is-larger, koenig-cover-as-large-as-the-matching, kuhn-searches-replay]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: edges-between-two-sides, statement: 'left and right are integers from 1 to 100, and edges is a list of at most 2,000 integer pairs [left vertex, right vertex], each numbered from 0 on its own side.' }
  oracle: bipartite-matching-reference
  properties:
  - pairs-are-edges-apart
  - no-matching-is-larger
  - koenig-cover-as-large-as-the-matching
  - kuhn-searches-replay
  trace:
    path: searches
    adapter: left-vertex-searches
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that a matching never has more edges than a vertex cover has vertices, so that the two of one size are the largest and the smallest, and checks that certificate for each reference case; nothing proves that such a cover always exists, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.BipartiteMatching
      title: Bipartite matching, the certificates of the reference cases checked by Lean
      statement: 'onLists {left} {edges} {pairs} {cover_left} {cover_right} = true'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'way.push([partner[r], 0]);', replace: 'continue;' }
    editViolates: no-matching-is-larger
    editLabel: what a taken vertex is asked
    stepWord: Left vertex
    lieViolates: [no-matching-is-larger]
claims:
  - id: maximum-matching-is-hopcroft-karps
    statement: >-
      The matching it ends with is a maximum one: on the default 40 vertices at seed 4242
      Hopcroft–Karp, written in test/flows-claims.test.ts, which grows the matching along many
      shortest alternating paths at once, finds 18 pairs, and the plate reads 18, exactly.
    readout: Maximum matching
    expect: { value: 18 }
  - id: maximum-matching-at-seed-7
    statement: >-
      On the graph seed 7 draws Hopcroft–Karp finds 19 pairs, and so does the plate, exactly.
    readout: Maximum matching
    expect: { value: 19 }
    setup:
      seed: 7
  - id: maximum-matching-on-160-vertices
    statement: >-
      On the largest graph, 160 vertices at seed 4242, Hopcroft–Karp finds 69 pairs, and so does
      the plate, exactly.
    readout: Maximum matching
    expect: { value: 69 }
    setup:
      params: { n: 160 }
  - id: maximum-matching-on-4-vertices
    statement: >-
      On the smallest graph, two vertices a side, Hopcroft–Karp finds 2 pairs, a perfect
      matching, and so does the plate, exactly.
    readout: Maximum matching
    expect: { value: 2 }
    setup:
      params: { n: 4 }
  - id: konig-cover-equals-matching
    statement: >-
      König's theorem: in a bipartite graph the smallest vertex cover is exactly as large as the
      largest matching, and the cover built from the final matching has one vertex per pair, so
      the two readouts are equal (tolerance 0); since every cover is at least as large as every
      matching, that equality certifies the matching maximum.
    readout: König vertex cover
    expect: { against: Maximum matching, tolerance: 0 }
  - id: konig-cover-equals-matching-at-seed-7
    statement: >-
      On the graph seed 7 draws the cover equals the matching as well, exactly.
    readout: König vertex cover
    expect: { against: Maximum matching, tolerance: 0 }
    setup:
      seed: 7
  - id: konig-cover-equals-matching-on-160-vertices
    statement: >-
      On 160 vertices the cover equals the matching as well, exactly.
    readout: König vertex cover
    expect: { against: Maximum matching, tolerance: 0 }
    setup:
      params: { n: 160 }
---

Pair up two sides along alternating paths, as a flow problem in disguise.

The two columns are the two sides. For each left vertex in turn, a depth-first search follows any edge to the right and the matched edge back (ringed as it goes) until it finds a free right vertex; the alternating path is then flipped, and the matching, drawn thick, grows by one.

A left vertex that fails once never succeeds later, so one pass over the left side is enough.

Every edge of a vertex cover has an endpoint in it and no two matched edges share one, so no cover is smaller than a matching. König’s theorem says that in a bipartite graph the smallest cover is exactly as large as the largest matching, and builds it from the final matching: from every free left vertex follow the alternating paths, then take the left vertices they miss and the right vertices they reach. The readouts give that cover beside the matching; when the two agree, no larger matching exists.

**Data.** The matching grows by augmenting paths from the free vertices of one side of a bipartite graph, a side the input knows for every vertex; an edge list says nothing of sides and need not have two, and on an odd cycle these paths would not find a maximum matching.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 0], [0, 1], [1, 0], [2, 1], … 11 items] | at most 2000 items |
| `left` | integer | 6 | 1 to 100 |
| `right` | integer | 6 | 1 to 100 |

## Result of the reference request

| Field | Value |
|---|---|
| `cover_left` | [2, 3, 4] |
| `cover_right` | [0, 1] |
| `edge_checks` | 30 |
| `pairs` | [[0, 1], [1, 0], [2, 2], [3, 4], [4, 3]] |
| `searches` | [{"examined":1,"left":0,"path":1,"size":1}, {"examined":3,"left":1,"path":3,"size":2}, {"examined":5,"left":2,"path":1,"size":3}, {"examined":7,"left":3,"path":1,"size":4}, {"examined":9,"left":4,"path":1,"size":5}, {"examined":5,"left":5,"path":0,"size":5}] |
| `size` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `edge_checks`, `size`
- a chart of `cover_left`
- a chart of `cover_right`
- a points of `pairs`
- a table of `searches` (["examined", "left", "path", "size"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bipartite-matching) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bipartite-matching) |
| CLI | `echo '{"edges":[[0,0],[0,1],[1,0],[2,1],[2,2],[3,2],[3,4],[4,4],[4,3],[5,0],[5,1]],"left":6,"right":6}' \| just capabilities invoke algoglyph.bipartite-matching -` |
| Rhai | `bipartite_matching(#{ … })` or `invoke("algoglyph.bipartite-matching", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bipartite-matching/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bipartite-matching` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
