---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dijkstra (i18n/*.md, algorithm.rhai, contract.json), algorithms/dijkstra/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dijkstra
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dijkstra's algorithm

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/dijkstra?file=algorithms%2Fdijkstra%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

The cheapest path from a start vertex to a target in a directed graph whose edge costs are never negative: take the cheapest vertex off a priority queue, settle it, and relax every edge out of it, lowering the tentative cost at the edge's head wherever the edge offers a cheaper way.

## Motivation

Route planners, network routing protocols and game path-finding all ask the same question: the
cheapest way from one place to another when every step has a cost. Trying every path is hopeless,
since their number grows exponentially with the size of the graph. Dijkstra's algorithm answers in
O(E log V) time by never reconsidering a vertex once it is settled, and that greedy choice is
correct exactly because no cost is negative. The same idea, with an estimate added to the cost,
is A*.

## How it works

The strategy is the one `algoglyph.graph.dijkstra` documents, so the counters are exact: a binary heap of `[cost, sequence, vertex]` ordered by cost and then by insertion (ties settle in the order they were pushed), adjacency in input order, a push only on a strict improvement, lazy deletion (a popped entry for a vertex already settled, or dearer than its cost now, is stale and skipped), and a stop as soon as the target is settled. `expansions` counts the vertices settled, `pushed` the pushes (the start's included) and `stale_skipped` the stale pops. `settled` lists every settled vertex with its final cost, in settlement order.

The run refuses what the method cannot answer: an empty graph, a negative or non-finite cost, and a start or target that is not a vertex. Each row of `events` is one operation the run performed, in a typed envelope `{ step, kind, payload }`: `frontier` (a push onto the queue, or a stale entry dropped from it), `visit` (a vertex settled at its final cost) and `relaxation` (an edge out of the settled vertex examined, and whether it improved its head). `size` is the number of entries left on the queue after the operation. No path is `status: "no_path"` with `cost: ()` and an empty `path`, never a cost of 0. A cost is any number (the reference request writes its first cost as `13.0`, so the inferred request schema takes fractions); an integer cost reaches the script as a fraction, which sums exactly, and every cost the run reports is a fraction, the start's 0.0 included.

### Step by step

1. Give the start the cost 0 and push it onto a priority queue ordered by cost (ties in push order).
2. Pop the cheapest entry. If its vertex is already settled, or the entry is dearer than the vertex's cost now, it is stale: drop it and pop again.
3. Otherwise settle the vertex: its cost is final. If it is the target, stop.
4. Relax every edge out of it, in input order: if the cost through it is strictly lower than the head's cost so far, lower that cost, remember the edge as the head's parent and push the head.
5. When the queue is empty and the target was never settled, there is no path.

The path is read back from the target along the parents.

```math
d(s) = 0, \qquad d(v) = \min_{(u,v) \in E} \bigl( d(u) + c(u,v) \bigr)
```

The start costs nothing. Every other vertex costs the least, over the edges that lead into it, of the
cost of the edge's tail plus the cost of the edge.

## Assumptions

- edges is a list of 1 to 2000 directed edges with non-empty from and to names and a finite numeric cost; start and target are names.
- Every cost lies in 0 to 1000000000; a settled vertex is final only because no cost is negative.
- The start and the target are each an end of some edge; an empty graph is refused, as algoglyph.graph.dijkstra refuses it.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | list of records (cost, from, to) | `[{"cost":13,"from":"A","to":"B"}, {"cost":2,"from":"A","to":"C"}, {"cost":8,"from":"A","to":"D"}, {"cost":3,"from":"C","to":"D"}, … 13 items]` | at most 2000 items | directed edges { from, to, cost }, 0 ≤ cost ≤ 1,000,000,000 |
| `start` | text | `"A"` |  | the vertex the path starts from |
| `target` | text | `"B"` |  | the vertex the path must reach |

## Output

| Field | Type |
|---|---|
| `cost` | number |
| `events` | [undefined] |
| `expansions` | integer |
| `path` | list of texts |
| `pushed` | integer |
| `settled` | list of records (cost, vertex) |
| `stale_skipped` | integer |
| `start` | text |
| `status` | text |
| `target` | text |
| `vertices` | integer |

## Complexity

**O(E log V) with a binary heap**

The bound counts heap operations, not seconds. Every improving relaxation pushes once, so the
queue holds at most E entries and each push or pop costs O(log E) = O(log V) comparisons. The run
reports exactly how many vertices it settled (`expansions`), how many entries it pushed (`pushed`)
and how many stale entries it dropped (`stale_skipped`); lazy deletion trades those stale pops for
a heap that never needs a decrease-key operation. Stopping at the target often settles only part
of the graph.

```math
\log E \le \log V^2 = 2 \log V
```

A graph without parallel edges has at most V² edges, so the logarithm of the number of edges is at most
twice the logarithm of the number of vertices.

## Learning objectives

- Settle vertices in order of distance from a binary heap, relaxing the edges of each one settled.
- Watch the shortest-path tree re-pointed whenever a relaxation improves a distance, and count the improving relaxations.
- Compare the ragged settled region on the grid's random digit weights with the clean diamond of breadth-first search, and the rough disc on the geometric input.

## Common misconceptions

- Dijkstra's algorithm does not handle negative weights; a settled vertex is final only because no edge is negative, which is why the signed inputs are offered to Bellman–Ford and not here.

## Exercises

- **max-heap** · Turn the priority queue around so it pops the dearest entry, run the reference graph, and read which invariants the independent oracle names; the direct edge of 13 now wins.
- **relax-on-ties** · Let a relaxation that only ties the current cost count as an improvement. The cost stays optimal and the certificate accepts it, but the run no longer follows the documented strategy and the replay of its trace says where.
- **no-stop-at-target** · Delete the stop at the target, so the search runs on after the target is settled. The cost stays optimal, but the run outlasts the documented strategy, the settled list no longer ends at the target and the replay says where the trace went on.
- **check-lies** · The dearest-first queue again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph and step through the trace: the direct edge A → B costs 13, but the run settles B at 10 through C, D and E.
2. Find the stale pop of D at 8: D was first pushed at 8, then improved to 5 through C.
3. Make a cost negative: the precondition refuses the request before the script runs, because a settled vertex would no longer be final.
4. Ask for a target that no edge reaches: the answer is `no_path` with a null cost, never 0.
5. Try the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `certified-by-potentials`: the LP-dual certificate accepts it: a real path whose cost is the Bellman-Ford lower bound, or no path when the bound is infinite
- `counters-match-strategy`: expansions, pushed and stale_skipped are those of the documented strategy (binary heap, lazy deletion, ties in push order)
- `settled-costs-are-final`: every settled vertex is settled once, in non-decreasing order, at its true distance (Bellman-Ford)
- `graph-trace-replays`: the events are a run of the method on this graph: least-first pops, edges relaxed in input order, pushes only on improvement, counts that match the output

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs, of the shortest-path certificate the oracle checks and not of Dijkstra's loop. It proves that a feasible potential (d(start) = 0, finite tails give finite heads at most tail plus cost) bounds every walk from below, so a path of cost d(target) is optimal and an infinite d(target) proves there is no path, for integer costs. Nothing proves that algorithm.rhai computes Dijkstra's algorithm, nor that the JavaScript checker computes this model over doubles; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Start from breadth-first search: with every cost equal to 1 it settles vertices layer by layer,
which is Dijkstra's algorithm with a plain queue. Then let the costs differ and ask why the cheapest
frontier vertex can be settled at once: any other path to it leaves the settled region through a
frontier vertex that costs at least as much, and the remaining edges cannot make it cheaper. The
argument breaks with one negative edge, which is the natural bridge to Bellman–Ford. The certificate
the oracle checks (potentials that no edge can lower) is the same argument written as inequalities.

## Accessibility

The graph view names every vertex, its state (settled, on the frontier or unreached) and its cost
so far in text, and the edge being relaxed carries its cost and whether it improved. The trace is
a list of operations with a caption for each, so a screen reader can follow the run step by step.
The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[{"cost":13,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dijkstra) · [its plate](https://korczis.github.io/algoglyph/#/p/dijkstra) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/dijkstra?file=algorithms%2Fdijkstra%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[{"cost":13,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}' \| just capabilities invoke algoglyph.dijkstra -` |
| HTTP | `POST /capabilities/algoglyph.dijkstra/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dijkstra` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 3, `sha256:aaf88d6703231879a116ba95da26d378296e4717a4259152dffcdcc0b4ccb5b3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/dijkstra/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c309e7a33927d14e3e5699fe3051b829ba24fb0461b590fb68dcef177b292d70` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
