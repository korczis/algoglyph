---
# Derived by `node scripts/i18n.mjs --write` from algorithms/depth-first-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/depth-first-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: depth-first-search
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Depth-first search

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/depth-first-search?file=algorithms%2Fdepth-first-search%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Walk a graph as deep as it goes before backing up: enter a vertex, follow its first edge to a vertex not yet entered, and back up only when a vertex has no edge left. Started from `start`, then from every vertex still unvisited in increasing order, so the result is a forest.

## Motivation

Finding the way out of a maze with one hand on the wall is a depth-first search: go on while you
can, and turn back only at a dead end. The same walk tells a compiler whether modules import each
other in a circle, orders tasks by what they depend on, and is the first half of the algorithms for
bridges, cut vertices and strongly connected components. What makes it so useful is not the order of
the visits but the two times it leaves at every vertex.

## How it works

An explicit stack of (vertex, next edge) walks exactly as the recursive version would, each vertex's edges in the order they are listed. `pre` is the time each vertex was entered and `post` the time it was finished, both counted from 0; `parent` is the vertex each was entered from, −1 for the root of each tree. An edge to a vertex still on the stack closes a cycle: it is a back edge, and `back` counts them. With `directed` false each edge is walked either way and the edge a vertex was entered by is not walked back. `scans` counts the edges examined. Each row of `events` is one step: a vertex entered or finished, with its parent as `other`, or a back edge met, with the open vertex it reaches; `depth` is how many vertices are open above the vertex.

### Step by step

1. Enter the start: give it the next entry time and put it on the stack.
2. Look at the next unused edge of the vertex on top of the stack.
3. It leads to a vertex not yet entered: enter that one and go on from there.
4. It leads to a vertex still on the stack: this is a back edge, and it closes a cycle.
5. It leads to a finished vertex: go on to the next edge.
6. No edge is left: finish the vertex, give it the next finish time and take it off the stack.

When the stack is empty, start a new tree at the smallest vertex not yet entered.

## Assumptions

- vertices is an integer from 1 to 300, start is one of the vertices 0 to vertices − 1, directed is true or false, and edges is a list of at most 3000 edges [from, to] between those vertices; loops and repeated edges are allowed, and a third number in an edge is not read.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `directed` | yes or no | `true` |  |  |
| `edges` | [array] | `[[0,1], [0,2], [1,3], [3,0], … 10 items]` | at most 3000 items | edges [from, to]; both ways when not directed |
| `start` | integer | `0` | from 0, to 299 | the vertex the first tree grows from |
| `vertices` | integer | `8` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `back` | integer |
| `events` | list of records (depth, event, other, vertex) |
| `parent` | list of integers |
| `post` | list of integers |
| `pre` | list of integers |
| `scans` | integer |
| `trees` | integer |

## Complexity

**O(V + E)**

Each vertex is entered once and finished once, and each edge is looked at once from every end it can
be walked from: once in a directed graph, and in an undirected one twice, less the walk back along
each tree edge. `scans` reports that number, so doubling the edges doubles the work, while the
number of possible paths, which can be exponential, plays no part. The stack never holds more than V
vertices.

## Learning objectives

- Follow a vertex turning grey when entered and black when its edges are exhausted, the stack growing deep before it backs up.
- Tell the DFS tree edges from the back edges, each from a vertex to an ancestor still on the stack, and see that every back edge closes a cycle.
- Count the trees of the forest a disconnected or directed input gives, the search restarting from the lowest-numbered vertex not yet visited.
- Compare the depth of the stack on the grid with the breadth-first frontier on the same input.

## Common misconceptions

- The entry times alone say which edges are back edges; an edge to a vertex entered earlier may lead to one already finished, and only an edge to a vertex still open closes a cycle.
- A graph has one depth-first forest; the times and the parents depend on the start and on the order in which each vertex's edges are listed.

## Exercises

- **another-valid-search** · Start the later trees from the last vertex down instead of from 0 up. The result is still a depth-first forest, so the times nest and no edge is skipped, but it is not the documented search; read which properties say so.
- **every-old-vertex-is-back** · Call every edge to a vertex entered before a back edge, whether that vertex is still open or already finished. Find an edge of the reference graph that is now counted and closes no cycle.
- **skip-the-first-edge** · Let every root forget its first edge. A vertex that the root points to is then entered only after the root finished, which no depth-first search allows; the oracle names the edge.
- **check-lies** · The forgotten first edge again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step to the first back edge: the vertex it reaches is still open.
2. Compare the entry and finish times of a parent and its child: the child's interval lies inside
   the parent's.
3. Set `directed` to false. The number of back edges is now the number of edges less the number of
   tree edges.
4. Change `start` to 7 and see one tree cover the vertices that 7 leads to.
5. Run the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `forest-of-real-edges`: pre and post each number the vertices from 0; every parent is joined to its child by an edge of the graph and its interval holds the child's; the start is entered first
- `no-edge-was-skipped`: no edge leads from a vertex to one entered only after it finished: a depth-first search would have followed it
- `times-match-documented-search`: of the many depth-first searches of a graph, the documented one: from start, then from vertex 0 up, edges in input order
- `dfs-counts-recount`: back edges, trees and edges examined equal an independent count
- `dfs-trace-replays`: the events are the documented search step by step: every vertex entered and finished, and every back edge when it is met

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of a model. It proves that when every edge leads to a vertex finished earlier no directed walk returns to its start, so a search that meets no back edge has shown the graph acyclic, and that nesting of the intervals is a partial order. It does not prove the converse, nor anything about undirected graphs or the counts. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants.

## Teaching notes

Ask for the times before the code. Give the class a graph with entry and finish times and ask which
edges are back edges: an edge is one exactly when the interval of its far end holds the interval of
its near end. Then ask what an edge would look like that leads to a vertex entered only after the
near end finished, and why no depth-first search can leave one. That missing kind of edge is the
whole proof that a search without a back edge has shown the graph acyclic.

## Accessibility

The picture names its state in text: how many vertices are open, how many are finished and how many
back edges were met. Every vertex and every edge carries its state in words as well as in colour,
and every event has a caption, so a screen reader can follow the run step by step. The Step slider
moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"directed":true,"edges":[[0,1],[0,2],[1,3],[3,0],[2,3],[3,4],[4,5],[5,6],[6,4],[7,5]],"start":0,"vertices":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.depth-first-search) · [its plate](https://korczis.github.io/algoglyph/#/p/depth-first-search) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/depth-first-search?file=algorithms%2Fdepth-first-search%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"directed":true,"edges":[[0,1],[0,2],[1,3],[3,0],[2,3],[3,4],[4,5],[5,6],[6,4],[7,5]],"start":0,"vertices":8}' \| just capabilities invoke algoglyph.depth-first-search -` |
| HTTP | `POST /capabilities/algoglyph.depth-first-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_depth-first-search` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:08debfb9068b347914f848a0d56c10e0237fb06ecdeeaca6ab620fa6e849d4d1` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/depth-first-search/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:99313f03257b6c935669d150b873be1601b3684b59ac0e2f62e0cac078585ab6` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
