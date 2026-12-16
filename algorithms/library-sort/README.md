---
id: library-sort
title: Library sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: bender-2006
    ref: the journal version and its analysis
  - id: bender-2004
    ref: the original preprint
  - id: knuth-taocp-3
    ref: "5.2.1 Sorting by insertion"
tags:
  - sorting
  - insertion
  - gaps
  - online
complexity: n log n with high probability; extra space (1 + ε) n
related:
  - binary-insertion-sort
  - insertion-sort
  - two-way-insertion-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites:
  - binary-insertion-sort
  objectives:
  - 'Watch the auxiliary strip: each key is placed by binary search and shifts only as far as the nearest gap.'
  - 'See the shelf spread out again after 1, 2, 4, 8 and further powers of two insertions, one phase each in the Phase readout.'
  - 'Count exactly n array writes on every input: every shift is an auxiliary write, and the array is written only by the final copy.'
  misconceptions:
  - 'Library sort is n log n on every input; the published bound holds with high probability, not deterministically.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the rebalances and the array writes on eight keys that are already in order; then run it and read every row of the trace, the probes and the cells included.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the copy back so a key is written to the array changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = key[c];', replace: 'a[k] = key[c] + 1;' }
    violates: [sorted-is-permutation]
  - id: never-spread
    prompt: Stop the shelf from ever being rebalanced. The output is still sorted, since a gap is always left on the right; run it and read which properties the independent oracle refuses.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'let spread = count == next;', replace: 'let spread = false;' }
    violates: [library-rebalances-are-powers-of-two, library-shelf-replayed, library-rows-consistent]
  - id: check-lies
    prompt: The same broken copy back with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = key[c];', replace: 'a[k] = key[c] + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: library-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: library-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - library-rebalances-are-powers-of-two
  - library-writes-are-the-copy-back
  - library-shelf-replayed
  - library-rows-consistent
  trace:
    path: steps
    adapter: library-shelf-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of library sort (insertion at the upper bound, the shelf's gaps abstracted away) returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its gaps, probes, rebalances or write counts.
    case_theorems:
      file: cases.lean
      namespace: LibrarySort
      title: Library sort, the reference cases stated to Lean
      statement: librarySort [{keys}] = [{sorted}]
      proof: by apply librarySort_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[k] = key[c];', replace: 'a[k] = key[c] + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Insertion
    lieViolates: [sorted-is-permutation]
interaction: Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe, Already sorted) and how many Keys; the bars replay the sort at the chosen Pace with the shelf as an auxiliary strip, beside the Comparisons, Array writes, Auxiliary writes and Phase readouts, and New input when done draws a fresh list.
algorithm:
  paradigm: incremental
  properties:
    in_place: false
    comparison_based: true
bounds:
  model: 'comparisons, array writes and auxiliary writes (a shift on the shelf is one auxiliary write), and rebalancing phases (the Phase readout)'
  average: 'on every input, exactly n array writes and ⌊lg(n − 1)⌋ + 1 rebalancing phases'
claims:
  - id: n-writes-the-copy-back
    statement: >-
      On Random permutation at 128 keys library sort makes exactly n = 128 array writes, as on every input of that size: the keys reach the array only in the copy back from its gapped auxiliary array.
    readout: Array writes
    expect: { value: 128 }
    setup:
      params: { shape: random, n: 128 }
---

Gapped insertion sort: keep the sorted keys in an array about (1 + ε) n long with empty slots scattered between them, find each new key's place by binary search, and shift only as far as the nearest gap.

A librarian leaves room on the shelf so that a new book does not move the whole row; Bender, Farach-Colton and Mosteiro took that observation literally. The gaps are used up, so the algorithm works in rounds: after 1, 2, 4, 8 and further powers of two insertions it spreads the keys out evenly again, a rebalancing that costs linear time in the keys inserted so far and O(n) over the whole run.

Their result, published under the title Insertion Sort is O(n log n), is that each insertion costs O(log n) with high probability, so the whole sort runs in O(n log n) with high probability. That is a probabilistic guarantee, not a deterministic one, and binary search alone makes even the best case n log n comparisons. Start with Random permutation at n = 128 and watch the auxiliary strip: short shifts that stop at a nearby gap, and the periodic respreading.

Older insertion methods with extra memory, such as two-way insertion, cut the shifts only by a constant factor; library sort is the one that reaches the optimal growth. It is mainly a theoretical point, since simpler n log n sorts give deterministic bounds without the extra array, and the cited sources do not settle its stability.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 26 |
| `comparisons` | 29 |
| `n` | 12 |
| `rebalances` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `n`, `rebalances`, `writes`
- a chart of `sorted`
- a table of `steps` (["cell", "comparisons", "key", "moved", "rebalanced", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.library-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/library-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.library-sort -` |
| Rhai | `library_sort(#{ … })` or `invoke("algoglyph.library-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.library-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_library-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
