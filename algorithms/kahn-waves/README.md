---
id: kahn-waves
title: Kahn's algorithm and parallel waves
taxonomy: systems/scheduling
status: live
engine: graph
sources:
  - id: kahn-1962-topological-sorting
    ref: "The algorithm: list the vertices without predecessors, take each away with its edges, repeat"
  - id: practice-systems
tags:
  - topological sort
  - waves
  - parallelism
motivation: Coordinating many workers and machines without a shared clock depends on it, and so does every plan of work that asks what can start now and what waits for itself.
complexity: "O(V + E)"
interaction: 'The Input menu picks the graph and the Vertices slider its size. Every vertex with no incoming edge left is removed at once, and each wave gets its own colour.'
related:
  - topological-sort
  - sugiyama-layout
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Remove every vertex without incoming edges at once, so each round is a wave whose tasks can run in parallel.
    - Read the width of each wave as the most tasks that could run at once if every task took one step.
    - Relate the number of waves to the dependencies, one more than the number of edges on the longest dependency chain.
  prerequisites:
    - topological-sort
  misconceptions:
    - A vertex can start when the first of its dependencies is done; it waits for the last, so the longest way to it decides, not the shortest.
    - Every plan of this kind needs as many workers as its widest wave; that many finish it soonest, and fewer finish it later but just as rightly.
    - Only the vertices on a cycle can never be done; everything behind the cycle waits for it too.
    - A dependency listed twice holds its vertex back twice as long; both copies go at once, when what they come from is taken.
  exercises:
  - id: free-by-the-first
    prompt: Free a vertex as soon as the first of its incoming edges is gone. Find the vertex that now runs beside something it depends on, and say which edge the oracle names.
    input: { vertices: 10, edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7], [0, 7], [8, 5]] }
    mutations:
    - { find: "if waits[v] == 0 {\n                    wave", replace: "if wave[v] == -1 {\n                    wave" }
    violates: [wave-is-the-longest-chain, nothing-waits-in-its-wave, wave-trace-replays]
  - id: skip-a-wave
    prompt: Put every freed vertex in a wave two later instead of the next. The order still respects every dependency; read which property says that something waits for nothing.
    input: { vertices: 10, edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7], [0, 7], [8, 5]] }
    mutations:
    - { find: 'wave[v] = w + 1;', replace: 'wave[v] = w + 2;' }
    violates: [wave-is-the-longest-chain, nothing-waits-in-its-wave]
  - id: any-cycle
    prompt: On a graph with a cycle, name the cycle from the other end, each vertex followed by what it waits for. Read why the oracle refuses it although the vertices are the right ones.
    input: { vertices: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [0, 5]] }
    mutations:
    - { find: "while i > at[v] {\n            cycle.push(walked[i]);\n            i -= 1;", replace: "i = at[v] + 1;\n        while i < walked.len() {\n            cycle.push(walked[i]);\n            i += 1;" }
    violates: [wave-is-the-longest-chain, cycle-matches-documented-walk]
  - id: check-lies
    prompt: The first incoming edge frees again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.
    input: { vertices: 10, edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7], [0, 7], [8, 5]] }
    mutations:
    - { find: "if waits[v] == 0 {\n                    wave", replace: "if wave[v] == -1 {\n                    wave" }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [wave-is-the-longest-chain, nothing-waits-in-its-wave, wave-trace-replays]
algorithm:
  paradigm: greedy
  properties: { deterministic: true }
  limitations:
  - "A wave says what may run together, not how long it takes: with tasks of different lengths the critical path decides, and with too few workers a wave runs in parts."
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: digraph-in-range, statement: 'vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.' }
  oracle: longest-dependency-chain
  properties:
  - wave-is-the-longest-chain
  - nothing-waits-in-its-wave
  - cycle-matches-documented-walk
  - wave-trace-replays
  trace:
    path: events
    adapter: wave-events
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: "Lean maturity: compiled property proofs, for a model of the three facts about the edges that certify an answer. It proves that when whatever leads into a removed vertex was removed in an earlier wave, something leads into a vertex past the first wave from the wave just before, and something never removed leads into every vertex never removed, then the wave of a vertex is the number of edges on the longest chain that ends at it; that no schedule does a vertex earlier than its wave; that no chain joins two vertices of one wave; that no removed vertex lies on a directed cycle; that a vertex is left exactly when chains of every length end at it; and that two certified answers are the same. It also certifies the waves of every reference case, which makes each the only certified answer for its graph. Nothing proves that algorithm.rhai counts its incoming edges rightly, that the vertices left of a finite graph hold a cycle, nor that the JavaScript oracle or the Rust waves computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants."
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.KahnWaves
      title: Kahn's waves, the reference cases stated to Lean
      statement: "Certified (edgesOf {vertices} {edges}) (waveOf {vertices} {waves})"
      proof: certified_of_checks (by decide)
  cases: cases.json
  walk:
    edit: { find: 'wave[v] = w + 1;', replace: 'wave[v] = w + 2;' }
    editViolates: nothing-waits-in-its-wave
    editLabel: every vertex right after what it waits for
    stepWord: Event
    lieViolates: [wave-is-the-longest-chain, nothing-waits-in-its-wave]
bounds:
  model: "edges examined: each edge out of a removed vertex is taken away once"
  best: "none when no vertex is without an incoming edge"
  worst: "m on every acyclic graph"
data:
  - id: edges
    title: Your edges (from, to, weight)
    kind: table
    accepts: [csv, json]
    columns:
      - { key: from, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: to, unit: id, min: -1.0e12, max: 1.0e12 }
      - { key: weight, unit: '1', min: -1.0e12, max: 1.0e12 }
    rows: { min: 1, max: 3000 }
    bytes: 131072
    replaces: shape
    ignores: [n]
    url_bytes: 1800
    note: 'Each row is an edge from its from vertex to its to vertex, which depends on it. Vertices are your distinct ids, numbered from 0 in ascending order of id, at most 300 of them; edges to ids past the first 300 are left out and the Input readout says how many. The weight column is read but not used: this algorithm looks only at which vertices are joined. A vertex on a directed cycle, or behind one, never loses its last incoming edge and is never removed: the Not a DAG readout then says how many are left, A cycle names one directed cycle by its vertex numbers, and the waves and the longest chain count only the vertices removed. Your graph is laid out by a force layout from a circle in id order, the same picture wherever the link is opened.'
claims:
  - id: waves-are-the-longest-chain
    statement: >-
      The number of waves is one more than the number of edges on the longest dependency chain,
      that is the number of vertices on it: the waves equal the longest chain counted in
      vertices, exactly.
    readout: Waves
    expect: { against: Longest dependency chain, tolerance: 0 }
---

Remove every vertex without incoming edges at once: each round is a wave that can run in parallel.

Ringed vertices are the current wave, filled ones removed, and every wave has a colour of its own. The chart’s frontier line is the width of each wave, the most that could run at once if every task took one step.

The number of waves is one more than the number of edges on the longest dependency chain.

A vertex on a directed cycle, or behind one, is never freed. The package lists those vertices and names one cycle, because the cycle is what a person has to break before the plan can go on.

An answer can be checked by looking at each edge once: whatever leads into a vertex is in an earlier wave, and something leads into it from the wave just before. `algorithm.lean` proves, for a model, that these facts make every wave the longest chain, and that no schedule can do anything earlier. The Rust kernel has a second function, `order_by`, which takes one vertex at a time, always the best-ranked of those that are free.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `edges` | json | [[0, 2], [1, 2], [1, 3], [2, 4], … 12 items] | at most 3000 items |
| `vertices` | integer | 10 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `acyclic` | true |
| `count` | 4 |
| `cycle` | [] |
| `edges` | 12 |
| `edges_examined` | 12 |
| `events` | [{"event":"free","vertex":0,"wave":0}, {"event":"free","vertex":1,"wave":0}, {"event":"free","vertex":8,"wave":0}, {"event":"free","vertex":9,"wave":0}, … 20 items] |
| `left` | [] |
| `removed` | 10 |
| `vertices` | 10 |
| `wave` | [0, 0, 1, 1, … 10 items] |
| `waves` | [[0, 1, 8, 9], [2, 3, 6], [4, 5], [7]] |
| `widest` | 4 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `acyclic`, `count`, `edges`, `edges_examined`, `removed`, `vertices`, `widest`
- a table of `events` (["event", "vertex", "wave"])
- a chart of `wave`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kahn-waves) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/kahn-waves) |
| CLI | `echo '{"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[0,6],[4,7],[5,7],[6,7],[0,7],[8,5]],"vertices":10}' \| just capabilities invoke algoglyph.kahn-waves -` |
| Rhai | `kahn_waves(#{ … })` or `invoke("algoglyph.kahn-waves", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.kahn-waves/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_kahn-waves` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
