---
id: quick-find
title: Quick-find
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
  - connectivity
complexity: "one array access per find, n per union: quadratic for n unions"
interaction: 'The Sites slider sets the length of the array, which every union of two separate components scans from end to end. The Input menu and the Unions per site slider set which sites are joined and how often; Chain and Balanced always join every site, and after a union no tree is deeper than one link.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
    - Answer connectivity queries with one array look-up, and see what unions cost for it.
  misconceptions:
    - A find has to follow links; here the id is the answer, and one look is all it takes.
    - Rewriting the id of the one site named is enough; every site that carries it has to move, or the set falls apart.
    - A cheap find makes the whole cheap; each union reads every site, however small the two sets are.
  exercises:
    - id: move-one-site
      prompt: Give the new id only to the site that was named, then run it and read which properties the independent oracle names. Which site is left behind?
      input: { sites: 3, pairs: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'if id[v] == gone {', replace: 'if v == c[0] {' }
      violates: [one-id-exactly-when-connected, quick-find-replays]
    - id: forget-the-reading
      prompt: Count only the sites that move and not the ones looked at. The sets stay right; what does the bill leave out?
      input: { sites: 3, pairs: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'cost += n + moved;', replace: 'cost += moved;' }
      violates: [quick-find-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { sites: 3, pairs: [[0, 1], [0, 2]] }
      mutations:
        - { find: 'if id[v] == gone {', replace: 'if v == c[0] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [one-id-exactly-when-connected, quick-find-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sites-and-connections, statement: 'sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.' }
  oracle: quick-find-reference
  properties:
  - one-id-exactly-when-connected
  - quick-find-replays
  trace:
    path: steps
    adapter: ids-rewritten
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves for any list of connections that two sites carry one id exactly when a chain of connections joins them, and that every id names a site of its own set, and states the ids of each reference case; nothing proves the number of array accesses, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.QuickFind
      title: Quick-find, the ids of the reference cases stated to Lean
      statement: 'onLists {sites} {pairs} = {id}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if id[v] == gone {', replace: 'if v == c[0] {' }
    editViolates: one-id-exactly-when-connected
    editLabel: which sites take the new id
    stepWord: Connection
    lieViolates: [one-id-exactly-when-connected]
algorithm:
  paradigm: union-find
bounds:
  model: array accesses
  best: find O(1)
  worst: union O(n), n unions O(n²)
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
  - id: half-per-site-star-height
    statement: >-
      At 0.5 unions per site the forest is 2 levels high, exactly: every site points at the site
      that labels its component, which points at itself, and the first connection always merges.
    readout: Height
    expect: { value: 2 }
    setup:
      params: { perSite: 0.5 }
  - id: one-per-site-star-height
    statement: >-
      At 1 union per site the forest is still 2 levels high, exactly, for the same reason: a
      component is a star under its label, however many connections are made.
    readout: Height
    expect: { value: 2 }
    setup:
      params: { perSite: 1 }
---

Every object carries its component id, so a find is one look-up and a union rewrites every member of one side.

The plate draws the id array as a forest: every site hangs directly under the site whose index is its component id, so each tree is a star one level deep. The strip below the forest is the array itself, and the cells highlighted during a union are the ones the scan rewrote.

A find costs one array read, but every union reads all n entries, whatever the sizes of the two components. Each read and write is counted as performed; in the union-find lab this kernel's cost per union grows in proportion to n. Plain quick-union grows too, with the height of its trees, and only the weighted versions stay nearly flat.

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
| `accesses` | 124 |
| `components` | 2 |
| `id` | [1, 1, 1, 8, … 10 items] |
| `sites` | 10 |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, … 11 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `accesses`, `components`, `sites`
- a chart of `id`
- a table of `steps` (["accesses", "first", "left", "moved", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-find) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/quick-find) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-find -` |
| Rhai | `quick_find(#{ … })` or `invoke("algoglyph.quick-find", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.quick-find/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_quick-find` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
