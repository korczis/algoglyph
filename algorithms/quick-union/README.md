---
id: quick-union
title: Quick-union
taxonomy: foundations/connectivity
status: live
engine: tree
labs:
  - union-find
sources:
  - id: sedgewick-aic
    ref: "Part 1: Fundamentals"
tags:
  - union-find
  - forest
complexity: proportional to the tree height per find, n in the worst case
interaction: 'The Input menu decides how deep the trees grow: Chain hangs each root under the next site until all of them form one long path. The Sites slider sets how many sites there are and the Unions per site slider how many connections are made, though Chain and Balanced always join every site.'
relations:
  - { type: variant_of, target: quick-find, reason: "Cheap unions, at the price of finds that climb a tree." }
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - quick-find
  objectives:
  - Make a union cheap by linking one root under the other.
  - 'See why nothing keeps the trees short: the chain input turns the forest into a single path.'
  misconceptions:
    - The site named goes under the other; its root does, or the rest of its tree is cut off.
    - A union costs one write, so the method is cheap; the two finds before it climb the trees, and nothing keeps those short.
    - A deep tree means many connections were wasted; the chain has no spare connection and is as deep as can be.
  exercises:
    - id: move-the-site-alone
      prompt: Hang the site that was named under the other root, instead of its own root, then run it and read which properties the independent oracle names. Which site is cut off?
      input: { sites: 3, pairs: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'parent[under] = root;', replace: 'parent[c[0]] = root;' }
      violates: [one-root-exactly-when-connected, quick-union-replays]
    - id: under-the-site
      prompt: Hang the first root under the site that was named second rather than under its root. Everything stays connected; what grows?
      input: { sites: 3, pairs: [[0, 1], [2, 0]] }
      mutations:
        - { find: 'let root = roots[1];', replace: 'let root = c[1];' }
      violates: [quick-union-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { sites: 3, pairs: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'parent[under] = root;', replace: 'parent[c[0]] = root;' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [one-root-exactly-when-connected, quick-union-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sites-and-connections, statement: 'sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.' }
  oracle: quick-union-reference
  properties:
  - one-root-exactly-when-connected
  - deepest-way-walked
  - quick-union-replays
  trace:
    path: steps
    adapter: roots-joined
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that hanging one root under another moves exactly the sites of its tree, one link further from their new root, so two sites share a root when they did before or stood in the two joined trees, and that a chain of connections makes a path of every site, and states the parents of each reference case; nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.QuickUnion
      title: Quick-union, the parents of the reference cases stated to Lean
      statement: 'onLists {sites} {pairs} = {parent}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'parent[under] = root;', replace: 'parent[c[0]] = root;' }
    editViolates: one-root-exactly-when-connected
    editLabel: what is hung under the other root
    stepWord: Connection
    lieViolates: [one-root-exactly-when-connected]
algorithm:
  paradigm: union-find
bounds:
  model: array accesses
  worst: find O(n) on the chain input; union is two finds and one write
claims:
  - id: half-per-site-components-identity
    statement: >-
      At 0.5 unions per site the 24 sites get m = ⌈0.5 · 24⌉ = 12 connections, and each one either
      merges two components or finds its sites connected already, so Components minus the
      connected count is n − m = 12, exactly.
    readout: Components
    expect: { against: Already connected, against_number: 1, offset: 12, tolerance: 0 }
    setup:
      params: { perSite: 0.5 }
  - id: one-per-site-components-identity
    statement: >-
      At 1 union per site the 24 sites get m = 24 connections, so Components minus the connected
      count is n − m = 0, exactly: every connection either merged or was already connected.
    readout: Components
    expect: { against: Already connected, against_number: 1, offset: 0, tolerance: 0 }
    setup:
      params: { perSite: 1 }
  - id: half-per-site-height-bound
    statement: >-
      At 0.5 unions per site (m = 12 connections over 24 sites) the forest is at most 13 levels
      high: a merging union hangs one root under another and adds at most one level, so the height
      is at most min(m, n − 1) + 1 = 13, a hard bound below the 24 a path of every site would be.
    readout: Height
    expect: { below: 14 }
    setup:
      params: { perSite: 0.5 }
  - id: one-per-site-chain-is-a-path
    statement: >-
      On the chain input at 1 union per site the forest is one path of all 24 sites, exactly 24
      levels: the chain's 23 links come first and each hangs the root so far under the next site;
      the one connection left over finds its sites connected already.
    readout: Height
    expect: { value: 24 }
    setup:
      params: { shape: chain, perSite: 1 }
---

Each object points to a parent; a union links one root under the other and a find climbs to the root.

A find climbs parent links to the root, one array read per link; a union is two finds and one write. Nothing keeps the trees short: on the chain input each union hangs a root under its neighbour, the forest becomes a single path, and a find from its far end climbs every site.

The height is measured on the replayed forest after every union, and the chart sets it against lg(n+1) so the difference from the weighted version is visible on the same input.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `pairs` | json | [[4, 3], [3, 8], [6, 5], [9, 4], … 11 items] | at most 3000 items |
| `sites` | integer | 10 | 1 to 300 |

## Result of the reference request

| Field | Value |
|---|---|
| `accesses` | 51 |
| `components` | 2 |
| `deepest` | 3 |
| `parent` | [1, 1, 1, 8, … 10 items] |
| `sites` | 10 |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, … 11 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `accesses`, `components`, `deepest`, `sites`
- a chart of `parent`
- a table of `steps` (["accesses", "first", "left", "links", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-union) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/quick-union) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-union -` |
| Rhai | `quick_union(#{ … })` or `invoke("algoglyph.quick-union", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.quick-union/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_quick-union` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
