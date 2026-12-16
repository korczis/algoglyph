---
id: counting-sort
title: Key-indexed counting
taxonomy: sorting/radix
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - counting
  - stable
  - non-comparison
complexity: n + R operations for keys in 0..R−1
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Read the counters on any input of n keys: no comparison, n Auxiliary writes for the distribution and n Array writes for the copy back, 512 of each at 512 keys.'
  - 'Explain how the counts, turned into start positions, send every key straight to its own slot of the auxiliary row.'
  - 'Explain why the drawn cost does not change with the order of the keys, and where the key range R enters: in the count table, which the plate neither draws nor counts.'
  misconceptions:
  - 'Counting sort compares keys to find their places; the comparison counter stays at zero on every input, because a key''s value is its address.'
  exercises:
  - id: predict-the-counts
    prompt: Before you run it, write down the count table and the start positions of the fourteen keys below; then run it and read every placement row against your start positions.
    input: { range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] }
  - id: lose-the-key
    prompt: Break the distribution so each key is written to its slot changed by one, then run it and read which properties the independent oracle names.
    input: { range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] }
    mutations:
    - { find: 'aux[to] = k;', replace: 'aux[to] = k + 1;' }
    violates: [sorted-is-permutation, agrees-with-reference-sort, counting-sort-placements-stable]
  - id: distribute-from-the-back
    prompt: Distribute the keys from the last one to the first, still sending each to the next free slot of its key. The result is still sorted; run it and read which property the oracle refuses, and why integers alone would never show it.
    input: { range: 3, keys: [2, 1, 2, 0, 1, 2, 0, 1, 2] }
    mutations:
    - { find: 'let k = a[i];', replace: 'let k = a[n - 1 - i];' }
    - { find: 'placed.push(#{ from: i,', replace: 'placed.push(#{ from: n - 1 - i,' }
    violates: [counting-sort-placements-stable]
  - id: count-the-table
    prompt: Report the count table's updates as auxiliary writes too, as if every key value cost a write. Run it and read which closed form the oracle holds the counters to.
    input: { range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] }
    mutations:
    - { find: 'aux_writes: n,', replace: 'aux_writes: n + r,' }
    violates: [counting-sort-work-closed-form]
  - id: check-lies
    prompt: The same broken distribution with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { range: 6, keys: [3, 0, 4, 1, 5, 2, 0, 5, 3, 2, 4, 1, 3, 3] }
    mutations:
    - { find: 'aux[to] = k;', replace: 'aux[to] = k + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation, agrees-with-reference-sort, counting-sort-placements-stable]
interaction: Choose the input shape and how many keys; the bars show each key sent straight to the next free slot of its own value in the auxiliary row, then the row copied back, with the array writes and auxiliary writes counted live and the comparison counter at zero.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: counting-sort-keys-in-range, statement: 'range is an integer from 1 to 1024 and keys a list of at most 4096 integers, each from 0 to range − 1, the package''s declared limits.' }
  oracle: counting-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - counting-sort-counts-tally
  - counting-sort-starts-prefix-sums
  - counting-sort-placements-stable
  - counting-sort-work-closed-form
  trace:
    path: placed
    adapter: counting-sort-placements
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of key-indexed counting, one run per key value as long as that value's count, is ascending, keeps every key value's count and is a permutation of any input whose keys lie below the range, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its start positions, its placements (stability) or its write counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.CountingSort
      title: Key-indexed counting, the reference cases stated to Lean
      statement: csort {range} [{keys}] = [{sorted}]
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'aux[to] = k;', replace: 'aux[to] = k + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Placement
    lieViolates: [sorted-is-permutation, counting-sort-placements-stable]
algorithm:
  properties:
    in_place: false
    comparison_based: false
bounds:
  model: 'array writes and auxiliary writes (one write per key into the auxiliary row, one per key back); the count table over the key range is not drawn and its updates are not counted'
  average: 'exactly n auxiliary writes, n array writes and no comparison on every input'
claims:
  - id: one-write-each-way
    statement: >-
      On Random permutation at 512 keys key-indexed counting makes exactly n = 512 array writes, the copy back of the one distribution into the auxiliary row, and no comparison.
    readout: Array writes
    expect: { value: 512 }
    setup:
      params: { shape: random, n: 512 }
---

Count every key, turn the counts into start positions, and distribute the keys into the auxiliary array.

There are no comparisons at all: the comparison counter stays at zero. The count table itself is not drawn; the lower strip is the distribution.

It is the stable step that LSD radix sort repeats once per digit.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [3, 0, 4, 1, … 14 items] | at most 4096 items |
| `range` | integer | 6 | 1 to 1024 |

## Result of the reference request

| Field | Value |
|---|---|
| `array_writes` | 14 |
| `aux_writes` | 14 |
| `comparisons` | 0 |
| `counts` | [2, 2, 2, 4, 2, 2] |
| `n` | 14 |
| `placed` | [{"from":0,"key":3,"to":6}, {"from":1,"key":0,"to":0}, {"from":2,"key":4,"to":10}, {"from":3,"key":1,"to":2}, … 14 items] |
| `sorted` | [0, 0, 1, 1, … 14 items] |
| `starts` | [0, 2, 4, 6, 10, 12] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `array_writes`, `aux_writes`, `comparisons`, `n`
- a chart of `counts`
- a table of `placed` (["from", "key", "to"])
- a chart of `sorted`
- a chart of `starts`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.counting-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/counting-sort) |
| CLI | `echo '{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}' \| just capabilities invoke algoglyph.counting-sort -` |
| Rhai | `counting_sort(#{ … })` or `invoke("algoglyph.counting-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.counting-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_counting-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
