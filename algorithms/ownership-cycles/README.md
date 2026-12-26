---
id: ownership-cycles
title: Circular ownership by DFS colouring
taxonomy: graphs/connectivity
status: live
engine: graph
sources:
  - id: practice-investigation
tags:
  - cycles
  - ownership
  - dfs colouring
motivation: Link analysis in investigations and due diligence leans on it.
complexity: "O(V + E)"
interaction: "On the ownership input the Cross-holdings slider sets how many companies hold a stake in one of their owners (none at 0, an acyclic input); the input select changes the graph, or load your own holdings."
related:
  - tarjan-scc
  - topological-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Colour the vertices white, grey and black as the depth-first search meets, enters and finishes them, an edge that reaches a grey vertex closing a cycle of companies owning each other.
    - Read each cycle off the stack when its closing edge is met, and see every vertex on a found cycle marked at the end.
    - Compare the ownership input, whose cross-holdings plant cycles, with the layered DAG input, which has none and reads acyclic.
  prerequisites:
    - depth-first-search
  misconceptions:
    - DFS colouring does not list every cycle of the graph; it reports one cycle per back edge, so cycles that overlap can hide behind one report, and only the strong components group every company that lies on any cycle.
    - A company met a second time closes a cycle; only a grey one does, for a black one is finished and is merely held by two owners.
    - One search from the first company is enough; a cycle that no path from it reaches is found only because every white company starts a search.
  exercises:
    - id: cycles-through-the-root-only
      prompt: Let a grey company close a cycle only when the search started there, then run it and read which properties the independent oracle names. Which rings are missed?
      input: { vertices: 4, edges: [[0, 1], [1, 2], [2, 1], [2, 3]] }
      mutations:
        - { find: '} else if colour[v] == 1 {', replace: '} else if colour[v] == 1 && v == root {' }
      violates: [verdict-by-reachability, holdings-trace-replays]
    - id: first-company-only
      prompt: Search from the first company and no other. Which company of this request is never met?
      input: { vertices: 3, edges: [[1, 2], [2, 1]] }
      mutations:
        - { find: 'for root in 0..n {', replace: 'for root in 0..1 {' }
      violates: [verdict-by-reachability, holdings-trace-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { vertices: 4, edges: [[0, 1], [1, 2], [2, 1], [2, 3]] }
      mutations:
        - { find: '} else if colour[v] == 1 {', replace: '} else if colour[v] == 1 && v == root {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [verdict-by-reachability, holdings-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: holdings-between-companies, statement: 'vertices is 1 to 240, and edges holds at most 2,400 pairs [owner, owned] of companies from 0 to vertices − 1, each with or without a share.' }
  oracle: ownership-cycles-reference
  properties:
  - verdict-by-reachability
  - cycles-are-closed-walks
  - holdings-trace-replays
  trace:
    path: steps
    adapter: holdings-examined
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that a ranking rising along every holding and a reported cycle exclude each other, and states for each reference case the verdict of its own peeling and that the cycles listed are chains of holdings; that the search finds a cycle whenever one exists is not proved, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: OwnershipCycles
      title: Ownership cycles, the verdicts and cycles of the reference cases stated to Lean
      statement: 'acyclic {vertices} (List.map edgeOf {edges}) = {acyclic} ∧ ∀ c ∈ {cycles}, Chain (List.map edgeOf {edges}) (c ++ c.take 1)'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: '} else if colour[v] == 1 {', replace: '} else if colour[v] == 1 && v == root {' }
    editViolates: verdict-by-reachability
    editLabel: when a grey company closes a cycle
    stepWord: Holding
    lieViolates: [verdict-by-reachability]
algorithm:
  paradigm: search
bounds:
  model: "edges examined: each vertex scans its out-edges once"
  best: "m on every input"
  worst: "m on every input"
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 1000 }
    bytes: 131072
    replaces: shape
    ignores: [n, crossHoldings]
    url_bytes: 1800
    note: 'Each row is a holding of the from company in the to company. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 240 of them; edges to ids past the first 240 are left out and the Input readout says how many. The weight column is read but not used: a ring of holdings is circular whatever the shares. A company holding itself is a cycle of one. Cycles closed counts the back edges of one depth-first search in id order: each closes a different cycle, though a graph may have more cycles than that, and Verdict says acyclic exactly when there are none. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: every-out-edge-once
    statement: >-
      Each vertex is entered once and scans each of its out-edges once, so the edges examined equal
      the Graph readout's edges on the ownership input at both seeds listed, with no tolerance.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: every-out-edge-once-on-the-digraph
    statement: >-
      On the digraph, with its two-way pairs, every out-edge is still examined once: the edges
      examined equal the Graph readout's edges at both seeds listed, with no tolerance.
    readout: Edges examined
    expect: { against: Graph, against_number: 2, tolerance: 0 }
    setup:
      params: { shape: digraph }
      seeds: [4242, 7]
  - id: every-vertex-finished
    statement: >-
      The search restarts from every vertex still white, so every vertex ends black: Black
      (finished) reads n of n at both seeds listed, its first number minus its second 0, with no
      tolerance.
    readout: Black (finished)
    expect: { against: Black (finished), against_number: 2, tolerance: 0 }
    setup:
      seeds: [4242, 7]
  - id: the-dag-is-acyclic
    statement: >-
      Kahn's peeling in algorithms/ownership-cycles/tests/ownership-cycles-claims.test.ts removes every vertex of the layered
      DAG input at both seeds listed, so it has no cycle and no edge reaches a grey vertex: 0
      cycles closed, exactly.
    readout: Cycles closed
    expect: { value: 0 }
    setup:
      params: { shape: dag }
      seeds: [4242, 7]
  - id: no-cross-holdings-no-cycle
    statement: >-
      At 0 cross-holdings no company holds a stake in one of its owners, and Kahn's peeling removes
      every company at both seeds listed: 0 cycles closed, exactly.
    readout: Cycles closed
    expect: { value: 0 }
    setup:
      params: { crossHoldings: 0 }
      seeds: [4242, 7]
  - id: cycles-closed-on-ownership
    statement: >-
      Each strong component with two or more companies holds at least one back edge, the edge into
      its first-entered company from inside it, and every back edge lies inside one, beside the
      component's |C| − 1 tree edges: the cycles closed lie between the count of such components and
      Σ (m_C − |C| + 1). The classes of mutual reachability in the test give 5 and 5 on the default
      ownership input, so 5, exactly.
    readout: Cycles closed
    expect: { value: 5 }
  - id: cycles-closed-at-twelve-cross-holdings
    statement: >-
      At 12 cross-holdings per 12 companies the same bounds are 3 and 68, by the test's classes of
      mutual reachability, hard bounds.
    readout: Cycles closed
    expect: { range: [3, 68] }
    setup:
      params: { crossHoldings: 12 }
  - id: cycles-closed-on-the-digraph
    statement: >-
      On the digraph the bounds are 5 and 75, by the test's classes of mutual reachability, hard
      bounds.
    readout: Cycles closed
    expect: { range: [5, 75] }
    setup:
      params: { shape: digraph }
  - id: companies-on-a-found-cycle-on-ownership
    statement: >-
      Every company on a found cycle lies in a strong component of two or more, and each such
      component's back edge closes a cycle of at least two of its companies: the companies marked
      lie between twice the count of those components and their size, 10 and 12 on the default
      ownership input by the test's classes of mutual reachability, hard bounds.
    readout: On a cycle found
    expect: { range: [10, 12] }
  - id: companies-on-a-found-cycle-on-the-digraph
    statement: >-
      On the digraph the same bounds are 10 and 59 by the test's classes of mutual reachability,
      hard bounds.
    readout: On a cycle found
    expect: { range: [10, 59] }
    setup:
      params: { shape: digraph }
---

White, grey and black vertices: a grey vertex met again closes a cycle of companies owning each other.

Ringed vertices are grey (on the DFS stack), filled ones black (finished). When an edge reaches a grey vertex, the cycle it closes is read off the stack and drawn in the foreground colour, and at the end every vertex on a found cycle is marked. The ownership input plants cross-holdings, a company holding a stake in one of its own indirect owners, so cycles appear; the layered DAG input has none and the verdict reads acyclic, as does the ownership input with its cross-holdings control at 0.

DFS reports one cycle per back edge, not every cycle of the graph: cycles that overlap can hide behind one report. The strong components group every company that lies on any cycle with all the others it is entangled with.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 1], [1, 2], [2, 3], [3, 1], … 10 items] | at most 2400 items |
| `vertices` | integer | 8 | 1 to 240 |

## Result of the reference request

| Field | Value |
|---|---|
| `acyclic` | false |
| `count` | 2 |
| `cycles` | [[1, 2, 3], [4, 5, 6]] |
| `edges` | [[1, 2, 3], [5, 6, 7]] |
| `on_cycle` | [1, 2, 3, 4, 5, 6] |
| `scans` | 10 |
| `steps` | [{"colour":"white","from":0,"holding":0,"to":1}, {"colour":"white","from":1,"holding":1,"to":2}, {"colour":"white","from":2,"holding":2,"to":3}, {"colour":"grey","from":3,"holding":3,"to":1}, … 10 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `acyclic`, `count`, `scans`
- a grid of `cycles`
- a grid of `edges`
- a chart of `on_cycle`
- a table of `steps` (["colour", "from", "holding", "to"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ownership-cycles) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/ownership-cycles) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,3],[3,1],[2,4],[4,5],[5,6],[6,4],[6,7],[0,7]],"vertices":8}' \| just capabilities invoke algoglyph.ownership-cycles -` |
| Rhai | `ownership_cycles(#{ … })` or `invoke("algoglyph.ownership-cycles", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.ownership-cycles/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_ownership-cycles` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
