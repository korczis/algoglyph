---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dominator-tree (i18n/*.md, algorithm.rhai, contract.json), algorithms/dominator-tree/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dominator-tree
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dominator tree (Lengauer–Tarjan)

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dominator-tree?file=algorithms%2Fdominator-tree%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

In a directed graph with a root, a vertex d dominates a vertex w when every path from the root to w passes d. Of the vertices that dominate w and are not w itself, one is dominated by all the others: the immediate dominator, idom(w). The edges idom(w) → w form a tree, the dominator tree.

## Motivation

A compiler asks which instructions run before a given one on every path through a function; a
security review asks which checks every request must pass before it reaches a file; a release
plan asks which approvals no route to an effect can skip. Each is the same question about a graph
with a starting point: which vertices does every path from the root to w pass? The dominator tree
answers it for every w at once, and the answer is short: one parent per vertex.

## How it works

Lengauer and Tarjan find it in three passes. A depth-first search from the root numbers the vertices it reaches in the order it enters them. Then, from the last number down, each vertex w gets its semidominator: the least-numbered vertex v from which a path reaches w through vertices numbered above w only. A forest of the vertices already passed answers "the least semidominator on the tree path up to here" (eval, here `lowest`), compressing its paths as it goes. Each vertex waits in its semidominator's bucket; when its DFS parent is linked, the bucket is emptied, and a vertex whose path minimum has its own semidominator gets that as its immediate dominator, the others a provisional one. A last pass in increasing number corrects the provisional ones.

The search starts at `root` and follows each vertex's edges in the order they are listed. Each row of `events` is one step: a vertex numbered by the search (`visit`), a semidominator found (`semi`, from the last number down) and an immediate dominator fixed (`idom`, in increasing number). A vertex the root does not reach has no number, no semidominator and no dominator: -1 in every list. The root has none either.

### Step by step

1. Search depth-first from the root, following each vertex's edges in the order they are listed, and number the vertices in the order they are entered.
2. From the last number down, give each vertex w its semidominator: the least number among its predecessors, or among the semidominators found on the tree path above a predecessor numbered after w.
3. Put w in the bucket of its semidominator, and link w to its parent in the forest.
4. Empty the parent's bucket: a vertex whose least semidominator on its tree path is its own semidominator gets that as its dominator; the others get the vertex on the path for now.
5. In increasing number, replace each provisional answer by the dominator of the vertex it names.

The parents found last form the dominator tree; a vertex the root does not reach has none.

```math
P = \{ v : v \to w \}, \qquad Q = \{ s_u : u > w,\ u \to^{*} v \in P \}, \qquad s_w = \min(P \cup Q)
```

Vertices stand for their numbers. P holds the predecessors v of w, and Q the semidominators of the
vertices u numbered after w that lie on the tree path to one of them. The least of all is the
semidominator s of w.

## Assumptions

- vertices is an integer from 1 to 200, root is one of them and edges is a list of at most 1000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges, cycles and vertices the root does not reach are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [0,2], [0,3], [1,4], … 21 items]` | at most 1000 items | directed edges [from, to] |
| `root` | integer | `0` | from 0, to 199 | the vertex every path starts from |
| `vertices` | integer | `13` | from 1, to 200 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `depth` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | [undefined] |
| `idom` | list of integers |
| `number` | list of integers |
| `order` | list of integers |
| `parent` | list of integers |
| `reachable` | integer |
| `root` | integer |
| `semi` | list of integers |
| `vertices` | integer |

## Complexity

**O(m log n) with simple path compression**

The search follows each edge out of a reached vertex once, so `edges_examined` equals the edges
whose start the root reaches. The forest is asked about each edge into a reached vertex once and
about each vertex once more when its bucket is emptied; path compression keeps those answers near
O(log n) each, so the run takes O(m log n). Lengauer and Tarjan's balanced version brings it to
O(m α(m, n)); this package keeps the simple one, which is faster on graphs of this size.

## Learning objectives

- Say which vertices every path from the root to a vertex must pass, and name the last of them, its immediate dominator.
- Number the vertices by a depth-first search and find each one's semidominator, from the last number down, without trying every path.
- See why a semidominator is only a first answer, and how the last pass corrects it to the immediate dominator.

## Common misconceptions

- The immediate dominator is the parent in the depth-first search tree; it is the parent only when no other path reaches the vertex around it.
- The semidominator is the immediate dominator; it is one only when no path climbs above it on the way down, and the last pass corrects the others.
- A vertex the root does not reach is dominated by every vertex, or by the root; it has no dominator at all, since no path reaches it.
- Dominance needs every path to be tried; taking one vertex out and searching once decides it, and Lengauer and Tarjan need not even that.

## Exercises

- **compare-vertex-ids** · Give each vertex its own id as a semidominator instead of its number from the search, so the comparisons read ids. Find the vertex whose dominator goes wrong and say which number the comparison should have read.
- **skip-the-correction** · Keep each vertex's semidominator as its immediate dominator and drop the correction of the last pass. On this graph vertex 5 is reached from 1 and, around 1, from 4; read which answer the semidominator gives and which the vertices taken out give.
- **parent-is-dominator** · When a bucket is emptied, give every vertex in it the parent as its dominator, without asking the forest for the least semidominator on the path. Find the vertex where the parent is too low.
- **check-lies** · The ids compared again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step through the trace: the search numbers all 13 vertices, then the semidominators come from the last number down.
2. Read the idom of vertex 10: 7. Every path to 10 passes 3 and 7; find the edges that make it so.
3. Remove the edge `[0, 3]` and run again: 3 and everything only it led to are no longer reached, and their dominators become -1.
4. Run the graph of the case `semidominator-is-not-idom` and compare the `semi` and `idom` of vertex 5.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `idom-by-removal`: each immediate dominator is the vertex found by taking vertices out: it cuts the root off w, and every other vertex that does so cuts the root off it too; none for the root and for what the root does not reach
- `depth-in-the-tree`: depth is each vertex's distance from the root along its immediate dominators, -1 where the root does not reach
- `search-matches-documented`: the order, numbers and parents of the depth-first search from the root, each vertex's edges in input order
- `semi-by-definition`: each semidominator is the least-numbered vertex with a path to w through vertices numbered above w only
- `dominator-counts-recount`: vertices, edges, root, vertices reached and edges examined equal an independent count
- `dominator-trace-replays`: the events are the run step by step: every vertex numbered, then each semidominator from the last number down, then each immediate dominator in increasing number

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of dominance as its definition states it, for a model of a graph as a list of edges: the root dominates every vertex it reaches, dominance is reflexive and transitive, a vertex whose removal cuts the root off w dominates w and conversely, and a dominator of w lies on every walk to w, the depth-first search's included. Nothing proves that algorithm.rhai computes Lengauer and Tarjan's semidominators or the correction rightly, nor that the JavaScript oracle or the Rust kernel computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Start from the definition and a pencil: take one vertex out and ask whether the root still reaches
w. That test decides dominance, and the oracle of this package uses nothing else; it is slow, one
search per vertex, but it cannot be wrong. Then show why the depth-first search helps: every
dominator of w lies on the tree path to w, so only that path's vertices are candidates. The
semidominator is the highest point a path can climb to from outside that path, and it is a first
answer; when some vertex between it and w climbs higher still, the dominator is higher too, and the
last pass reads it there.

## Accessibility

The picture names its state in text: how many steps are shown, how many vertices are numbered and
how many have their dominator, and each vertex says which of these it is. Every step has a caption
with the vertex and its number, semidominator or dominator, so a screen reader can follow the run
step by step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[0,2],[0,3],[1,4],[2,1],[2,4],[2,5],[3,6],[3,7],[4,12],[5,8],[6,9],[7,9],[7,10],[8,5],[8,11],[9,11],[10,9],[11,0],[11,9],[12,8]],"root":0,"vertices":13}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dominator-tree) · [its plate](https://korczis.github.io/algoglyph/#/p/dominator-tree) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dominator-tree?file=algorithms%2Fdominator-tree%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[0,2],[0,3],[1,4],[2,1],[2,4],[2,5],[3,6],[3,7],[4,12],[5,8],[6,9],[7,9],[7,10],[8,5],[8,11],[9,11],[10,9],[11,0],[11,9],[12,8]],"root":0,"vertices":13}' \| just capabilities invoke algoglyph.dominator-tree -` |
| HTTP | `POST /capabilities/algoglyph.dominator-tree/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dominator-tree` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:44e54d8e7581e18313d6525510b235509114e79b6dc04992b57e313c7d9970f7` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dominator-tree/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:e8413f31d0bbe93efa9ea05f7382b5b6ee6d0e33f5d7c616389e13e5132a9e23` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
