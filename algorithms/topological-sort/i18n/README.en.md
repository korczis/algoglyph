---
# Derived by `node scripts/i18n.mjs --write` from algorithms/topological-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/topological-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: topological-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Topological sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/topological-sort?file=algorithms%2Ftopological-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Order the vertices of a directed acyclic graph so that every edge points forward: run a depth-first search from every vertex not yet visited and take the reverse of the order in which the vertices finish.

## Motivation

Build systems, package managers, spreadsheets and workflow engines share one question: given which
things depend on which, in what order can they be done? A topological order answers it: every
dependency stands before what needs it. When the dependencies go round in a circle there is no such
order, and the useful answer is the circle itself, because that is what a person has to break.

## How it works

A vertex finishes only after everything it points to, and the k-th to finish takes place n − 1 − k, so the last places fill first and the root of the last search takes place 0. Each row of `events` is one vertex entered or finished, with its depth and, on finishing, its place; the searches start from the vertices in increasing order and follow each vertex's edges in the order they are listed, so every edge is examined once. An edge to a vertex still on the search's path closes a cycle: then there is no topological order, the search stops and `cycle` lists that cycle's vertices in edge order. `backward` counts the edges that point backward in the order: 0 on every acyclic graph.

### Step by step

1. Go through the vertices from 0 up and start a depth-first search at each one not yet entered.
2. On entering a vertex, put it on the search path and follow its edges in the order they are listed.
3. An edge to a vertex not yet entered: enter it. An edge to a finished vertex: go on.
4. An edge to a vertex still on the path closes a cycle: stop and report the path from that vertex on.
5. When a vertex has no edge left, it is finished: give it the last place still free and take it off the path.

If no cycle was found, reading the places from 0 up gives the order.

## Assumptions

- vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[2,3], [0,6], [0,1], [2,0], … 15 items]` | at most 3000 items | directed edges [from, to] |
| `vertices` | integer | `13` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `acyclic` | yes or no |
| `backward` | integer |
| `cycle` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | list of records (depth, event, place, vertex) |
| `order` | list of integers |
| `place` | list of integers |
| `searches` | integer |
| `vertices` | integer |

## Complexity

**O(V + E)**

On an acyclic graph each vertex is entered and finished once and each listed edge is examined once,
so the work grows with V + E and not with the number of possible orders. `edges_examined` reports
the count: it equals the number of edges when there is no cycle, and can be smaller when a cycle
stops the search early. The run also counts its searches: one for each vertex that no earlier
search had entered.

## Learning objectives

- Put every edge pointing forward by taking the reverse postorder of a DFS.
- Watch the vertices take their place in the final order as they finish, the last places filling first, since a vertex finishes only after everything it points to.
- Find the root of the last search in place 0, with every edge running from an earlier place to a later one.

## Common misconceptions

- A graph has one topological order; most acyclic graphs have many, and which one comes out depends on the order of the searches and of the edges.
- A topological sort compares keys like any other sort; it only reads which vertices are joined, so two vertices with no path between them may stand in either order.
- Taking the vertices as the search enters them is enough; a vertex must wait until everything it points to has finished.
- On a graph with a cycle the algorithm still returns the best order it can; no order exists then, and the cycle itself is the answer.

## Exercises

- **another-valid-order** · Start the searches from the last vertex down instead of from 0 up. Every edge still points forward, so the certificate and Kahn's algorithm accept the answer, but it is another order than the documented one, found by another number of searches; read which properties say so.
- **forget-to-reverse** · Give the first vertex to finish place 0 instead of the last place, so the postorder is no longer reversed. Find an edge that points backward and say why every edge now does.
- **miss-the-cycle** · Stop the script from noticing an edge back to a vertex on its own path, and run it on a graph with a cycle. It now claims an order; Kahn's algorithm, which cannot place the vertices of the cycle, refuses it.
- **check-lies** · The order that was not reversed again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step through the trace: vertex 4 finishes first and takes place 12, the last one.
2. Add the edge `[4, 0]`. The run stops with a cycle; follow its vertices and find each edge in the list.
3. Add a self-loop such as `[5, 5]`: a cycle may be a single vertex.
4. Reorder the edges of the reference graph. The order may change, and every edge still points forward.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `forward-order-or-real-cycle`: either an order of all vertices in which every edge points forward and no cycle, or a cycle of the graph's own edges and no order
- `agrees-with-kahn`: acyclic exactly when Kahn's algorithm, a different method, leaves no vertex over; a reported cycle lies among the vertices it leaves
- `answer-matches-documented-search`: of the many valid answers, the one the documented search gives: the reverse postorder from vertex 0 up, edges in input order, or the first cycle it closes
- `counts-recount`: vertices, edges, searches, edges examined and backward edges equal an independent count
- `search-trace-replays`: the events are the documented search on this graph, step by step: every vertex entered and finished, its depth, and its place when it finishes

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs, of the two certificates the oracle checks and of Kahn's algorithm as a model. It proves that an order of all vertices in which every edge points forward rules out every directed cycle, that a closed walk of edges rules out every order, and that Kahn's algorithm on a finite graph either orders every vertex with all edges forward or leaves a non-empty set in which every vertex has a predecessor, the first exactly when the graph is acyclic. Nothing proves that algorithm.rhai computes its depth-first search rightly, nor that the JavaScript oracle or the Rust topo_order computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Ask first how to check an answer, before how to find one. An order is checked by looking at each
edge once, a cycle by following it round, and neither check needs to know how the answer was found.
Then compare two methods. Depth-first search fills the order from the end: a vertex is placed when
everything after it is placed. Kahn's algorithm fills it from the start: take a vertex with no
remaining incoming edge. When Kahn's algorithm gets stuck, every vertex left has a predecessor that
is left too; walking backward among finitely many vertices must repeat one, and that is a cycle.

## Accessibility

The picture names its state in text: how many events are shown, how many vertices are placed and
how many are on the search path, and each vertex says whether it is placed, on the path or not
entered. Every event has a caption with the vertex, its depth and its place, so a screen reader can
follow the run step by step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.topological-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/topological-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/topological-sort?file=algorithms%2Ftopological-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}' \| just capabilities invoke algoglyph.topological-sort -` |
| HTTP | `POST /capabilities/algoglyph.topological-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_topological-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:e3df8d450fdca6bb3e910379d07bea26350348cfdff001215e98eb1b4a756790` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/topological-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:cd6e757d919049c6c8c3f27cec9e7115de755223ce1d46294e73d261b232c7cb` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
