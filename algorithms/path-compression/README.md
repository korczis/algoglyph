---
id: path-compression
title: Weighted quick-union with path compression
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
  - amortised
complexity: O(m α(n)) array accesses for m operations
interaction: 'The Input menu and the Unions per site slider set which sites are joined and how often, and the Sites slider how many there are; Chain and Balanced always join every site. Each find hangs all the sites on its path straight from the root, so later finds from any of them are short.'
relations:
  - { type: improves_on, target: weighted-quick-union, reason: "Flattening every path a find walks makes later finds almost constant." }
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - weighted-quick-union
  objectives:
  - Flatten every path a find walks, so later finds from those sites take one step.
  - 'Read the amortised bound of weighting with compression: α(n), at most four in practice.'
  misconceptions:
    - Compression makes a find cheaper; the find that does it costs three times as much for each link, and the later ones gain.
    - After one find the whole tree is flat; only the sites it passed move, and the others stay as deep as they were or come up with them.
    - Pointing sites at the root changes who is connected; every site keeps the root it had.
  exercises:
    - id: large-under-small
      prompt: Turn the comparison round, so that the larger tree goes under the smaller, then run it and read which properties the independent oracle names. Compression alone does not save this forest; why not?
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
      violates: [sizes-counted-no-way-past-lg, path-compression-replays]
    - id: write-the-parent-back
      prompt: Let the second pass write each parent back as it was. The sets and the sizes stay right; which ways are longer than they should be?
      input: { sites: 4, pairs: [[0, 1], [2, 3], [0, 2], [3, 3]] }
      mutations:
        - { find: 'parent[y] = x;', replace: 'parent[y] = up;' }
      violates: [path-compression-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [sizes-counted-no-way-past-lg, path-compression-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sites-and-connections, statement: 'sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.' }
  oracle: path-compression-reference
  properties:
  - one-root-exactly-when-connected
  - sizes-counted-no-way-past-lg
  - path-compression-replays
  trace:
    path: steps
    adapter: roots-joined
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that pointing a site, or every site of a way, straight at its root leaves every site under the root it had and makes no find longer, and states the parents of each reference case; nothing proves the amortised bound, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.PathCompression
      title: Path compression, the parents of the reference cases stated to Lean
      statement: 'onLists {sites} {pairs} = {parent}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if size[root] < size[under] {', replace: 'if size[root] > size[under] {' }
    editViolates: sizes-counted-no-way-past-lg
    editLabel: which of the two trees goes under
    stepWord: Connection
    lieViolates: [sizes-counted-no-way-past-lg]
algorithm:
  paradigm: union-find
bounds:
  model: array accesses
  worst: O(m α(n)) for m operations, amortised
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
      sites, and a site sinks a level only when its tree at least doubles, and compression only
      shortens paths, so the forest is at most ⌊lg 13⌋ + 1 = 4 levels high: a hard bound.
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

Point every node a find passes straight at the root, making each operation almost constant time.

After a find reaches the root, a second pass climbs the same path again and points each site on it at the root, one write per site. The next find from any of them takes a single step, and the forest flattens as it is used.

This kernel compresses fully, in two passes; path halving, which points every other site at its grandparent in one pass, has the same bound. Combined with weighting, the amortised cost per operation is bounded by the inverse Ackermann function α(n), which does not exceed four for any input a physical computer can hold.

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
| `accesses` | 104 |
| `components` | 2 |
| `deepest` | 1 |
| `parent` | [6, 6, 6, 4, … 10 items] |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.path-compression) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/path-compression) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.path-compression -` |
| Rhai | `path_compression(#{ … })` or `invoke("algoglyph.path-compression", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.path-compression/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_path-compression` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
