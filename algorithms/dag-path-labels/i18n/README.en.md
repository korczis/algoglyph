---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dag-path-labels (i18n/*.md, algorithm.rhai, contract.json), algorithms/dag-path-labels/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dag-path-labels
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Paths of a DAG, counted by the labels they pass

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dag-path-labels?file=algorithms%2Fdag-path-labels%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Count the paths from a source to every vertex of a directed graph, sorted by which labels each path passed. Each edge carries a label: a set of up to eight flags, written as a number from 0 to 255. A path's labels are the union of its edges' labels, so for every vertex the answer is a short list of [labels, paths]: how many paths from the source arrive having passed exactly those flags. Asking "does every path to v pass flag 1?" is then asking whether every entry of v's list has bit 1.

## Motivation

A plan checker must know that every route to an effect passes a waiting period and a quorum, and
that none passes an outcome nobody could judge. A build system asks which of its paths to a target
cross an untrusted step; a protocol review asks how many of the ways to a state skip an
authentication. Each is a question about all the paths of a graph and about which marks they pass.
Walking the paths one by one is hopeless, since their number grows exponentially; counting them by
their labels, one vertex at a time, answers every such question with one short list per vertex.

## How it works

A depth-first search from the source, following each vertex's edges in the order they are listed, gives the vertices the source reaches in topological order (the reverse of the order in which they finish). An edge back to a vertex still on the search's path closes a cycle: then a vertex can be reached by infinitely many paths, nothing is counted and `cycle` lists the cycle's vertices in edge order. Otherwise every vertex, in that order, carries its list along each edge out of it: each entry's labels joined with the edge's label, its paths added to the entry of the same labels at the far end. The source starts with one path, the empty one, with no labels. A count stops at 2^53 − 1, the largest whole number a JavaScript reader is sure to keep exactly, and `saturated` says that some true count is larger. Vertices the source does not reach have an empty list. Each row of `events` is one vertex placed in the order or one edge carrying a list.

### Step by step

1. Search depth-first from the source, following each vertex's edges in the order they are listed. An edge back to a vertex still on the search's path closes a cycle: name it and stop, since infinitely many paths would follow.
2. Take the vertices in the reverse of the order in which they finish: a topological order of everything the source reaches.
3. Give the source one path, the empty one, with no labels.
4. In that order, carry each vertex's list along every edge out of it: each entry's labels joined with the edge's label, its count added to the entry of the same labels at the far end.
5. Stop a count at 2^53 − 1 and say so, so that a JavaScript reader receives every number exactly.

A vertex's list is final when its turn comes, since every edge into it starts at a vertex placed earlier.

```math
c_v[S \cup \{l\}] \leftarrow c_v[S \cup \{l\}] + c_u[S]
```

Over the edge from u to v with the label l, the count c of the paths with the labels S goes to the entry
with l joined to them.

## Assumptions

- vertices is an integer from 1 to 200, source is one of them and edges is a list of at most 1000 triples [from, to, label], both ends in 0 to vertices − 1 and the label in 0 to 255; self-loops, repeated edges, cycles and vertices the source does not reach are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1,0], [1,2,0], [2,3,0], [2,4,1], … 12 items]` | at most 1000 items | directed edges [from, to, label], the label 0 to 255 |
| `source` | integer | `0` | from 0, to 199 | where every path starts |
| `vertices` | integer | `9` | from 1, to 200 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `acyclic` | yes or no |
| `carried` | integer |
| `cycle` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | [undefined] |
| `order` | list of integers |
| `paths` | [array] |
| `reachable` | integer |
| `saturated` | yes or no |
| `source` | integer |
| `total` | list of integers |
| `vertices` | integer |

## Complexity

**O(n + m · 2^b), b ≤ 8 label bits**

The search follows each edge out of a reached vertex once, so `edges_examined` equals the edges
whose start the source reaches. Each of those edges then carries one entry per union of labels
present at its tail, which `carried` counts: m when every label is 0, and at most 256 · m with
eight flags. The table of counts takes 256 numbers per reached vertex. The number of paths can
grow like 2^n, but the work does not: it never depends on how many paths there are.

## Learning objectives

- Say what a path's labels are (the union of its edges' labels) and read, for a vertex, how many paths arrive with each union.
- Carry the counts along every edge in a topological order, and explain why each path is then counted exactly once.
- Decide a question of the kind "does every path to v pass label 1?" from v's list alone, and see why a reached cycle makes the counts infinite.

## Common misconceptions

- A vertex can be processed as soon as one edge reaches it; it must wait until every edge into it has carried its count, which a topological order guarantees.
- A path's labels are the labels of its last edge; they are the union over all its edges, so a flag passed once stays passed.
- Two edges with the same ends are one path; each edge is its own path, and with different labels they land in different entries.
- A cycle anywhere makes counting impossible; only a cycle the source reaches does, and one it does not reach changes nothing.

## Exercises

- **last-label-only** · Join each path's labels by taking only the edge's label instead of the union. Find the vertex of the reference graph whose list changes and say which path forgot a flag.
- **in-listed-order** · Carry the counts in the order the vertices are numbered instead of the topological order. On this graph vertex 2 is reached through 3; find the paths that are lost because 2 carried its count before 3 had sent it.
- **forget-the-cap** · Raise the cap to the largest whole number Rhai holds, so the counts no longer stop at 2^53 − 1. Run the case saturating and read what a JavaScript reader receives for the last vertex, and why the oracle refuses it.
- **check-lies** · The last label only again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step through the trace: the vertices are placed first, then each edge carries its tail's list.
2. Read the list of vertex 7. Which of its paths passed flag 1 and flag 2, and how many passed flag 4?
3. Remove the edge `[2, 8, 4]` and run again: every path to 7 now passes no flag 4. Decide from the list alone whether every path to 7 passes flag 1.
4. Run the case `saturating`: 2^56 paths reach the last vertex, and the count stops at 2^53 − 1.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `acyclic-by-peeling`: acyclic is true exactly when no cycle is reached from the source, decided by peeling the reached vertices; a cycle reported is made of edges of the graph and reached
- `paths-by-pulling`: each vertex's list holds, for every union of labels, the number of paths from the source with exactly that union, as the exact count pulled backwards gives it (capped at 2^53 − 1); empty where the source does not reach or a cycle is
- `totals-add-up`: total is each vertex's number of paths from the source whatever their labels, exact and capped at 2^53 − 1
- `saturated-when-exceeded`: saturated is true exactly when some vertex has more than 2^53 − 1 paths with one union of labels
- `order-matches-documented`: order is the reverse of the order in which the depth-first search from the source finishes, each vertex's edges in input order; empty when a cycle is reached
- `path-counts-recount`: vertices, edges, source, vertices reached, edges examined and entries carried equal an independent count
- `path-trace-replays`: the events are the run step by step: every reached vertex placed in order, then each edge out of a placed vertex carrying its list, in that order

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs for a model of a graph as a list of labelled edges, repeated edges apart: a path's labels are the union of its edges' labels, so a flag once passed stays in every extension; the paths of each length are enumerated explicitly, and the enumeration is proved to hold exactly the paths from the source; a path of positive length to v is a path to the tail of an edge into v extended by it; and counting the walks of length k + 1 by labels equals summing, over the edges into v, the walks of length k to their tails whose labels joined with the edge's give the same union, which is the step the package carries along each edge. Not proved: that the package's depth-first order is topological, that no path on an acyclic graph is as long as its number of vertices, or anything about algorithm.rhai, the JavaScript oracle or the Rust kernel; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Start with a small graph and a pencil: list every path from the source to a vertex and write down
which flags each passed. Then show that the list at a vertex is exactly the lists of its incoming
edges' tails, each shifted by the edge's label: nothing else can arrive there, since a path to v
ends with an edge into v. That is why the order matters; a vertex can only pass on its list once
every edge into it has delivered, and a topological order is the order in which that is true. A
cycle breaks the argument, because a vertex on it would wait for itself, and indeed it has
infinitely many paths.

## Accessibility

The picture names its state in text: how many steps are shown, how many vertices are placed, and
each vertex's number of paths. Every step has a caption with the vertex placed, or the edge that
carried a list and how many entries it carried, so a screen reader can follow the run step by
step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1,0],[1,2,0],[2,3,0],[2,4,1],[2,8,4],[3,8,0],[4,5,0],[4,6,0],[5,6,2],[6,7,0],[5,8,0],[8,7,0]],"source":0,"vertices":9}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-path-labels) · [its plate](https://korczis.github.io/algoglyph/#/p/dag-path-labels) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dag-path-labels?file=algorithms%2Fdag-path-labels%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1,0],[1,2,0],[2,3,0],[2,4,1],[2,8,4],[3,8,0],[4,5,0],[4,6,0],[5,6,2],[6,7,0],[5,8,0],[8,7,0]],"source":0,"vertices":9}' \| just capabilities invoke algoglyph.dag-path-labels -` |
| HTTP | `POST /capabilities/algoglyph.dag-path-labels/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dag-path-labels` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:a1f1dced060eafc5209d1bf22fea25abaf91dcd8d204cd208d7a73846a6080fa` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dag-path-labels/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:bd5f8ef8deb33dd86c111ef2561f546650c0d91a902ec0cae239571dec0b04b0` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
