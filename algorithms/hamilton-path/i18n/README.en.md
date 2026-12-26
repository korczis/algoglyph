---
# Derived by `node scripts/i18n.mjs --write` from algorithms/hamilton-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/hamilton-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: hamilton-path
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Hamilton path

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/hamilton-path?file=algorithms%2Fhamilton-path%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Find a path through every vertex of an undirected graph exactly once, by backtracking: extend the path by a neighbour not on it, undo when stuck, from each start in turn until a path covers every vertex or every possibility is exhausted.

## Motivation

A drill visits every hole of a circuit board, a reader every room of a museum, and neither wants to pass
the same place twice. Whether such a tour exists is easy to check once somebody shows it and hard to
find out: no method is known that avoids trying, in the worst case, a number of ways that explodes with
the size of the graph.

## How it works

The neighbours are tried fewest onward choices first (ties by edge index). With `prune` on, two cuts remove only branches that cannot succeed, so the search stays exhaustive: a path whose end no longer reaches every vertex off the path is abandoned, and when a vertex of degree one exists (it must be an end) only such vertices are tried as starts; three or more of them, or a vertex with no edge, mean there is no path. The problem is NP-complete, so the search is bounded: `status` is `found`, `none` when every branch was tried, or `stopped` when `max_steps` path extensions and retreats ran out first. `steps` counts them, `path` lists the vertices and `edges` the edge indices between them. `moves` tells the first 500 moves of the search: a start, an extension or a retreat, the vertex it concerns and how long the path is after it.

### Step by step

1. Start a path at one vertex.
2. Extend it to a neighbour that is not on it yet, first to the one with the fewest free neighbours.
3. If every vertex is on the path, it is found.
4. If the end has no free neighbour left, retreat: take the last vertex off and try the next choice.
5. When a start is exhausted, begin at the next one. When all are, there is no path.

With the pruning on, a path is also given up when its end no longer reaches all the vertices still
missing, and a vertex with a single edge, which can only be an end, is the only kind of start tried.

## Assumptions

- vertices is 1 to 36, edges holds at most 700 pairs of vertices from 0 to vertices − 1, prune is true or false, and max_steps is 1 to 2,000,000.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [0,4], [1,2], [1,5], … 24 items]` | at most 700 items | undirected edges [from, to] |
| `max_steps` | integer | `200000` | from 1, to 2000000 | path extensions and retreats before stopping |
| `prune` | yes or no | `true` |  | cut the branches that cannot succeed |
| `vertices` | integer | `16` | from 1, to 36 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `edges` | list of integers |
| `moves` | list of records (action, length, vertex) |
| `path` | list of integers |
| `status` | text |
| `steps` | integer |

## Complexity

**exponential in the worst case; the problem is NP-complete**

Each vertex added can multiply the number of paths to try, so twenty vertices may be instant and forty
hopeless. The pruning cuts whole branches and changes nothing about the answer, but no pruning is known
that helps on every graph. That is why the search has a budget and may answer `stopped`.

## Learning objectives

- Search exhaustively with backtracking, extending the path by a neighbour not on it and clearing the last vertex at every retreat, from each start in turn.
- Try the neighbours with the fewest free neighbours first, and abandon a path as soon as its end can no longer reach every remaining vertex.
- Use the structure of the input, a rectangular grid always having a path (row by row, like a snake) and three vertices of degree one ruling a path out at once.
- Switch the pruning off and watch the plain search try every start and every branch instead.

## Common misconceptions

- Pruning does not make the search inexact; both prunings cut only branches that cannot succeed, so with them on or off the search finds a path exactly when one exists.
- A graph where every vertex has an edge has such a path; a star of three rays has none, since each ray's tip would have to be an end.
- Stopped means none; it means the steps ran out, and a longer search could still find a path.

## Exercises

- **stop-one-vertex-short** · Accept the path one vertex too early, then run it and read which properties the independent oracle names.
- **forget-to-clear** · Leave a vertex marked when the search retreats from it. This graph has a path; why is it now said to have none?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/hamilton-path) and run the request
below: a star of three tips has no path and the pruned search says so with 0 steps. Set `prune` to false
and count the `steps` it takes to be equally sure. Then add the edge `[1,2]` and a path appears.

```json input
{"vertices":4,"prune":true,"max_steps":100,"edges":[[0,1],[0,2],[0,3]]}
```

## What the independent oracle checks

- `path-visits-every-vertex`: a path found passes every vertex once along the edges it names, and any other verdict names none
- `verdict-by-counting`: none is said only of a graph with no such path, by counting walks on up to 14 vertices, and stopped only when the steps ran out
- `search-replayed`: the verdict, the path, the steps and the first 500 moves are those of the documented search

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a vertex with one neighbour can only be an end of such a path, and states for each reference case the verdict of its own exhaustive search; that the pruning by reachability loses no path is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Draw a small map and let learners look for the tour with a pencil and an eraser: the eraser is the
retreat. Ask how they know there is none, which is where trying everything begins. The second broken
exercise forgets the eraser and denies a path that exists. The oracle counts paths without building one,
by adding and subtracting walks.

## Accessibility

The trace is a table with one row per move: start, extend or retreat, the vertex and the length of the
path. Nothing is said by colour alone. The plate names the ends of a path found in text. The number of
vertices and the steps are sliders that move with the arrow keys, and the pruning is a switch.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[3,7],[4,5],[4,8],[5,6],[5,9],[6,7],[6,10],[7,11],[8,9],[8,12],[9,10],[9,13],[10,11],[10,14],[11,15],[12,13],[13,14],[14,15]],"max_steps":200000,"prune":true,"vertices":16}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.hamilton-path) · [its plate](https://korczis.github.io/algoglyph/#/p/hamilton-path) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/hamilton-path?file=algorithms%2Fhamilton-path%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[0,4],[1,2],[1,5],[2,3],[2,6],[3,7],[4,5],[4,8],[5,6],[5,9],[6,7],[6,10],[7,11],[8,9],[8,12],[9,10],[9,13],[10,11],[10,14],[11,15],[12,13],[13,14],[14,15]],"max_steps":200000,"prune":true,"vertices":16}' \| just capabilities invoke algoglyph.hamilton-path -` |
| HTTP | `POST /capabilities/algoglyph.hamilton-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_hamilton-path` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:49f814e8fb11a21a9bdfba8a3602f8992baad0c85bed23fef2d872373d904ee0` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/hamilton-path/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:534d469d0bf971370794de8f95aacce11f9927ed7b4cfaecac05338ed9ec5472` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
