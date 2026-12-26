---
# Derived by `node scripts/i18n.mjs --write` from algorithms/path-compression (i18n/*.md, algorithm.rhai, contract.json), algorithms/path-compression/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: path-compression
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Weighted quick-union with path compression

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/path-compression?file=algorithms%2Fpath-compression%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Keep track of which sites are connected as connections arrive, in a forest of parents, hang the smaller tree under the larger, and after each find point every site on its way straight at the root.

## Motivation

A find walks up a long way, reaches the root, and forgets everything it saw. The next find from the same
place walks it all again. Writing down at each site what was just found out, where the root is, costs one
more walk and spares all the later ones.

## How it works

A find climbs from a site to its root, the site that is its own parent, and then climbs the same way once more, writing the root into each site it passes. The next find from any of them takes one link. The root also keeps how many sites its tree holds; the tree with fewer goes under, and on a tie the second site's tree goes under the first's. `size` holds the count at each root, and at any other site the count from when it was last a root; `deepest` tells how many links the deepest site is below its root in the end. `accesses` counts every read and write of the two arrays, the first two for each site to fill them: a find reads one entry for each link and one for the root, its second pass reads and writes one for each link, and a union reads two sizes and writes a parent and a size. Each row of `steps` is one connection: the links its two finds climbed, the root that stays, the root that went under it (−1 when the two sites were connected already), the components left and the accesses it cost.

### Step by step

1. Climb from the site to its root.
2. Climb the same way once more, and make the root the parent of every site you pass.
3. Do both for each of the two sites of a connection.
4. If the roots differ, hang the tree with fewer sites under the other, and add up the sizes.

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

**O(m α(n)) array accesses for m operations**

A single find may still climb lg n links. Over a whole run, though, the dear finds pay for the cheap ones
after them, and the average comes out at a number that never passes four for any input a computer can hold.

## Learning objectives

- Flatten every path a find walks, so later finds from those sites take one step.
- Read the amortised bound of weighting with compression: α(n), at most four in practice.

## Common misconceptions

- Compression makes a find cheaper; the find that does it costs three times as much for each link, and the later ones gain.
- After one find the whole tree is flat; only the sites it passed move, and the others stay as deep as they were or come up with them.
- Pointing sites at the root changes who is connected; every site keeps the root it had.

## Exercises

- **large-under-small** · Turn the comparison round, so that the larger tree goes under the smaller, then run it and read which properties the independent oracle names. Compression alone does not save this forest; why not?
- **write-the-parent-back** · Let the second pass write each parent back as it was. The sets and the sizes stay right; which ways are longer than they should be?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/path-compression) and run the request
below: site 3 is two links deep. Add the connection `[3,3]`, which joins nothing. Its first find climbs two
links, its second only one, and no site is deeper than one link afterwards.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## What the independent oracle checks

- `one-root-exactly-when-connected`: two sites stand under one root exactly when a chain of connections leads from one to the other, and the components are counted right
- `sizes-counted-no-way-past-lg`: each root holds the number of sites of its tree, and no way is longer than lg of that number
- `path-compression-replays`: each find points every site it passed at the root, each union hangs the tree with fewer sites under the other, and every read and write is counted

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that pointing a site, or every site of a way, straight at its root leaves every site under the root it had and makes no find longer, and states the parents of each reference case; nothing proves the amortised bound, or that algorithm.rhai computes this model.

## Teaching notes

Ask why a connection from a site to itself is useful here: it is a find and nothing else. The first broken
exercise shows that compression does not replace weighing. The second writes back what it read, which costs
the same and helps nobody.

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.path-compression) · [its plate](https://korczis.github.io/algoglyph/#/p/path-compression) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/path-compression?file=algorithms%2Fpath-compression%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.path-compression -` |
| HTTP | `POST /capabilities/algoglyph.path-compression/invoke` (`just capabilities http`) |
| MCP | `algoglyph_path-compression` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:a1d21d4ff80eb4042ddd4166dc748a841cb16154a9ff9882c2698bc39a63419b` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/path-compression/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:de67f9ce033c41718849456751662ef38e05a52423a6904d1046b03cbf83587d` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
