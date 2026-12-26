---
# Derived by `node scripts/i18n.mjs --write` from algorithms/union-by-rank (i18n/*.md, algorithm.rhai, contract.json), algorithms/union-by-rank/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: union-by-rank
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Union by rank

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/union-by-rank?file=algorithms%2Funion-by-rank%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Keep track of which sites are connected as connections arrive, in a forest of parents, and always hang the root of lower rank under the other.

## Motivation

To keep the ways of a forest short it is enough to know which of two trees is the deeper one. That is a
smaller number than how many sites a tree has, and it changes far less often: only when two equally deep
trees meet does the new one become deeper.

## How it works

A find climbs from a site to its root, the site that is its own parent. Every root carries a rank, 0 at first. The root of lower rank goes under and nothing else changes; on a tie the second site's root goes under the first's, whose rank grows by one. A root of rank r stands over at least 2^r sites, so no rank passes lg n. Finds leave the links alone here, so a root's rank is exactly how deep its tree is, and `deepest` is the largest; the plate can also compress paths, and then a rank only bounds the depth from above. `rank` holds the rank of each root, and at any other site the rank from when it was last a root. `accesses` counts every read and write of the two arrays, the first two for each site to fill them. Each row of `steps` is one connection: the links its two finds climbed, the root that stays, the root that went under it (−1 when the two sites were connected already), the components left and the accesses it cost.

### Step by step

1. Let every site be its own parent, with rank zero.
2. For a connection, climb from each of its two sites to its root.
3. If the roots differ, hang the one of lower rank under the other. Nothing else changes.
4. On a tie, hang the second under the first and raise the rank of the first by one.

## Assumptions

- sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `pairs` | [array] | `[[4,3], [3,8], [6,5], [9,4], … 11 items]` | at most 3000 items | connections [site, site], made in this order |
| `sites` | integer | `10` | from 1, to 300 | the sites are 0 to n − 1 |

## Output

| Field | Type |
|---|---|
| `accesses` | integer |
| `components` | integer |
| `deepest` | integer |
| `parent` | list of integers |
| `rank` | list of integers |
| `sites` | integer |
| `steps` | list of records (accesses, first, left, links, root, second, under) |

## Complexity

**at most ⌊lg n⌋ links per find**

A root of rank r has won a tie r times, and each tie doubled the least number of sites it can stand over.
So no rank passes lg n: six bits hold every rank over four billion sites, where a size needs thirty-two.

## Learning objectives

- Link two trees by rank and say which root survives and when a rank grows.
- Follow the argument: a root of rank r holds at least 2^r sites, so no rank exceeds lg n.
- Build the worst case, balanced pairing, and read its height off the plate.

## Common misconceptions

- A rank counts the sites of a tree; it counts how many ties its root has won, which is how deep the tree is while finds change nothing.
- The rank of the root that stays always grows; it grows on a tie alone, for a lower tree fits under it without making it deeper.
- Ranks have to be kept up to date below the roots; a site that went under is never asked for its rank again.

## Exercises

- **high-under-low** · Turn the comparison round, so that the root of higher rank goes under, then run it and read which properties the independent oracle names. What does a rank say about its tree now?
- **never-promote** · Leave the rank as it is on a tie. Why does every union now look like a tie?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/union-by-rank) and run the request
below. Three ties make rank 2 and a forest two links deep. Give it a fifth site and the connection `[0,4]`:
the rank stays, because a single site fits under the root without making the tree deeper.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## What the independent oracle checks

- `one-root-exactly-when-connected`: two sites stand under one root exactly when a chain of connections leads from one to the other, and the components are counted right
- `rank-is-the-depth-within-lg`: the rank of each root is the depth of its tree, and at most lg of the sites it stands over
- `union-by-rank-replays`: each connection hangs the root of lower rank under the other, a tie raises the first root's rank by one, and every read and write is counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that while finds change nothing the rank of a root is the depth of its tree, that a root of rank r stands over at least 2^r sites, so no rank passes ⌊lg n⌋, and that ties alone reach this, and states the parents and ranks of each reference case; nothing proves what path compression does to the depths, or that algorithm.rhai computes this model.

## Teaching notes

Compare it with the weighted version on the same connections: the forests often agree, and the numbers at
the roots never mean the same. The first broken exercise turns the comparison round. The second never
promotes a root, so that every union looks like a tie and nothing keeps the forest low.

## Accessibility

The trace is a table with one row for each connection, and gives the roots and the counts as numbers. No
set is told apart by colour alone. The plate states the components, the height and the array accesses as
text, and its menu and sliders work from the keyboard.

## Run it

The reference request, as the package runs it:

```json input
{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-by-rank) · [its plate](https://korczis.github.io/algoglyph/#/p/union-by-rank) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/union-by-rank?file=algorithms%2Funion-by-rank%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.union-by-rank -` |
| HTTP | `POST /capabilities/algoglyph.union-by-rank/invoke` (`just capabilities http`) |
| MCP | `algoglyph_union-by-rank` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:fd484c74c64fdcb9271d2c7138f0bebadee2d0ae60383bf271ceef493eb794e7` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/union-by-rank/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:5298ac2e36ce1408a1c26486e342b5a9d8b9457f95687d85bc40e92733aae7f7` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
