---
id: weighted-quick-union
title: Weighted quick-union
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
  - balanced
complexity: at most lg n links per find
interaction: 'The Input menu decides how deep the trees grow: on Chain every site hangs from a single root, while Balanced joins trees of equal size and makes them tall. The Sites slider sets how many sites there are and the Unions per site slider how many connections are made; those two inputs always join every site.'
relations:
  - { type: improves_on, target: quick-union, reason: "Linking the smaller tree under the larger bounds every tree's height by lg n." }
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - quick-union
  objectives:
  - Bound every tree's height by linking the smaller tree under the larger.
  - 'Follow the argument: a site goes one level deeper only when its tree at least doubles.'
  misconceptions:
    - The deeper tree has to stay on top; comparing the sites is enough to keep every way within lg n.
    - Weighing makes every tree flat; equal trees joined again and again still grow one level each time.
    - The sizes have to be kept at every site; only a root is ever asked for its size.
  exercises:
    - id: large-under-small
      prompt: Turn the comparison round, so that the larger tree goes under the smaller, then run it and read which properties the independent oracle names. How deep is the deepest of four sites now?
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
      violates: [sizes-counted-and-ways-within-lg, weighted-quick-union-replays]
    - id: count-one-site
      prompt: Add one to the size of the root that stays, however many sites came under it. Which later union would now choose wrongly?
      input: { sites: 4, pairs: [[0, 1], [2, 3], [0, 2]] }
      mutations:
        - { find: 'size[root] += size[under];', replace: 'size[root] += 1;' }
      violates: [sizes-counted-and-ways-within-lg, weighted-quick-union-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [sizes-counted-and-ways-within-lg, weighted-quick-union-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sites-and-connections, statement: 'sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.' }
  oracle: weighted-quick-union-reference
  properties:
  - one-root-exactly-when-connected
  - sizes-counted-and-ways-within-lg
  - weighted-quick-union-replays
  trace:
    path: steps
    adapter: roots-joined
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that a tree built by hanging the tree with fewer sites under the other holds at least 2^h sites when it is h links deep, so no site is deeper than ⌊lg n⌋, and that joining equal trees reaches this, and states the parents of each reference case; nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.WeightedQuickUnion
      title: Weighted quick-union, the parents of the reference cases stated to Lean
      statement: 'onLists {sites} {pairs} = {parent}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
    editViolates: sizes-counted-and-ways-within-lg
    editLabel: which of the two trees goes under
    stepWord: Connection
    lieViolates: [sizes-counted-and-ways-within-lg]
algorithm:
  paradigm: union-find
bounds:
  model: array accesses
  worst: find O(lg n), at most lg n links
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
      At 0.5 unions per site (m = 12 connections over 24 sites) no tree holds more than m + 1 = 13
      sites, and a site sinks a level only when its tree at least doubles, so the forest is at
      most ⌊lg 13⌋ + 1 = 4 levels high: a hard bound.
    readout: Height
    expect: { below: 5 }
    setup:
      params: { perSite: 0.5 }
  - id: one-per-site-height-bound
    statement: >-
      At 1 union per site (m = 24 connections) a tree can hold all 24 sites, so the bound is
      ⌊lg 24⌋ + 1 = 5 levels (⌊lg n⌋ links below the root): a hard bound.
    readout: Height
    expect: { below: 6 }
    setup:
      params: { perSite: 1 }
---

Link the smaller tree under the larger, so no tree grows taller than lg n.

Each root also keeps the size of its tree, in the second half of the array. Hanging the smaller tree under the larger root means a site goes one level deeper only when its tree at least doubles, which can happen at most lg n times.

Even the chain input that turns plain quick-union into a path leaves a flat forest here; the test harness checks the lg n bound on the depth of every site, on every input it runs.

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
| `accesses` | 84 |
| `components` | 2 |
| `deepest` | 2 |
| `parent` | [6, 2, 6, 4, … 10 items] |
| `sites` | 10 |
| `size` | [1, 1, 3, 1, … 10 items] |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, … 11 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `accesses`, `components`, `deepest`, `sites`
- a chart of `parent`
- a chart of `size`
- a table of `steps` (["accesses", "first", "left", "links", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.weighted-quick-union) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/weighted-quick-union) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.weighted-quick-union -` |
| Rhai | `weighted_quick_union(#{ … })` or `invoke("algoglyph.weighted-quick-union", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.weighted-quick-union/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_weighted-quick-union` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
