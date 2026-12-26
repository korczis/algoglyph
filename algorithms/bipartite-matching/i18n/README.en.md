---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bipartite-matching (i18n/*.md, algorithm.rhai, contract.json), algorithms/bipartite-matching/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bipartite-matching
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bipartite matching

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?file=algorithms%2Fbipartite-matching%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Pair as many vertices of the left side with vertices of the right side as the edges allow, no vertex twice: from each left vertex in turn, search for a free right vertex along edges that may ask a paired left vertex to take another partner (Kuhn's algorithm).

## Motivation

Applicants and posts, taxis and passengers, exams and rooms: each pair is possible or not, and as many as
possible should come true. Taking the first free partner soon gets stuck although a few swaps would let
everybody in. Harold Kuhn described in 1955 how to look for such swaps, using work of the Hungarians Kőnig
and Egerváry.

## How it works

The way found is an augmenting path: its edges out of the left side join the matching, the others leave it, and the matching grows by one. A left vertex whose search fails is never tried again. `cover_left` and `cover_right` are König's vertex cover: they touch every edge and are as many as the pairs, and since each pair needs a vertex of its own in any cover, no matching is larger. Each row of `searches` is one left vertex: the edges examined, the length of the path in edges (0 when the search failed) and the size of the matching after it.

### Step by step

1. Take the next left vertex and look along its edges, one after another.
2. If the right vertex there is free, pair the two and go on with the next left vertex.
3. If it has a partner, ask that partner in the same way to find another right vertex. No right vertex is asked twice in one search.
4. When the chain of questions ends at a free vertex, everyone on it moves to the partner just found, and there is one pair more.
5. When every question fails, leave the left vertex alone; it need not be tried again.

## Assumptions

- left and right are integers from 1 to 100, and edges is a list of at most 2,000 integer pairs [left vertex, right vertex], each numbered from 0 on its own side.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,0], [0,1], [1,0], [2,1], … 11 items]` | at most 2000 items | edges [left vertex, right vertex] |
| `left` | integer | `6` | from 1, to 100 | the left vertices are 0 to left − 1 |
| `right` | integer | `6` | from 1, to 100 | the right vertices are 0 to right − 1 |

## Output

| Field | Type |
|---|---|
| `cover_left` | list of integers |
| `cover_right` | list of integers |
| `edge_checks` | integer |
| `pairs` | [array] |
| `searches` | list of records (examined, left, path, size) |
| `size` | integer |

## Complexity

**O(V E)**

One search looks at each edge at most once and there is one search per left vertex, so twice as many
vertices with twice as many edges mean about four times the work. In practice most searches end after a few
edges, because a free partner is near.

## Learning objectives

- For each left vertex in turn, search depth-first along alternating paths, any edge to the right and the matched edge back, until a free right vertex is found, and flip the path to grow the matching by one.
- Pair up two sides along alternating paths as a flow problem in disguise, Ford–Fulkerson on a network of unit capacities.
- Certify the matching maximum with a vertex cover of the same size, which König's theorem guarantees in a bipartite graph.

## Common misconceptions

- That a left vertex whose search failed must be tried again once the matching has grown; a left vertex that fails once never succeeds later, so one pass over the left side is enough.
- A matching to which no edge can be added is a largest one; it may still grow when some pairs change partners, and only the lack of an augmenting path proves that it cannot.
- A left vertex that has found a partner may lose it again; an augmenting path gives it another partner and never leaves it alone.

## Exercises

- **never-ask-for-a-change** · Give up on a right vertex that has a partner instead of asking that partner to take another one, then run it and read which properties the independent oracle names. Which left vertex stays alone?
- **meet-each-only-once** · Skip a right vertex that any earlier search has met, not only this one. Why does the second left vertex now find nobody?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/bipartite-matching) and run the
request below. The last left vertex wants only the right vertex 0, and its search moves all three earlier
pairs: the path has seven edges. Remove the edge `[2,3]` and the search fails; the cover shows why.

```json input
{"left":4,"right":4,"edges":[[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[3,0]]}
```

## What the independent oracle checks

- `pairs-are-edges-apart`: every pair is an edge, no vertex stands in two pairs, and size counts them
- `no-matching-is-larger`: the matching has as many pairs as the one found from the other side, breadth first
- `koenig-cover-as-large-as-the-matching`: the cover touches every edge and has as many vertices as the matching has pairs, which proves that no matching is larger
- `kuhn-searches-replay`: every left vertex searches once, along its edges in the given order, and the edges examined, the paths and the pairs are those of the search written again

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a matching never has more edges than a vertex cover has vertices, so that the two of one size are the largest and the smallest, and checks that certificate for each reference case; nothing proves that such a cover always exists, or that algorithm.rhai computes this model.

## Teaching notes

Give learners cards with the names of posts and let them swap at the board. When they are stuck, ask for
a proof that nobody else can be placed: a few people and posts that together take part in every possible
pair. The first broken exercise forbids swaps. The second forgets that every search starts afresh.

## Accessibility

The trace is a table with one row per left vertex: edges examined, the length of the path found and the
size of the matching. Pairs and cover are lists of numbers, so nothing depends on seeing which edges are
highlighted. The plate states the size of the matching and of the cover as text, and its slider works from
the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,0],[0,1],[1,0],[2,1],[2,2],[3,2],[3,4],[4,4],[4,3],[5,0],[5,1]],"left":6,"right":6}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bipartite-matching) · [its plate](https://korczis.github.io/algoglyph/#/p/bipartite-matching) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?file=algorithms%2Fbipartite-matching%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,0],[0,1],[1,0],[2,1],[2,2],[3,2],[3,4],[4,4],[4,3],[5,0],[5,1]],"left":6,"right":6}' \| just capabilities invoke algoglyph.bipartite-matching -` |
| HTTP | `POST /capabilities/algoglyph.bipartite-matching/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bipartite-matching` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:691c89c9c6db18d6f64ae9d662aed8e58224c51e70a01da1be01b8e7d8a55f6e` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/bipartite-matching/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:a91bef592263ca42d07a77aea31604fc1961b81d1b85d2f24772b363c49614f1` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
