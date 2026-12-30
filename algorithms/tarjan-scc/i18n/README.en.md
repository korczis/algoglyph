---
# Derived by `node scripts/i18n.mjs --write` from algorithms/tarjan-scc (i18n/*.md, algorithm.rhai, contract.json), algorithms/tarjan-scc/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: tarjan-scc
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Strong components

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/tarjan-scc?file=algorithms%2Ftarjan-scc%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Split the vertices of a directed graph into its strong components, the largest sets in which every vertex reaches every other along the edges: Tarjan's single depth-first search.

## Motivation

A task waits for a second, the second for a third, and the third for the first. No order of work
exists, and a list of tasks does not show why. Strong components do: each component with more than
one task is a set that waits for itself, and everything outside such sets can be ordered. The same
question finds companies that own each other in a circle and modules that import each other.

## How it works

Each vertex gets the next discovery number when the search enters it and waits on a second stack. Its low link is the least discovery number met so far from its subtree through vertices still waiting. A vertex left with its low link equal to its own number is the root of a component, which is everything above it on the second stack and the root itself. The searches start from the vertices in increasing order and follow each vertex's edges in the order they are listed, so every edge is examined once.

`component` gives each vertex the number of its component, counted in the order they are taken off; `components` lists the members of each in increasing order. No edge leads into a component taken off later, so the numbers read backward are a topological order of the components, and `later` counts the edges that break this: 0 on every graph. `cyclic` lists the components that hold a directed cycle: those of two or more vertices, and single vertices with an edge to themselves. Each row of `events` is a vertex entered with its discovery number, a low link lowered, or a vertex taken off with its component.

### Step by step

1. Go through the vertices from 0 up and start a depth-first search at each one not yet entered.
2. On entering a vertex, give it the next discovery number, set its low link to the same number and put it on the waiting stack.
3. Follow its edges in the order they are listed. An edge to a vertex not yet entered: enter it.
4. An edge to a vertex still waiting: lower the low link to that vertex's discovery number, if it is less. An edge to a vertex already taken off: go on.
5. When a vertex has no edge left and its low link still equals its own number, it is the root of a component: take vertices off the waiting stack up to and including it.
6. Then pass the low link to the vertex the search came from, and lower that one's if it is greater.

```math
l_v \leftarrow \min(l_v, n_u), \qquad l_p \leftarrow \min(l_p, l_v)
```

An edge from v to a vertex u still waiting lowers the low link l to the discovery number n of u. A
finished v passes its low link to the vertex p the search came from.

## Assumptions

- vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 14 items]` | at most 3000 items | directed edges [from, to] |
| `vertices` | integer | `10` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `between` | integer |
| `component` | list of integers |
| `components` | [array] |
| `count` | integer |
| `cyclic` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | list of records (depth, event, value, vertex) |
| `largest` | integer |
| `later` | integer |
| `most_waiting` | integer |
| `searches` | integer |
| `vertices` | integer |

## Complexity

**O(V + E)**

Each vertex is entered once, waits once and is taken off once, and each listed edge is examined
once, so the work grows with V + E. `edges_examined` always equals the number of edges.
`most_waiting` is the greatest number of vertices that waited at once, which is what the search
needs to remember beyond its path: on a ring it is all of them.

## Learning objectives

- Pop each strong component as it completes, with one DFS, a stack and low links.
- Watch vertices wait on the component stack and take their component's colour only when the whole component is popped, as the search leaves its root, the vertex whose low link equals its own discovery time.
- See the components come out in reverse topological order, no component having an edge into one popped after it.

## Common misconceptions

- The low link is the least discovery number reachable from a vertex; it looks only at vertices still waiting, since a vertex already taken off belongs to a finished component.
- Every vertex of a component ends with the same low link; only the root's equals its own number, and the others need not agree.
- A component is a cycle; it may hold many cycles that share vertices, or be one vertex on no cycle at all.
- Two vertices joined by a path are in one component; a path back is needed as well.

## Exercises

- **another-numbering** · Start the searches from the last vertex down instead of from 0 up. The components are the same sets, and none has an edge into one taken off later, yet they carry other numbers; read which properties still hold and which speak only of the documented search.
- **look-at-finished-vertices** · Let an edge into a vertex already taken off lower the low link too. Find the vertex that then never becomes a root, and say which finished component misled it.
- **keep-it-from-the-parent** · When a vertex is finished, do not pass its low link to its parent. On a cycle only the last vertex sees the edge back; read what becomes of the ones before it.
- **check-lies** · The low link kept from the parent again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step through the trace: the ring 3, 4, 5 is taken off first, as component 0, because nothing leads out of it.
2. Add the edge `[5, 6]`. The ring 3, 4, 5 and the pair 6, 7 now reach each other and become one component.
3. Add the edge `[4, 0]` instead, and read which components merge.
4. Reorder the edges. The sets stay the same; their numbers may change.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `components-by-mutual-reachability`: two vertices share a component exactly when a breadth-first search from each reaches the other; the lists, the largest and the components that hold a cycle say the same
- `none-into-a-later-component`: no edge leads into a component taken off later, and the edges between components are counted
- `components-match-documented-search`: of the many numberings, the documented search's: searches from vertex 0 up, edges in input order; the counts equal an independent count
- `low-link-trace-replays`: the events are the documented search on this graph, step by step: each vertex entered with its number, each low link lowered, each vertex taken off with its component

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs, for a model of the two linear checks that certify an answer. It proves that when no edge leads into a component with a greater number, and inside each component one vertex reaches every other and is reached from every other, two vertices share a number exactly when each reaches the other; that two certified answers put the same vertices together; that paths between two components lead one way only, from the greater number to the smaller; that a vertex lies on a directed cycle exactly when its component has another vertex or it has an edge to itself; that every right answer numbered this way is certified, and that running the checks on a finite graph certifies its answer, which it does for every reference case. Nothing proves that algorithm.rhai runs Tarjan's search rightly, nor that the JavaScript oracle or the Rust strong_components computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Begin with a drawing and ask which vertices can get to each other and back, before naming anything.
Then ask what a single search could notice: an edge back to a vertex that is still waiting proves
that everything entered since then belongs together. The hard part is why finished vertices must be
ignored; the exercise that looks at them merges a component with one that never reaches it. Close
with the check: how to be sure of the answer without repeating the search.

## Accessibility

The picture names its state in text: how many events are shown, how many vertices wait and how many
components are finished, and each vertex says whether it is not entered, waiting with its number and
low link, or taken off with its component. Every event has a caption, so a screen reader can follow
the run step by step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[1,6],[6,7],[7,6],[7,5],[8,8],[8,0],[9,8]],"vertices":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.tarjan-scc) · [its plate](https://korczis.github.io/algoglyph/#/p/tarjan-scc) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/tarjan-scc?file=algorithms%2Ftarjan-scc%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[1,6],[6,7],[7,6],[7,5],[8,8],[8,0],[9,8]],"vertices":10}' \| just capabilities invoke algoglyph.tarjan-scc -` |
| HTTP | `POST /capabilities/algoglyph.tarjan-scc/invoke` (`just capabilities http`) |
| MCP | `algoglyph_tarjan-scc` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:4020da7c7a1e54754e0e97e08b17d5df9e1b3a6b6bc81331beb9e77132df8229` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/tarjan-scc/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a64a4d9e834df914f28e07b3deaae79846b272577eba34ceec1d6da613add837` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
