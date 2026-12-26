---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kahn-waves (i18n/*.md, algorithm.rhai, contract.json), algorithms/kahn-waves/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kahn-waves
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Kahn's algorithm and parallel waves

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/kahn-waves?file=algorithms%2Fkahn-waves%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Remove every vertex without incoming edges at once, again and again: each round is a wave whose vertices depend on nothing among themselves and can be done in parallel.

## Motivation

A plan has a hundred tasks, and some wait for others. Two questions matter every morning: what can
start now, and what can never start because it waits for itself? Waves answer both. The first wave
is what waits for nothing, the next is what the first one frees, and whatever no wave reaches is
held back by a cycle, which somebody has to break. Build systems, schedulers and teams all use it.

## How it works

An edge [from, to] says that `to` depends on `from`. The first wave is the vertices nothing leads into. Removing a wave takes away the edges that leave it, and the vertices left without an incoming edge are the next wave. The wave of a vertex is the number of edges on the longest chain of dependencies that ends at it, so nothing can be done earlier than its wave and nothing in it has to wait longer.

A vertex on a directed cycle, or behind one, never loses its last incoming edge: its `wave` is −1 and it is listed in `left`. `cycle` then names one cycle, each vertex with an edge to the next and the last with an edge to the first; it is found by walking back from the smallest vertex left, each time along the first edge from another vertex left. `waves` lists the vertices of each wave in increasing order, and `widest` is the size of the largest: the most that can run at once if each takes one step. Each row of `events` is a vertex freed, its last incoming edge gone, or a vertex taken in its wave.

### Step by step

1. For each vertex, count the edges that lead into it.
2. Put every vertex with no incoming edge into wave 0.
3. Take the vertices of the current wave in increasing order, and take away the edges that leave each.
4. A vertex that has just lost its last incoming edge is free: put it into the next wave.
5. When the current wave is done, go on with the next one, until a wave is empty.
6. Vertices still waiting are on a cycle or behind one. Walk back from the smallest of them along edges from others still waiting; the first vertex met twice closes a cycle.

## Assumptions

- vertices is an integer from 1 to 300 and edges is a list of at most 3000 pairs [from, to], both ends in 0 to vertices − 1; self-loops, repeated edges and cycles are allowed.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,2], [1,2], [1,3], [2,4], … 12 items]` | at most 3000 items | directed edges [from, to]: to depends on from |
| `vertices` | integer | `10` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `acyclic` | yes or no |
| `count` | integer |
| `cycle` | list of integers |
| `edges` | integer |
| `edges_examined` | integer |
| `events` | list of records (event, vertex, wave) |
| `left` | list of integers |
| `removed` | integer |
| `vertices` | integer |
| `wave` | list of integers |
| `waves` | [array] |
| `widest` | integer |

## Complexity

**O(V + E)**

Every edge is counted once at the start and taken away at most once, so the work grows with V + E.
`edges_examined` counts the edges taken away: all of them when there is no cycle, fewer when
some vertices are held back, because the edges that leave those are never touched. The number of
waves is the least number of rounds in which everything can be done, however many workers there are.

## Learning objectives

- Remove every vertex without incoming edges at once, so each round is a wave whose tasks can run in parallel.
- Read the width of each wave as the most tasks that could run at once if every task took one step.
- Relate the number of waves to the dependencies, one more than the number of edges on the longest dependency chain.

## Common misconceptions

- A vertex can start when the first of its dependencies is done; it waits for the last, so the longest way to it decides, not the shortest.
- Every plan of this kind needs as many workers as its widest wave; that many finish it soonest, and fewer finish it later but just as rightly.
- Only the vertices on a cycle can never be done; everything behind the cycle waits for it too.
- A dependency listed twice holds its vertex back twice as long; both copies go at once, when what they come from is taken.

## Exercises

- **free-by-the-first** · Free a vertex as soon as the first of its incoming edges is gone. Find the vertex that now runs beside something it depends on, and say which edge the oracle names.
- **skip-a-wave** · Put every freed vertex in a wave two later instead of the next. The order still respects every dependency; read which property says that something waits for nothing.
- **any-cycle** · On a graph with a cycle, name the cycle from the other end, each vertex followed by what it waits for. Read why the oracle refuses it although the vertices are the right ones.
- **check-lies** · The first incoming edge frees again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph. Vertex 0 leads straight into vertex 7, yet 7 is in wave 3: the longer way through 2 and 4 decides.
2. Remove the edge `[8, 5]` and run again. Nothing moves, because 5 waits for 3 anyway.
3. Add the edge `[7, 3]`. Now 3, 4, 5 and 7 wait for one another; read `left` and `cycle`.
4. Give a chain of ten vertices and then ten vertices without edges: ten waves of one, one wave of ten.
5. Run the broken variants and read which properties the independent oracle names for each.

## What the independent oracle checks

- `wave-is-the-longest-chain`: each vertex's wave is the number of edges on the longest chain of dependencies that ends at it, found by relaxing every edge; what a cycle holds back is left, and the cycle named is one of the graph's own
- `nothing-waits-in-its-wave`: every edge into a taken vertex comes from an earlier wave, and every vertex past the first wave has an edge from the wave just before
- `cycle-matches-documented-walk`: of the cycles there may be, the one the documented walk back finds; the counts of vertices, edges and edges examined equal an independent count
- `wave-trace-replays`: the events are the documented rounds on this graph, step by step: each vertex freed by its last incoming edge and taken in its wave

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs, for a model of the three facts about the edges that certify an answer. It proves that when whatever leads into a removed vertex was removed in an earlier wave, something leads into a vertex past the first wave from the wave just before, and something never removed leads into every vertex never removed, then the wave of a vertex is the number of edges on the longest chain that ends at it; that no schedule does a vertex earlier than its wave; that no chain joins two vertices of one wave; that no removed vertex lies on a directed cycle; that a vertex is left exactly when chains of every length end at it; and that two certified answers are the same. It also certifies the waves of every reference case, which makes each the only certified answer for its graph. Nothing proves that algorithm.rhai counts its incoming edges rightly, that the vertices left of a finite graph hold a cycle, nor that the JavaScript oracle or the Rust waves computes this model; the Rhai is conformance-tested by the oracle, the reference cases and the broken variants.

## Teaching notes

Hand out the tasks of a real plan on cards and let the class lay out the first wave, then the next.
Someone will place a card too early, because one of its dependencies is done; that is the exercise
that frees by the first edge. Then add one card that closes a cycle and ask what is stuck: more
cards than the cycle itself. Close with the bound: with any number of helpers, could the plan be
done in fewer rounds? The longest chain says no.

## Accessibility

The picture has one column for each wave and names its state in text: how many events are shown and
how many vertices are taken, free and held back. Each vertex says its state and its wave, and every
event has a caption, so a screen reader can follow the run step by step. The Step slider moves with
the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[0,6],[4,7],[5,7],[6,7],[0,7],[8,5]],"vertices":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kahn-waves) · [its plate](https://korczis.github.io/algoglyph/#/p/kahn-waves) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/kahn-waves?file=algorithms%2Fkahn-waves%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[0,6],[4,7],[5,7],[6,7],[0,7],[8,5]],"vertices":10}' \| just capabilities invoke algoglyph.kahn-waves -` |
| HTTP | `POST /capabilities/algoglyph.kahn-waves/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kahn-waves` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:094aec6e6faa7499c5d1701bd6bfbdc09b648fa6f63726d92afaa05f827da348` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/kahn-waves/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f89e95ba76db835c0126b91645ffc7476c1fc1659f778cb3fdc8e2e925c7359c` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
