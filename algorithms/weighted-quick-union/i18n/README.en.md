---
# Derived by `node scripts/i18n.mjs --write` from algorithms/weighted-quick-union (i18n/*.md, algorithm.rhai, contract.json), algorithms/weighted-quick-union/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: weighted-quick-union
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Weighted quick-union

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?file=algorithms%2Fweighted-quick-union%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Keep track of which sites are connected as connections arrive, in a forest of parents, and always hang the smaller tree under the root of the larger.

## Motivation

Joining two trees is one note, but the wrong choice of who goes under whom makes long ways. The remedy is a
single number at each root: how many sites stand below it. The smaller tree goes under, and that alone
keeps every way short, whatever the connections.

## How it works

A find climbs from a site to its root, the site that is its own parent. The root also keeps how many sites its tree holds; the tree with fewer goes under, and on a tie the second site's tree goes under the first's. A site sinks a level only when its tree at least doubles, so no site is ever more than lg n links below its root; `deepest` tells how far down the deepest is in the end. `size` holds the count at each root, and at any other site the count from when it was last a root. `accesses` counts every read and write of the two arrays, the first two for each site to fill them: a find reads one entry for each link and one for the root, a union reads two sizes and writes a parent and a size. Each row of `steps` is one connection: the links its two finds climbed, the root that stays, the root that went under it (−1 when the two sites were connected already), the components left and the accesses it cost.

### Step by step

1. Let every site be its own parent, with a size of one.
2. For a connection, climb from each of its two sites to its root.
3. If the roots differ, compare their sizes and hang the root of the smaller tree under the other; on a tie, the second under the first.
4. Add the smaller size to the larger at the root that stays.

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
| `sites` | integer |
| `size` | list of integers |
| `steps` | list of records (accesses, first, left, links, root, second, under) |

## Complexity

**at most lg n links per find**

When a site sinks by one level, its tree has at least doubled, and that can happen only lg n times. A
thousand sites are at most nine links deep, a million at most nineteen.

## Learning objectives

- Bound every tree's height by linking the smaller tree under the larger.
- Follow the argument: a site goes one level deeper only when its tree at least doubles.

## Common misconceptions

- The deeper tree has to stay on top; comparing the sites is enough to keep every way within lg n.
- Weighing makes every tree flat; equal trees joined again and again still grow one level each time.
- The sizes have to be kept at every site; only a root is ever asked for its size.

## Exercises

- **large-under-small** · Turn the comparison round, so that the larger tree goes under the smaller, then run it and read which properties the independent oracle names. How deep is the deepest of four sites now?
- **count-one-site** · Add one to the size of the root that stays, however many sites came under it. Which later union would now choose wrongly?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union) and run the
request below. The same chain that quick-union turns into a path three links deep stays one link deep here.
For the deepest tree of four, join 0 with 1, 2 with 3, and then 0 with 2.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## What the independent oracle checks

- `one-root-exactly-when-connected`: two sites stand under one root exactly when a chain of connections leads from one to the other, and the components are counted right
- `sizes-counted-and-ways-within-lg`: each root holds the number of sites of its tree, and no site is more than lg of that number below it
- `weighted-quick-union-replays`: each connection hangs the tree with fewer sites under the other, on a tie the second under the first, and every read and write is counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that a tree built by hanging the tree with fewer sites under the other holds at least 2^h sites when it is h links deep, so no site is deeper than ⌊lg n⌋, and that joining equal trees reaches this, and states the parents of each reference case; nothing proves that algorithm.rhai computes this model.

## Teaching notes

Ask how a site can end up ten links deep: ten times its tree went under one at least as large. The first
broken exercise turns the comparison round and builds the long path again. The second keeps wrong sizes, so
the damage shows in a later union and not in this one.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.weighted-quick-union) · [its plate](https://korczis.github.io/algoglyph/#/p/weighted-quick-union) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?file=algorithms%2Fweighted-quick-union%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.weighted-quick-union -` |
| HTTP | `POST /capabilities/algoglyph.weighted-quick-union/invoke` (`just capabilities http`) |
| MCP | `algoglyph_weighted-quick-union` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:7583302264e91dc505ff386f2bfc343456590f468c35a08b3cd8720150c61321` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/weighted-quick-union/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:ac40dfa75a4b65a9b4b257c1daf0e0b2274066e1cb2e00f41b07759524349e06` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
