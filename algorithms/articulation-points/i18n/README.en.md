---
# Derived by `node scripts/i18n.mjs --write` from algorithms/articulation-points (i18n/*.md, algorithm.rhai, contract.json), algorithms/articulation-points/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: articulation-points
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Articulation points

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/articulation-points?file=algorithms%2Farticulation-points%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Find the vertices of an undirected graph whose removal splits their piece in two, and the biconnected blocks between them: one depth-first search with low points, from `start` and then from every vertex still unvisited.

## Motivation

Which one router, if it fails, cuts part of the network off? Which person, if they leave, is the
last link between two teams? Such a vertex is an articulation point, or cut vertex. What is left
between them are the blocks, the parts that survive the loss of any single vertex, and knowing both
says where a second connection is worth its price.

## How it works

A vertex u that is not a root separates its child v's subtree when no back edge from that subtree climbs above u, `low[v] >= disc[u]`; a root separates when it has two tree children or more. The edges stacked since the tree edge from u to v then form one biconnected block, and `block` gives each edge its block, in the order the blocks close; an edge from a vertex to itself belongs to none and has −1. `cut` holds one flag per vertex, `points` the flagged vertices; a block of one edge is a bridge, and `on_cycle` counts the cut vertices that lie in a block of two edges or more, which holds a cycle through each of its vertices. `scans` counts the edges examined.

Each row of `events` is one step: a vertex entered, an edge met that climbs to a vertex entered earlier (`back`), or a vertex finished, with `low` as known at that moment and the parent, or the vertex climbed to, as `other`. `block` is the block a finish closes, −1 for none.

### Step by step

1. Search depth first and give each vertex its entry time; its low point starts at the same number.
2. Put every edge on a second stack when it is first walked, tree edge or way back up.
3. A way back up lowers the low point to the entry time of the vertex it reaches.
4. When a vertex is finished, compare its low point with its parent's entry time. If it is not
   earlier, nothing below climbs above the parent: take the edges off the second stack down to the
   edge between them. They are one block.
5. The parent is then a cut vertex, unless it is the root. A root is one only when it has two tree
   children or more.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c \ge t_v
```

The low point l of v is the least of its own entry time t, of the entry times its ways back up reach,
and of the low points of its children c. If a child's low point is not earlier than the entry of v, the
two close a block.

## Assumptions

- vertices is an integer from 1 to 300, start is one of the vertices 0 to vertices − 1, and edges is a list of at most 600 undirected edges [from, to] between those vertices; loops and repeated edges are allowed, and a third number in an edge is not read.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 items]` | at most 600 items | undirected edges [from, to] |
| `start` | integer | `0` | from 0, to 299 | the vertex the first search starts from |
| `vertices` | integer | `10` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `block` | list of integers |
| `blocks` | integer |
| `count` | integer |
| `cut` | list of yes-or-no values |
| `events` | list of records (block, event, low, other, vertex) |
| `on_cycle` | integer |
| `points` | list of integers |
| `scans` | integer |

## Complexity

**O(V + E)**

One depth-first search finds the cut vertices and the blocks together. Every edge is examined from
both ends except the tree edges, which are not walked back, and each edge goes on the second stack
once and comes off once, so the work grows with V + E. Deleting every vertex in turn and counting
the pieces, which is how the oracle judges the answer, costs V times as much.

## Learning objectives

- Find the articulation points with one depth-first search and low points, a vertex being one exactly when some child's subtree has no back edge climbing above it.
- Read the low points off the DFS tree (the thick edges) and the back edges (the frontier colour) they are computed from.
- Count the biconnected blocks, the pieces that stay connected when any single vertex is removed, which share at most one vertex with each other, always an articulation point.

## Common misconceptions

- Lying on a cycle does not spare a vertex; one where a cycle meets a branch or another cycle is still the only way between them, and the plate counts those apart as articulation points on a cycle.
- Every end of a bridge is a cut vertex; an end with no other edge is not, since deleting it leaves the rest in one piece.

## Exercises

- **any-root-separates** · Flag a root as soon as it has one tree child instead of two. The start of the reference graph lies on a triangle and deleting it separates nothing; the oracle names it.
- **climb-above-only** · Close a block only when the subtree does not even reach the vertex itself, the rule for bridges. Vertices where cycles meet are then missed and the edges of a cycle stay without a block.
- **bridge-counted-as-cycle** · Count a block of a single edge as one that holds a cycle. On a path the middle vertex is a cut vertex and lies on no cycle, yet `on_cycle` now says 1.
- **check-lies** · The missed cut vertices again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step until the first block closes: it is the single edge 5–6.
2. Add the edge `[6, 0]`. The two triangles and the edges between them become one block, and no cut
   vertex is left there.
3. Change `start` to 3. The blocks close in another order; the cut vertices stay.
4. Make vertex 2 a leaf by removing the edges `[1, 2]` and `[2, 0]`: it separates nothing any more.
5. Run the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `cut-iff-deletion-separates`: a vertex is flagged exactly when deleting it leaves more pieces than the graph had
- `blocks-stay-joined`: two edges share a block exactly when they are chained by edges that meet at a vertex and stay joined without it; a loop has none
- `blocks-in-order-closed`: the blocks are numbered from 0 in the order the documented search closes them
- `cut-counts-recount`: the list of cut vertices, their number, the blocks, the cut vertices on a cycle and the edges examined equal an independent count
- `cut-trace-replays`: the events are the documented search step by step, each with the low point known at that moment and each block where it closes

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of a model. It proves that a vertex with at most one neighbour, loops aside, is never a cut vertex: every walk between two other vertices has a walk that avoids it. It does not connect low points to the definition, and says nothing about the blocks. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants.

## Teaching notes

The root is the trap. Every other vertex has something above it to be cut off from; the root has
not, so one tree child proves nothing and two prove everything. Let the class search a triangle from
each corner and then a path from its middle. A second question worth asking is why the comparison
here allows equality and the one for bridges does not: a cycle through the vertex saves the edge
above it, and it does not save the vertex.

## Accessibility

The picture names its state in text: how many vertices were entered and how many cut vertices were
found; each low point stands beside its vertex. Every vertex and every edge carries its state in
words as well as in colour, and every event has a caption, so a screen reader can follow the run
step by step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.articulation-points) · [its plate](https://korczis.github.io/algoglyph/#/p/articulation-points) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/articulation-points?file=algorithms%2Farticulation-points%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.articulation-points -` |
| HTTP | `POST /capabilities/algoglyph.articulation-points/invoke` (`just capabilities http`) |
| MCP | `algoglyph_articulation-points` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:f0a8cbfe04a40ac40df2b576d2901eab8e0b6744654d1347d0f364bfa639966d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/articulation-points/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:fc9598e4dd0c71a712e8a95df03c3997e1f76967e935ebb2c98291f05909f802` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
