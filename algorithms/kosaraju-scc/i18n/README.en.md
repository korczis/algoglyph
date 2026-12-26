---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kosaraju-scc (i18n/*.md, algorithm.rhai, contract.json), algorithms/kosaraju-scc/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kosaraju-scc
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Strong components (Kosaraju)

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?file=algorithms%2Fkosaraju-scc%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Split the vertices of a directed graph into its strong components, the largest sets in which every vertex reaches every other, by two plain searches: one against the edges to find an order, one along them to collect the components.

## Motivation

Pages that link to each other in a circle, modules that import one another, companies that own each other:
seen from outside, each such group is one thing. Finding the groups by asking every pair whether they reach
each other takes far too long. S. Rao Kosaraju noticed in 1978 that two ordinary searches do it, provided
one of them goes the wrong way.

## How it works

The first search is depth first over the reversed edges and writes down each vertex when it is finished. The second takes the vertices in the opposite order, the last finished first; whatever it reaches along the edges from a vertex not yet placed is one component. `component` gives each vertex the number of its component in the order they are found, and no edge leads into a component found later. Each row of `steps` is one vertex: finished in the first pass (component −1), then taken in the second with its component. Both passes look at every edge once, so `edge_checks` is twice the number of edges.

### Step by step

1. Search depth first against the edges, starting again from the next vertex whenever the search ends. Write each vertex down when nothing is left to follow from it.
2. Read the list from its end. Take the first vertex there without a component.
3. Follow the edges the right way from it, and never enter a vertex that already has a component. Everything you reach is one component.
4. Repeat from the next vertex of the list without a component until none is left.

## Assumptions

- vertices is an integer from 1 to 300, and edges is a list of at most 3,000 integer pairs [from, to] with both ends from 0 to vertices − 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 12 items]` | at most 3000 items | directed edges [from, to] |
| `vertices` | integer | `9` | from 1, to 300 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `component` | list of integers |
| `components` | [array] |
| `count` | integer |
| `edge_checks` | integer |
| `finished` | list of integers |
| `largest` | integer |
| `steps` | list of records (component, pass, vertex) |
| `vertices` | integer |

## Complexity

**O(V + E)**

Both searches look at each edge once, so the work grows in step with the graph: twice the vertices and
edges, twice the time. Tarjan's method needs one search only, but keeps more in mind on the way.

## Learning objectives

- Run a DFS on the reverse graph, then one on the graph in reverse postorder, each tree of the second being a strong component.
- Watch the second pass take its roots in reverse finishing order and paint each tree it grows a colour of its own, so that vertices that can reach each other share a colour.
- See every component of the layered DAG be a single vertex, since no vertex of a DAG reaches back to itself.

## Common misconceptions

- One search along the edges would be enough; from a vertex that leads out of its component it runs on into the next one and mixes the two.
- The two searches may both follow the edges; one of them has to go against, or the order of finishing says nothing about where to begin.
- The second search has to be depth first as well; any search will do there, since only the set of vertices it reaches counts.

## Exercises

- **never-turn-round** · Let the second search go against the edges as well, then run it and read which properties the independent oracle names. Which vertex joins a component that it does not belong to?
- **first-finished-first** · Begin the second search at the vertex finished first instead of last. Why does it now run out of its component?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc) and run the request
below. The ring of 0, 1 and 2 leads on to vertex 3, and still 3 is found first and alone. Add the edge
`[3,0]` and one component is left.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,0],[2,3]]}
```

## What the independent oracle checks

- `two-share-a-component-when-mutual`: two vertices share a component exactly when a breadth-first search from each reaches the other; the lists, the count and the largest say the same
- `found-in-sink-order`: no edge leads into a component found later
- `two-searches-replay`: the vertices are finished against the edges and then taken along them in the documented order, and every edge is looked at twice

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that when the first search finishes a vertex before another that reaches it only if it reaches that one too, each tree of the second search is exactly one strong component, and states the components of each reference case; nothing proves that a depth-first search finishes in such an order, or that algorithm.rhai computes this model.

## Teaching notes

Ask where a search along the edges may start without running out of its component; the answer, in one that
no edge leaves, is what the first pass finds. The first broken exercise forgets to turn round. The second
begins at the wrong end of the list, in a component that leads on to others.

## Accessibility

The trace is a table with one row per vertex and pass, and says in words which way the search went. The
components are lists of numbers, never told apart by colour alone. The plate states their number and the
largest one as text, and its menu and sliders work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,3],[5,4],[5,6],[6,7],[7,5],[1,6],[8,8]],"vertices":9}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kosaraju-scc) · [its plate](https://korczis.github.io/algoglyph/#/p/kosaraju-scc) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?file=algorithms%2Fkosaraju-scc%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,3],[5,4],[5,6],[6,7],[7,5],[1,6],[8,8]],"vertices":9}' \| just capabilities invoke algoglyph.kosaraju-scc -` |
| HTTP | `POST /capabilities/algoglyph.kosaraju-scc/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kosaraju-scc` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:221adc9d9834f5db786b929a372aadde44b3d41c9a8a373038c9b57f0092a0bd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/kosaraju-scc/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c43f5a42d7f02d983e979bf335ecd7406f6285b4253065f702d1309519071395` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
