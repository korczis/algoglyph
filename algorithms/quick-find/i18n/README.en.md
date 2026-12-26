---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quick-find (i18n/*.md, algorithm.rhai, contract.json), algorithms/quick-find/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quick-find
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Quick-find

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/quick-find?file=algorithms%2Fquick-find%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Keep track of which sites are connected as connections arrive, with one id for each site: two sites are connected exactly when they carry the same id.

## Motivation

Are these two computers on one network, these two people related, these two pixels part of one spot? The
question comes back again and again while new connections keep arriving. The simplest answer is a label on
every site: equal labels, connected. Asking then costs nothing; what costs is keeping the labels right.

## How it works

A find is one look at the array. A union of two sets reads the whole array and gives every site that carries the first site's id the id of the second, so `id` always names each set by one of its own sites. `accesses` counts every read and write of the array, the first `sites` of them to fill it: two reads for each connection, and for a union one read for each site and one write for each site that moves. Each row of `steps` is one connection: the id that stays, the id that was given up (−1 when the two sites were connected already), how many sites moved, the components left and the accesses it cost.

### Step by step

1. Give every site an id of its own.
2. For a connection, read the ids of its two sites. If they are equal, the two are connected already and nothing changes.
3. Otherwise go through every site there is, and give each that carries the first id the second one.
4. Take the next connection.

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
| `id` | list of integers |
| `sites` | integer |
| `steps` | list of records (accesses, first, left, moved, root, second, under) |

## Complexity

**one array access per find, n per union: quadratic for n unions**

A question is one look at the array, however many sites there are. Every union of two sets reads the array
from end to end, so joining n sites into one takes about n² steps: ten times the sites, a hundred times the
work.

## Learning objectives

- Answer connectivity queries with one array look-up, and see what unions cost for it.

## Common misconceptions

- A find has to follow links; here the id is the answer, and one look is all it takes.
- Rewriting the id of the one site named is enough; every site that carries it has to move, or the set falls apart.
- A cheap find makes the whole cheap; each union reads every site, however small the two sets are.

## Exercises

- **move-one-site** · Give the new id only to the site that was named, then run it and read which properties the independent oracle names. Which site is left behind?
- **forget-the-reading** · Count only the sites that move and not the ones looked at. The sets stay right; what does the bill leave out?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quick-find) and run the request
below. The three connections move one, two and three sites, as the first set is always the one rewritten.
Turn each connection round, and only one site moves each time; the reads stay.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## What the independent oracle checks

- `one-id-exactly-when-connected`: two sites carry one id exactly when a chain of connections leads from one to the other, and the components are counted right
- `quick-find-replays`: each connection gives the first site's whole set the id of the second, and every read and write of the array is counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves for any list of connections that two sites carry one id exactly when a chain of connections joins them, and that every id names a site of its own set, and states the ids of each reference case; nothing proves the number of array accesses, or that algorithm.rhai computes this model.

## Teaching notes

Hand out coloured cards, one colour each, and let the class carry out the connections: everyone of the
first colour changes. The first broken exercise recolours only the one who was called. The second keeps the
right answer and a wrong bill, which only a count of the work can notice.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-find) · [its plate](https://korczis.github.io/algoglyph/#/p/quick-find) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/quick-find?file=algorithms%2Fquick-find%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-find -` |
| HTTP | `POST /capabilities/algoglyph.quick-find/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quick-find` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:18a03ab223898e699b4c0b53570d0e68786df88f639fedfe33f19175f85e66dd` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/quick-find/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:c99310359e3df169eddf5b8d4d3e1d3735e49cb0e8683644213b29c760abe372` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
