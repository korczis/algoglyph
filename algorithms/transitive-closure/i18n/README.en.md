---
# Derived by `node scripts/i18n.mjs --write` from algorithms/transitive-closure (i18n/*.md, algorithm.rhai, contract.json), algorithms/transitive-closure/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: transitive-closure
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Transitive closure

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/transitive-closure?file=algorithms%2Ftransitive-closure%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Find out for every pair of vertices of a directed graph whether the first reaches the second: enter the edges into a matrix, then in round k let every way pass through vertex k, so that whoever reaches k also reaches everything k reaches (Warshall's algorithm).

## Motivation

May a member of this group open that file, does a change of one library touch that program, can money
sent from one account end in another? Each asks whether a chain of single steps exists. Asked once, a
search answers; asked all day, the answers are better worked out ahead for every pair. Stephen Warshall
published the short triple loop for it in 1962.

## How it works

Every vertex reaches itself. One round enters the diagonal and the edges and one follows for each of the n intermediate vertices, so the rounds are n + 1. `reaches[i]` lists in increasing order the vertices that i reaches, and `pairs` counts them all. Each row of `by_round` is one round: its intermediate vertex (−1 for the round that enters the edges) and the cells it filled. A filled cell is never filled again, so the cells of all rounds add up to `pairs`.

### Step by step

1. Draw a matrix with a row and a column for every vertex. Fill the diagonal, since a vertex reaches itself, and a cell for every edge.
2. Take vertex 0 as the stop every way may now pass.
3. Look at each row whose cell in the column of that stop is filled: its vertex reaches the stop, so add to it everything in the row of the stop.
4. Do the same with vertex 1, then 2 and so on, each stop once.
5. After the last stop the filled cells of a row are the vertices its vertex reaches.

```math
r_{ij} \leftarrow r_{ij} \lor (r_{ik} \land r_{kj})
```

With the stop k allowed, i reaches j if it did before, or if it reaches k and k reaches j.

## Assumptions

- vertices is an integer from 1 to 64, and edges is a list of at most 2,000 integer pairs [from, to] with both ends from 0 to vertices − 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]]` | at most 2000 items | directed edges [from, to] |
| `vertices` | integer | `6` | from 1, to 64 | the vertices are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `by_round` | list of records (filled, round, via) |
| `pairs` | integer |
| `reaches` | [array] |
| `rounds` | integer |
| `vertices` | integer |

## Complexity

**O(V³)**

Each of the V rounds goes over a matrix of V × V cells, so doubling the number of vertices makes the work
eight times larger, however few edges there are. For a sparse graph a search from every vertex is cheaper.
What speaks for the matrix is that a row can be added to another as whole machine words.

## Learning objectives

- Fill in who can reach whom, one intermediate vertex at a time, a filled cell (i, j) of the matrix saying that i reaches j.
- Watch round k use vertex k as the stepping stone, every row that reaches k gaining k's row.
- See the vertices of one strong component end with identical rows, since each reaches whatever the others reach.

## Common misconceptions

- The three loops may stand in any order; the intermediate vertex has to be the outer one, or a way through two stops can be missed.
- Round k finds the ways of k edges; it finds the ways whose stops are among the first k + 1 vertices, however many edges they have.
- A vertex reaches itself only when it lies on a cycle; here every vertex reaches itself, by the way that takes no edge.

## Exercises

- **ask-the-wrong-way-round** · Ask whether k reaches i instead of whether i reaches k, then run it and read which properties the independent oracle names. Which pair of this path is lost, and which false one appears?
- **skip-the-first-stop** · Let the rounds begin with vertex 1, so that no way may stop at vertex 0. Which pair needs that stop?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/transitive-closure) and run the
request below. The way from 0 to 4 stops at 3, 2 and 1, against the order of the rounds, and still each
round joins two pieces that are ready. Look for the round in which vertex 0 gains the most.

```json input
{"vertices":5,"edges":[[0,3],[3,2],[2,1],[1,4]]}
```

## What the independent oracle checks

- `closure-lists-what-a-search-meets`: the list of every vertex holds, in increasing order, exactly the vertices a search from it meets
- `closure-holds-edges-and-is-transitive`: every vertex reaches itself, the head of each of its edges, and whatever a vertex it reaches does
- `warshall-rounds-recounted`: every round fills the cells it fills over rows of bits, and the rounds, vertices and pairs are counted right

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that after k rounds a cell is filled exactly when a walk whose inner vertices all lie below k joins its pair, so that n rounds give reachability, and states the lists of each reference case; nothing proves that algorithm.rhai computes this model.

## Teaching notes

Ask before the first round which pairs a way with vertex 0 as its only stop can join; that question,
repeated for each round, is the whole proof. The first broken exercise reads the matrix along the wrong
diagonal and shows what a filled cell means. The second leaves one stop out and loses exactly the ways
that need it.

## Accessibility

The trace is a table with one row per round: the vertex every way may now pass and the number of cells
filled. The result is a list of vertex numbers for each vertex, so nothing depends on telling filled cells
from empty ones by eye. The plate states the matrix writes and the reachable pairs as text, and its
menu and sliders work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,3],[3,5],[5,1],[1,3],[2,0],[4,4]],"vertices":6}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.transitive-closure) · [its plate](https://korczis.github.io/algoglyph/#/p/transitive-closure) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/transitive-closure?file=algorithms%2Ftransitive-closure%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,3],[3,5],[5,1],[1,3],[2,0],[4,4]],"vertices":6}' \| just capabilities invoke algoglyph.transitive-closure -` |
| HTTP | `POST /capabilities/algoglyph.transitive-closure/invoke` (`just capabilities http`) |
| MCP | `algoglyph_transitive-closure` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:24d230fc12278ef48036eae79940c6c957bfc7abe1e39d53de86db12f2629d4d` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/transitive-closure/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:1379c55c3f7efbbda911496d3075cc0cab9de1e0c0fe842472974c0e946382a4` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
