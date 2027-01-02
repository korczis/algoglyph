---
# Derived by `node scripts/i18n.mjs --write` from algorithms/floyd-warshall (i18n/*.md, algorithm.rhai, contract.json), algorithms/floyd-warshall/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: floyd-warshall
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Floyd–Warshall

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?file=algorithms%2Ffloyd-warshall%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

The shortest distance between every pair of vertices of a directed graph with weighted edges, negative weights allowed: enter the edges into a matrix, then in round k let every path pass through vertex k, keeping d[i][k] + d[k][j] wherever it beats d[i][j].

## Motivation

A road atlas prints a triangle of distances between all its cities. Filling it by searching from every
city works, but in 1962 Robert Floyd printed a program of a few lines that does it with three nested
loops, building on Stephen Warshall's method for the question whether a way exists at all. The same loops
find the widest bridge clearance or the most reliable connection when "add" and "smaller" change meaning.

## How it works

One round enters the edges and one follows for each of the n intermediate vertices, so the rounds are n + 1. `dist[i][j]` is the distance from i to j, null where no path exists; each row of `by_round` is one round, its intermediate vertex (−1 for the round that enters the edges) and how many entries it improved. Negative weights do not break the method, only a negative cycle does: it shows as a negative entry on the diagonal, and the rounds stop at the first round that leaves one.

### Step by step

1. Write 0 on the diagonal and the lightest edge of each pair into the matrix. Leave the other entries empty.
2. Take the first vertex as an intermediate stop.
3. For every pair, see whether going to the stop and on from there is shorter than the entry; if it is, write it down.
4. Repeat with each further vertex as the stop.
5. After the last one every way may pass every vertex, so the entries are the least distances.
6. If an entry on the diagonal is ever negative, stop: a trip back to the start pays, so nothing is shortest.

```math
d_{ij} \leftarrow \min(d_{ij}, d_{ik} + d_{kj})
```

With the stop k allowed, the way from i to j is the shorter of the entry and of the way through k.

## Assumptions

- vertices is an integer from 1 to 40, and edges is a list of at most 1,600 integer triples [from, to, weight] with both ends from 0 to vertices − 1 and |weight| ≤ 1,000,000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1,3], [0,2,8], [0,4,-4], [1,3,1], … 9 items]` | at most 1600 items | directed edges [from, to, weight], \|weight\| ≤ 1,000,000 |
| `vertices` | integer | `5` | from 1, to 40 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `by_round` | list of records (improved, round, via) |
| `dist` | [array] |
| `finite_pairs` | integer |
| `improved_by_round` | list of integers |
| `negative_cycle` | yes or no |
| `rounds` | integer |
| `vertices` | integer |

## Complexity

**O(V³)**

Three loops over the vertices make V³ steps whatever the number of edges: 40 vertices take 64,000, twice
as many take eight times that. On a dense graph this is hard to beat because each step is one addition and
one comparison. On a sparse one, a search from every vertex is faster.

## Learning objectives

- Improve all-pairs distances through one intermediate vertex at a time, round k letting every path pass through vertex k.
- Read the matrix of d[i][j], coloured from short to long and blank where no path is known yet.
- Recognise a negative cycle by a negative entry on the diagonal at the end.

## Common misconceptions

- Negative weights do not break Floyd–Warshall; only a negative cycle does, and it shows as a negative entry on the diagonal.
- The three loops may stand in any order; the intermediate vertex belongs outside, since round k relies on the ways through the vertices before it being finished.
- One pass over the matrix is a multiplication; it is one intermediate vertex, and only after all n of them is every way allowed to pass every vertex.

## Exercises

- **skip-the-last-vertex** · Stop before the last intermediate vertex, then run it and read which properties the independent oracle names. Which distance still ignores the way through vertex 2?
- **no-way-to-itself** · Leave the diagonal empty at the start. What does the matrix now say about the way from a vertex to itself?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/floyd-warshall) and run the request
below. The direct edge from 0 to 1 costs 9, but the last round finds the way through vertex 2 for 3. Now
add the edge `[1,0,-4]`: the circle 0, 2, 1 costs −1, and the answer reports a negative cycle.

```json input
{"vertices":3,"edges":[[0,2,4],[2,1,-1],[0,1,9]]}
```

## What the independent oracle checks

- `distances-least-of-all-pairs`: without a negative cycle every entry is the least cost of any walk, and is empty exactly where there is none
- `negative-cycle-on-the-diagonal`: a negative cycle is told exactly when the graph has one, and then the diagonal holds a negative entry
- `intermediate-rounds-replay`: the rounds enter the edges and then pass one vertex each, and the matrix and the counts are those they leave

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves for a graph without a negative cycle that k rounds bound every walk whose inner vertices are below k and that all n rounds give the least costs, and in any graph that a negative entry on the diagonal is a negative cycle, and states the matrix of each reference case; nothing proves that algorithm.rhai computes this model.

## Teaching notes

Hang the matrix on the wall and play it with one learner as the stop who asks every pair, "would you go
through me?". The first broken exercise forgets the last stop and is wrong only where that vertex helps,
so it survives careless tests. Then ask why the stop must be the outermost loop.

## Accessibility

The trace is a table with one row per round: the round, the vertex every way may now pass and how many
entries it improved. An entry with no way is null in the answer and blank in the plate's matrix, never a
colour alone. The rounds and the negative cycle are readouts in text, and the number of vertices is a
slider that moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-warshall) · [its plate](https://korczis.github.io/algoglyph/#/p/floyd-warshall) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?file=algorithms%2Ffloyd-warshall%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}' \| just capabilities invoke algoglyph.floyd-warshall -` |
| HTTP | `POST /capabilities/algoglyph.floyd-warshall/invoke` (`just capabilities http`) |
| MCP | `algoglyph_floyd-warshall` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:f7d4ac04798e66d7dde292ed914876e70f44adb78039ffd51255547fc72402fd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/floyd-warshall/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:f85c21188cab377239ff502a17b4d59c74195ab6ce8ea873a765f3ac4de9125e` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
