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
