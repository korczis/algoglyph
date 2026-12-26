---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quick-union (i18n/*.md, algorithm.rhai, contract.json), algorithms/quick-union/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quick-union
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Quick-union

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/quick-union?file=algorithms%2Fquick-union%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Keep track of which sites are connected as connections arrive, with one parent for each site: a find climbs to the root of its tree, and a union hangs one root under the other.

## Motivation

Relabelling a whole set for each connection is a lot of writing. What if a site only remembered one other
site of its set, and that one another, up to one that stands for all? Then joining two sets is a single
note: this one now belongs under that one.

## How it works

A site whose parent is itself is a root, and two sites are connected exactly when a climb from each ends at the same root. The first site's root always hangs under the second's, whatever the trees look like, so an unlucky order of connections builds one long path; `deepest` is how many links the deepest site is below its root in the end. `accesses` counts every read and write of the array, the first `sites` of them to fill it: a find reads one entry for each link and one for the root, a union writes one. Each row of `steps` is one connection: the links its two finds climbed, the root that stays, the root that went under it (−1 when the two sites were connected already), the components left and the accesses it cost.

### Step by step

1. Let every site be its own parent.
2. For a connection, climb from each of its two sites, parent by parent, to the site that is its own parent, the root.
3. If both climbs end at one root, the two are connected already.
4. Otherwise make the second root the parent of the first, and take the next connection.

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
| `steps` | list of records (accesses, first, left, links, root, second, under) |

## Complexity

**proportional to the tree height per find, n in the worst case**

A union writes once, but its two finds climb. How far depends on luck alone: with an unlucky order of
connections the forest is one long path, and a find from its far end passes every site.

## Learning objectives

- Make a union cheap by linking one root under the other.
- See why nothing keeps the trees short: the chain input turns the forest into a single path.

## Common misconceptions

- The site named goes under the other; its root does, or the rest of its tree is cut off.
- A union costs one write, so the method is cheap; the two finds before it climb the trees, and nothing keeps those short.
- A deep tree means many connections were wasted; the chain has no spare connection and is as deep as can be.

## Exercises

- **move-the-site-alone** · Hang the site that was named under the other root, instead of its own root, then run it and read which properties the independent oracle names. Which site is cut off?
- **under-the-site** · Hang the first root under the site that was named second rather than under its root. Everything stays connected; what grows?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/quick-union) and run the request
below. The forest is one path, three links deep. Add the connection `[0,3]` at the end: it joins nothing,
and its find from 0 climbs all three links.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## What the independent oracle checks

- `one-root-exactly-when-connected`: two sites stand under one root exactly when a chain of connections leads from one to the other, and the components are counted right
- `deepest-way-walked`: deepest is the longest way from a site up to its root
- `quick-union-replays`: each connection hangs the first site's root under the second's, and every read and write of the array is counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that hanging one root under another moves exactly the sites of its tree, one link further from their new root, so two sites share a root when they did before or stood in the two joined trees, and that a chain of connections makes a path of every site, and states the parents of each reference case; nothing proves that algorithm.rhai computes this model.

## Teaching notes

Let everyone point at another person of the same group, and at themselves when they lead it. Joining two
groups is then one leader who points at the other. The first broken exercise lets the person called point,
not the leader, and part of the group is lost. The second points at the person called instead of their
leader; nobody is lost and the ways grow.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-union) · [its plate](https://korczis.github.io/algoglyph/#/p/quick-union) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/quick-union?file=algorithms%2Fquick-union%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-union -` |
| HTTP | `POST /capabilities/algoglyph.quick-union/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quick-union` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:99f67f80294e3500327317e048b27690893904c9c47b8adc17a20d917b818b21` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/quick-union/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:4092fda68c8e34294a1551bc2a9abc1477e6a418150f5dd85ceb6ff1aa0d8523` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
