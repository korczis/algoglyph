---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ownership-cycles (i18n/*.md, algorithm.rhai, contract.json), algorithms/ownership-cycles/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ownership-cycles
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Ownership cycles

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?file=algorithms%2Fownership-cycles%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Find circular ownership in a directed graph of holdings, each edge a holding of `from` in `to`: a depth-first search that colours each vertex white (unseen), grey (on the stack) or black (finished), from every vertex still white in increasing order.

## Motivation

Company A holds a share of B, B of C, and C of A. On paper each has an owner; in fact the ring owns
itself, its capital is counted more than once and nobody outside can tell who decides. Auditors and
investigators look for such rings among thousands of holdings, where no eye finds them on a chart.

## How it works

An edge into a grey vertex closes a cycle, which is read off the stack, and a graph has a cycle exactly when such an edge exists. Each vertex's edges are tried in the order they are listed. `cycles` lists each cycle closed, its vertices in edge order from the vertex the closing edge enters; `edges` the matching edge indices, the i-th running from the i-th vertex to the next, the last back to the first. `acyclic` is true when no cycle was closed; `on_cycle` lists the vertices of the cycles found. `steps` has one row per holding in the order they are examined, with the colour of the company it leads to at that moment. A third number in an edge, a share, is accepted and not used.

### Step by step

1. Paint every company white.
2. Start at the first white company and paint it grey: it is on the way now being followed.
3. Examine its next holding. A white company there is entered and painted grey in turn.
4. A grey company there is on the way already: the holding closes a ring, read off the way back to it.
5. A company with no holding left is painted black and left.
6. When the way is empty, start again at the next white company.

A black company met again is no ring: it was finished, so it cannot lead back to the way.

## Assumptions

- vertices is 1 to 240, and edges holds at most 2,400 pairs [owner, owned] of companies from 0 to vertices − 1, each with or without a share.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,3], [3,1], … 10 items]` | at most 2400 items | holdings [owner, owned] or [owner, owned, share] |
| `vertices` | integer | `8` | from 1, to 240 | the companies are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `acyclic` | yes or no |
| `count` | integer |
| `cycles` | [array] |
| `edges` | [array] |
| `on_cycle` | list of integers |
| `scans` | integer |
| `steps` | list of records (colour, from, holding, to) |

## Complexity

**O(V + E)**

Each company is entered once and each holding examined once, so the search is linear: `scans` is
always the number of holdings. Listing every ring would be another matter, as their number can grow
exponentially; this search lists one per closing holding, enough to say whether there is any.

## Learning objectives

- Colour the vertices white, grey and black as the depth-first search meets, enters and finishes them, an edge that reaches a grey vertex closing a cycle of companies owning each other.
- Read each cycle off the stack when its closing edge is met, and see every vertex on a found cycle marked at the end.
- Compare the ownership input, whose cross-holdings plant cycles, with the layered DAG input, which has none and reads acyclic.

## Common misconceptions

- DFS colouring does not list every cycle of the graph; it reports one cycle per back edge, so cycles that overlap can hide behind one report, and only the strong components group every company that lies on any cycle.
- A company met a second time closes a cycle; only a grey one does, for a black one is finished and is merely held by two owners.
- One search from the first company is enough; a cycle that no path from it reaches is found only because every white company starts a search.

## Exercises

- **cycles-through-the-root-only** · Let a grey company close a cycle only when the search started there, then run it and read which properties the independent oracle names. Which rings are missed?
- **first-company-only** · Search from the first company and no other. Which company of this request is never met?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/ownership-cycles) and run the
request below. One ring is listed, 1 and 2, and the last row of `steps` finds company 3 white. Add the
holding `[3,1]`: a second ring appears, and it shares two companies with the first.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,1],[2,3]]}
```

## What the independent oracle checks

- `verdict-by-reachability`: acyclic is said exactly when no company reaches itself through holdings, and a cycle is listed otherwise
- `cycles-are-closed-walks`: every cycle runs along its own holdings through different companies back to its first, and on_cycle lists these companies
- `holdings-trace-replays`: the rows are the holdings as a depth-first search examines them, and every grey one closes the next cycle

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a ranking rising along every holding and a reported cycle exclude each other, and states for each reference case the verdict of its own peeling and that the cycles listed are chains of holdings; that the search finds a cycle whenever one exists is not proved, and nothing proves that algorithm.rhai computes that model.

## Teaching notes

Give each learner a card with the companies theirs holds and let them walk the way with a string: the
string is the grey path. Two colours are the usual mistake, and a company with two owners then looks
like a ring. The first broken exercise finds only rings through the starting company, the second only
those reachable from company 0.

## Accessibility

The trace is a table with one row per holding, and the colours are written as the words white, grey and
black. The plate also marks grey companies with a ring and black ones as filled, so colour is never the
only sign. The number of companies and the cross-holdings are sliders that move with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"edges":[[0,1],[1,2],[2,3],[3,1],[2,4],[4,5],[5,6],[6,4],[6,7],[0,7]],"vertices":8}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ownership-cycles) · [its plate](https://korczis.github.io/algoglyph/#/p/ownership-cycles) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?file=algorithms%2Fownership-cycles%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,3],[3,1],[2,4],[4,5],[5,6],[6,4],[6,7],[0,7]],"vertices":8}' \| just capabilities invoke algoglyph.ownership-cycles -` |
| HTTP | `POST /capabilities/algoglyph.ownership-cycles/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ownership-cycles` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:aa004940cf13abd683bef12b71161cbe4af4fd047333b04aac8b4a1f0f36ffaa` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/ownership-cycles/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:00653c012b9f6403a03921ac8ce1b25634f403eb095ca7b5ef1de662abb9af60` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
