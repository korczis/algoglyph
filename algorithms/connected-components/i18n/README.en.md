---
# Derived by `node scripts/i18n.mjs --write` from algorithms/connected-components (i18n/*.md, algorithm.rhai, contract.json), algorithms/connected-components/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: connected-components
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Connected components

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/connected-components?file=algorithms%2Fconnected-components%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Split an undirected graph into its pieces: from every vertex not yet labelled, in increasing order, search everything it reaches and give it the next label.

## Motivation

Is everything here connected? A network engineer asks it about cables, a biologist about a protein
network, an image program about the pixels of one shape, and an investigator about people who share
an address. The answer splits the graph into pieces: inside a piece every vertex can be reached from
every other, and between two pieces there is no way at all.

[weapon](https://github.com/korczis/weapon) asks it which hosts of a network scan answered alike: a
host and what it shares with others are vertices, and the answer's pieces are the groups.
[ARCHITECTURE.md](https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#runtime-capabilities) says what weapon relies on, so
read it before you change the request, the answer or the limits.

## How it works

Each search takes a vertex off a stack, labels its unlabelled neighbours and stacks them, each vertex's edges in the order they are listed, so every vertex is labelled once and every edge examined from both ends. `comp` is the label of each vertex, 0 for the piece holding vertex 0 and counting up in the order the pieces are first met; `sizes` is the number of vertices of each label, `largest` the biggest of them. `scans` counts the edges examined. Each row of `events` is one step: a piece met at its first vertex (`seed`), a vertex taken off the stack (`take`), or a neighbour given the label (`label`), with the vertex it came from as `other`.

### Step by step

1. Take the smallest vertex without a label and give it the next label.
2. Put it on the stack.
3. Take a vertex off the stack and go through its edges.
4. A neighbour without a label gets the same one and goes on the stack.
5. When the stack is empty, the piece is complete: note its size.

Repeat from step 1 until every vertex has a label.

## Assumptions

- vertices is an integer from 1 to 400 and edges is a list of at most 4000 undirected edges [from, to] between the vertices 0 to vertices − 1; loops and repeated edges are allowed, and a third number in an edge is not read.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 items]` | at most 4000 items | undirected edges [from, to] |
| `vertices` | integer | `10` | from 1, to 400 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `comp` | list of integers |
| `count` | integer |
| `events` | list of records (event, label, other, vertex) |
| `largest` | integer |
| `scans` | integer |
| `sizes` | list of integers |

## Complexity

**O(V + E)**

Every vertex is labelled once and put on the stack once, and every edge is looked at from both of
its ends, so `scans` is twice the number of edges, less one for each loop, on every input. The
number and the shape of the pieces change nothing: a graph in one piece costs as much as the same
number of edges in a hundred.

## Learning objectives

- Label every vertex with the component a search from it reaches, one depth-first search from each vertex not yet labelled, each component in a colour of its own.
- Compare the Separate islands input, which has several components by construction, with the random sparse input, usually one large component and a few small ones, and with the connected geometric and grid inputs.
- Raise the edges per vertex of the random input and watch its many small components merge into one large one.

## Common misconceptions

- The labels depend on the order the edges are listed in; only the trace does, since a piece gets its number from its smallest vertex.
- One search finds all the pieces; a search stops at the border of its piece, and each further piece needs a new start.

## Exercises

- **label-from-the-last** · Look for unlabelled vertices from the last one down. Each piece still gets one label of its own, so the pieces are right, but they are numbered in another order; read which properties say so.
- **one-way-edges** · Let each edge be walked only from its first vertex to its second. Vertex 0 can then not reach vertex 1, although an edge joins them; the oracle names two joined vertices with different labels.
- **forget-to-count** · Do not count a vertex when it gets its label. The labels stay right and every piece claims to hold one vertex.
- **check-lies** · The one-way edges again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses the answer.

## Experiment

1. Run the reference graph: seven vertices, a pair and a vertex alone.
2. Add the edge `[6, 7]`. Two pieces become one and the labels after them move down by one.
3. Add an edge inside a piece: no label changes, only `scans` grows by two.
4. Reorder the edges. The trace changes, the labels do not.
5. Run the broken variants and read which property the independent oracle names for each.

## What the independent oracle checks

- `one-label-per-piece`: two vertices share a label exactly when a walk joins them
- `labels-in-order-met`: the labels count up from 0 in the order their smallest vertices come
- `component-counts-recount`: the number of labels, the size of each, the largest and the edges examined equal an independent count
- `component-trace-replays`: the events are the documented search step by step: a piece met, a vertex taken from the stack, a neighbour labelled

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean maturity: compiled property proofs of a model. It proves that being joined by a walk is an equivalence, that a labelling equal across every edge is constant along every walk, so vertices with different labels lie in different pieces, and that the labels of the reference request are such a labelling. It does not prove that the number of labels is the number of pieces. Nothing proves that algorithm.rhai computes this model; the Rhai is conformance-tested by the independent oracle, the reference cases and the broken variants.

## Teaching notes

Let the class find the pieces in two ways and compare. In the first, everyone floods outward from a
start, as the script does. In the second, every vertex holds up its own number and keeps replacing
it by the smallest number among its neighbours until nobody changes; this is how the oracle judges
the script. The two share no step and end with the same pieces, because both only ever pass
something along an edge, and nothing passes where there is no walk.

## Accessibility

The picture names its state in text: how many vertices have a label, how many pieces were met and
how many vertices wait on the stack. Every vertex and every edge carries its state in words as well
as in colour, and every event has a caption, so a screen reader can follow the run step by step. The
Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"vertices":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.connected-components) · [its plate](https://korczis.github.io/algoglyph/#/p/connected-components) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/connected-components?file=algorithms%2Fconnected-components%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"vertices":10}' \| just capabilities invoke algoglyph.connected-components -` |
| HTTP | `POST /capabilities/algoglyph.connected-components/invoke` (`just capabilities http`) |
| MCP | `algoglyph_connected-components` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 2, `sha256:6afb753b4bd4f1510120b544f15c8c405a9f788fd1abd65079c3087cbeca8946` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/connected-components/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a6503d48f97f1897f64c25099bd076d2a1c15defddbfdda80bc8ad8b75fb1f8b` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
