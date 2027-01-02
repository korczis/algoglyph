---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bridges (i18n/*.md, algorithm.rhai, contract.json), algorithms/bridges/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bridges
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bridges

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bridges?file=algorithms%2Fbridges%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Find the edges of an undirected graph whose removal disconnects it: one depth-first search with low points, from `start` and then from every vertex still unvisited.

## Motivation

Which single cable, if cut, splits the network in two? Which road leaves a village unreachable when
it is closed? Such an edge is a bridge. Trying every edge in turn answers the question and costs a
whole search for each; Tarjan showed in 1974 that one depth-first search finds them all.

## How it works

`low[v]` is the earliest discovery time reachable from v's subtree by tree edges down and one back edge up. The tree edge from u to its child v is a bridge exactly when nothing in v's subtree reaches u or above it, `low[v] > disc[u]`; an edge off the tree lies on a cycle and is never one. A second edge between the same two vertices is a back edge, so neither copy is a bridge, and an edge from a vertex to itself is none. `bridge` holds one flag per edge in input order, `bridges` the indices of the flagged edges; `roots` counts the depth-first trees, one per component, so the forest has `vertices − roots` edges. `scans` counts the edges examined.

Each row of `events` is one step: a vertex entered, an edge met that climbs to a vertex entered earlier (`back`), or a vertex finished, with `low` as known at that moment and the parent, or the vertex climbed to, as `other`. `edge` is the edge entered by, the edge met, or at a finish the bridge just found, −1 for none.

### Step by step

1. Search depth first and give each vertex its entry time; its low point starts at the same number.
2. When an edge climbs back to a vertex entered earlier, lower the low point to that vertex's entry
   time.
3. When a vertex is finished, pass its low point up to its parent if it is lower.
4. Then compare: if the low point of the finished vertex is later than its parent's entry time,
   nothing below reaches the parent or above, and the edge between them is a bridge.
5. Skip only the edge a vertex was entered by, not its parent: a second edge to the parent is a way
   round.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c > t_v
```

The low point l of v is the least of its own entry time t, of the entry times its edges back up reach,
and of the low points of its children c. If a child's low point is later than the entry of v, the edge
to it is a bridge.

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
| `bridge` | list of yes-or-no values |
| `bridges` | list of integers |
| `count` | integer |
| `events` | list of records (edge, event, low, other, vertex) |
| `roots` | integer |
| `scans` | integer |

## Complexity

**O(V + E)**

One search does all the work, so the cost is that of a depth-first search: each edge is examined
from both ends, except the tree edges, which are not walked back. `scans` is therefore 2E − V + the
number of pieces when there are no loops, whatever the graph looks like. Deleting each edge and
searching again, which is how the oracle judges the answer, costs E times as much.

## Learning objectives

- Find the bridges with a depth-first search and low points, a tree edge being one exactly when nothing below it has a back edge reaching its upper end or above.
- See that any edge on a cycle survives, so a bridge is the only link between the two sides it joins.
- Compare the inputs, the random sparse one with many vertices hanging by one edge and the small-world ring with usually no bridge at all, every edge lying on some cycle around the ring.

## Common misconceptions

- An edge between two vertices of high degree cannot be a bridge; only a cycle through the edge saves it, whatever the degrees.
- Two edges between the same two vertices are both bridges; each is a way round the other, so neither is.

## Exercises

- **reach-the-end-itself** · Call a tree edge a bridge also when its subtree reaches the upper end of the edge itself. Every cycle now loses its first tree edge; find one in the reference graph and walk round it.
- **skip-by-vertex** · Refuse to walk back to the parent vertex, instead of along the edge the vertex was entered by. With one edge between two vertices this is the same; with two, the second one is overlooked and a bridge is reported that is none.
- **keep-the-low-point** · Do not pass a finished vertex's low point up to its parent. On a ring only the last vertex knows of the way back, so the edges above it look like bridges.
- **check-lies** · The bridges on cycles again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step to the first bridge: read the low point of the vertex below it.
2. Add the edge `[6, 0]`. The bridges 2–3 and 5–6 now lie on a cycle and are bridges no more.
3. List the edge `[7, 8]` twice: neither copy is a bridge.
4. Change `start`. The low points change, the bridges do not.
5. Run the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `bridge-iff-deletion-separates`: an edge is flagged exactly when deleting it leaves its two ends in different pieces
- `bridge-counts-recount`: the list of bridges, their number, the pieces of the graph and the edges examined equal an independent count
- `bridge-trace-replays`: the events are the documented search step by step, each with the low point known at that moment and each bridge where it is found

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of a model. It proves that deleting an edge whose ends stay joined keeps every pair of vertices joined, and that deleting any other edge separates its own ends, so testing the two ends is enough. It does not connect low points to that definition. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants.

## Teaching notes

Start from the definition and let the class delete edges by hand. Somebody soon notices that an edge
on a cycle never matters; that remark is the theorem, and Lean proves it in this package. The low
point is then only a cheap way to ask whether an edge lies on a cycle: it says how high the subtree
below the edge can climb without using it. The usual mistake is to skip the parent vertex instead of
the parent edge; let the class find the graph where that goes wrong.

## Accessibility

The picture names its state in text: how many vertices were entered and how many bridges were found;
each low point stands beside its vertex. Every vertex and every edge carries its state in words as
well as in colour, and every event has a caption, so a screen reader can follow the run step by
step. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bridges) · [its plate](https://korczis.github.io/algoglyph/#/p/bridges) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bridges?file=algorithms%2Fbridges%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.bridges -` |
| HTTP | `POST /capabilities/algoglyph.bridges/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bridges` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:da650de39dc169c423777d3be50e8b46d0387752ff1de022a410d46a29f96038` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bridges/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:34e0bd0a6250811b5010f81c4c1989e322bbe124b73ed4d5cfbe6966567dc8a7` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
