---
# Derived by `node scripts/i18n.mjs --write` from algorithms/euler-tour (i18n/*.md, algorithm.rhai, contract.json), algorithms/euler-tour/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: euler-tour
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Euler tour

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/euler-tour?file=algorithms%2Feuler-tour%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Walk every edge of an undirected graph exactly once, by Hierholzer's algorithm with a stack: from `start`, follow unused edges until stuck, which with every degree even happens only back at the start of the current cycle; then back up, emitting vertices, and each back-up splices the next cycle into the tour.

## Motivation

Can every bridge of Königsberg be crossed once in a single walk? Leonhard Euler answered in 1736 by
counting: a walk that passes through a place uses two of its bridges, so at most two places may have
an odd number. Carl Hierholzer later showed how to find the walk when one exists. The same question
is asked today of street sweepers, plotters and the pieces of a genome.

## How it works

Each vertex's edges are tried in the order they are listed, and every edge is walked once and emitted once. `tour` lists the vertices and `edges` the edge indices between them, from the start. When every degree is even and every edge is in the start's piece, the tour is closed and uses every edge. With odd degrees there is no closed tour: the walk is one trail, an Euler path, only from one of exactly two odd vertices, and `trail` says whether each edge joins the two vertices around it. `odd` counts the vertices of odd degree, `scans` the edges examined. `steps` tells the walk: each edge walked with the vertex it leads to, each vertex emitted with the edge that had led to it (−1 for the start), and how many vertices the stack then holds.

### Step by step

1. Put the start on a stack.
2. Look at the vertex on top. If it has an unused edge, walk it, mark it used and put the vertex at its other end on the stack.
3. If it has none, take it off the stack and emit it with the edge that led to it.
4. Repeat until the stack is empty, then read what was emitted from its end.

Backing up is what joins the cycles: a vertex with edges left starts a new cycle, which is emitted before the walk that led to that vertex.

## Assumptions

- vertices is an integer from 1 to 200, start one of the vertices 0 to vertices - 1, and edges holds up to 2,000 undirected edges [from, to] between them, a third number in an edge being ignored.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 items]` | at most 2000 items | undirected edges [from, to] |
| `start` | integer | `0` | from 0, to 199 | the vertex the tour starts from |
| `vertices` | integer | `7` | from 1, to 200 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `closed` | yes or no |
| `covers` | yes or no |
| `edges` | list of integers |
| `odd` | integer |
| `scans` | integer |
| `steps` | list of records (depth, edge, event, vertex) |
| `tour` | list of integers |
| `trail` | yes or no |

## Complexity

**O(V + E)**

Each vertex reads its list of edges once, from a pointer that never moves back, and an edge stands in
the lists of both its ends. So an edge is examined twice, a loop once, and the work grows with the
number of edges, not with the number of possible tours. The stack holds at most one vertex more than
there are edges.

## Learning objectives

- Build a walk that uses every edge exactly once by splicing cycles, with a stack of the vertices walked.
- Check the input's condition, a connected graph whose degrees are all even, which is exactly when a closed Euler tour exists. The midpoints are why the Graph readout can show more vertices than the control asks for.
- Watch the walk get stuck only where its current cycle began, back up emitting vertices, and walk and splice in a new cycle wherever a vertex still has unused edges.

## Common misconceptions

- A walk that gets stuck has not failed; with every degree even it can only get stuck where its current cycle began, and the edges it has not used are spliced in as further cycles as it backs up.

## Exercises

- **forget-the-used-mark** · Stop marking edges as used, then run it and read which properties the independent oracle names.
- **emit-in-list-order** · Sort the emitted edges instead of reversing them. Every edge is still there once; which properties refuse the tour?
- **check-lies** · The used mark forgotten again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/euler-tour) and run the request
below, two triangles that share vertex 2. In `steps`, find the first `emit` and see that the walk is
back at the start with edges left over; the second triangle is walked only after that. Then remove
the last edge: two degrees become odd, neither at the start, and `trail` turns false.

```json input
{"vertices":5,"start":0,"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2]]}
```

## What the independent oracle checks

- `each-edge-of-the-piece-once`: every edge that can be reached from the start is walked once, and no other
- `trail-exactly-when-possible`: the tour is one unbroken trail exactly when the degrees allow one from the start, and closed when none is odd
- `tour-ends-described`: closed says whether the tour ends where it began, covers whether it has every edge of the graph
- `degrees-and-scans-counted`: odd counts the vertices of odd degree, and scans two looks at each edge of the piece, one at a loop
- `tour-trace-replays`: the trace walks unused edges from the top of its stack, backs up only when none is left, and emits the tour from its end

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that the degrees of a graph add up to twice its edges and that the number of odd vertices is even, and states the number of odd vertices of each reference case to Lean; no theorem says that the walk closes or covers the start's piece, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Begin with the count of odd vertices, before any algorithm: learners can decide by hand whether a
drawing can be traced without lifting the pen. The first broken exercise walks edges twice, the
second emits every edge once but in the wrong order, so only the joints of the tour give it away. A
graph has many right tours, so the oracle compares none of them; it checks what each must satisfy.

## Accessibility

The trace is a table with one row per step: the word `walk` or `emit`, the vertex, the edge and the
number of vertices on the stack. Nothing is said by colour alone. The plate gives the tour, the odd
vertices and the edges examined as text, and a vertex can be chosen as the start. The Step slider
moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2],[4,5],[5,6],[6,4]],"start":0,"vertices":7}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euler-tour) · [its plate](https://korczis.github.io/algoglyph/#/p/euler-tour) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/euler-tour?file=algorithms%2Feuler-tour%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2],[4,5],[5,6],[6,4]],"start":0,"vertices":7}' \| just capabilities invoke algoglyph.euler-tour -` |
| HTTP | `POST /capabilities/algoglyph.euler-tour/invoke` (`just capabilities http`) |
| MCP | `algoglyph_euler-tour` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:6ee461be3ebcfdead5b757ac048620c22f14fa4d1f4dab7015f88e3157bc86c3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/euler-tour/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:e6f994d53520737befa56d0d508ccda4e8a7b0919fa3284e55a45699ad3899ce` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
