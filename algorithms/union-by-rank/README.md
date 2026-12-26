---
id: union-by-rank
title: Union by rank
schema: algoglyph.entry/v2
taxonomy: foundations/connectivity
status: live
engine: tree
labs:
  - union-find
tags:
  - union-find
  - balanced
complexity: at most ⌊lg n⌋ links per find
interaction: 'The Find menu decides whether each find also hangs the sites it passed straight from the root, which flattens the trees. The Input menu, the Sites slider and the Unions per site slider set what is joined; Balanced makes the tallest trees when finds only climb, and like Chain it always joins every site.'
relations:
  - { type: variant_of, target: weighted-quick-union, reason: "Links by rank, a bound on height, instead of by size; both keep every find within lg n links." }
sources:
  - id: tarjan-1975-set-union
    purpose: algorithm-reference
  - id: tarjan-van-leeuwen-1984
    purpose: algorithm-reference
pedagogy:
  difficulty: introductory
  prerequisites:
    - path-compression
  objectives:
    - Link two trees by rank and say which root survives and when a rank grows.
    - 'Follow the argument: a root of rank r holds at least 2^r sites, so no rank exceeds lg n.'
    - Build the worst case, balanced pairing, and read its height off the plate.
  misconceptions:
    - A rank counts the sites of a tree; it counts how many ties its root has won, which is how deep the tree is while finds change nothing.
    - The rank of the root that stays always grows; it grows on a tie alone, for a lower tree fits under it without making it deeper.
    - Ranks have to be kept up to date below the roots; a site that went under is never asked for its rank again.
  exercises:
    - id: high-under-low
      prompt: Turn the comparison round, so that the root of higher rank goes under, then run it and read which properties the independent oracle names. What does a rank say about its tree now?
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if rank[root] < rank[under] {', replace: 'if rank[root] > rank[under] {' }
      violates: [rank-is-the-depth-within-lg, union-by-rank-replays]
    - id: never-promote
      prompt: Leave the rank as it is on a tie. Why does every union now look like a tie?
      input: { sites: 4, pairs: [[0, 1], [2, 3], [0, 2]] }
      mutations:
        - { find: 'rank[root] += 1;', replace: 'rank[root] += 0;' }
      violates: [rank-is-the-depth-within-lg, union-by-rank-replays]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { sites: 4, pairs: [[0, 1], [0, 2], [0, 3]] }
      mutations:
        - { find: 'if rank[root] < rank[under] {', replace: 'if rank[root] > rank[under] {' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [rank-is-the-depth-within-lg, union-by-rank-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: sites-and-connections, statement: 'sites is an integer from 1 to 300, and pairs is a list of at most 3,000 connections [site, site] with both sites from 0 to sites − 1.' }
  oracle: union-by-rank-reference
  properties:
  - one-root-exactly-when-connected
  - rank-is-the-depth-within-lg
  - union-by-rank-replays
  trace:
    path: steps
    adapter: roots-joined
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that while finds change nothing the rank of a root is the depth of its tree, that a root of rank r stands over at least 2^r sites, so no rank passes ⌊lg n⌋, and that ties alone reach this, and states the parents and ranks of each reference case; nothing proves what path compression does to the depths, or that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.UnionByRank
      title: Union by rank, the parents and ranks of the reference cases stated to Lean
      statement: 'onLists {sites} {pairs} = ({parent}, {rank})'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if rank[root] < rank[under] {', replace: 'if rank[root] > rank[under] {' }
    editViolates: rank-is-the-depth-within-lg
    editLabel: which of the two roots goes under
    stepWord: Connection
    lieViolates: [rank-is-the-depth-within-lg]
algorithm:
  paradigm: union-find
bounds:
  model: array accesses
  worst: find O(lg n), at most ⌊lg n⌋ links
experiments:
  - id: balanced-worst-case
    title: Pair singletons, then pairs, then quads
    params:
      shape: balanced
      n: 64
      perSite: 1
      compress: '0'
    observe: "Pick balanced pairing with n = 64: pair singletons, then pairs, then quads; the single tree ends with root rank 6 and depth 6 = log2 64, the worst case, while random pairing stays lower."
claims:
  - id: balanced-64-height
    statement: >-
      Balanced pairing of 64 sites ties every union, so each raises the surviving root's rank and
      the single tree ends with rank 6 and depth 6 = lg 64: 7 levels counting the root, the most
      union by rank allows.
    readout: Height
    expect: { value: 7, tolerance: 0 }
    setup:
      params: { shape: balanced, n: 64, perSite: 1, compress: '0' }
  - id: balanced-64-one-set
    statement: >-
      Balanced pairing lays n − 1 = 63 links that join all 64 sites, so one set is left.
    readout: Components
    expect: { value: 1, tolerance: 0 }
    setup:
      params: { shape: balanced, n: 64, perSite: 1, compress: '0' }
  - id: random-64-height-bound
    statement: >-
      On random connections over 64 sites no rank exceeds ⌊lg 64⌋ = 6, so no site is deeper than
      6 links and the forest is at most 7 levels high: a hard bound.
    readout: Height
    expect: { below: 8 }
    setup:
      params: { shape: random, n: 64, perSite: 1, compress: '0' }
---

Keep a rank at every root and hang the lower-ranked root under the higher one, so no tree grows taller than lg n.

Each root carries a rank, kept in the array after the parent links and starting at zero. A union finds both roots and compares their ranks: the root of lower rank becomes a child of the other, and nothing else changes. Only when the ranks are equal does the surviving root's rank rise by one. Without path compression a rank is exactly the height of its tree; with compression ([#/p/path-compression](#/p/path-compression)) paths shrink but ranks stay, so a rank becomes an upper bound on the height.

The bound follows by induction: a rank-0 root holds one site, and a root reaches rank r + 1 only by absorbing another root of rank r, so it then holds at least 2^r + 2^r sites. A rank therefore never exceeds ⌊lg n⌋, and neither does the depth of any site. [Weighted quick-union](#/p/weighted-quick-union) links by size instead and has the same bound. Tarjan's analysis of linking with path compression gives the near-linear amortised cost, and Tarjan and van Leeuwen show that linking by rank and by size behave alike under it.

The readouts count from the run. Height is the number of levels of the deepest tree, the root included, so a depth of d links reads d + 1. Components is the number of sets left. Already connected splits the connections into those whose sites already shared a root and those that merged two sets. The array reads and writes, and the cost per union, count every access to parents and ranks.

The experiment pairs sites 0-1, 2-3, ..., then 0-2, 4-6, ..., then 0-4, and so on. Every union then ties two equal ranks, so the 64 sites end in one tree of rank 6 whose deepest site is 6 links down: the worst case the bound allows. Random connections rarely tie so evenly and usually end lower.

Limits: the plate draws the forest from the parent links only; it does not print a rank beside its root. While finds are plain a root's rank is its tree's depth in links, so the Height readout, which counts levels, reads the tallest tree's rank plus one. The pointer does not create unions; the connections come from the chosen input.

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
| `accesses` | 80 |
| `components` | 2 |
| `deepest` | 2 |
| `parent` | [6, 2, 6, 4, … 10 items] |
| `rank` | [0, 0, 1, 0, … 10 items] |
| `sites` | 10 |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, … 11 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `accesses`, `components`, `deepest`, `sites`
- a chart of `parent`
- a chart of `rank`
- a table of `steps` (["accesses", "first", "left", "links", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-by-rank) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/union-by-rank) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.union-by-rank -` |
| Rhai | `union_by_rank(#{ … })` or `invoke("algoglyph.union-by-rank", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.union-by-rank/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_union-by-rank` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
