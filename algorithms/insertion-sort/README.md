---
id: insertion-sort
title: Insertion sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - quadratic
  - stable
  - adaptive
  - in-place
complexity: about n²/4 compares on random keys, n on sorted
interaction: 'The Input menu sets how far keys must travel: Already sorted leaves every key where it is after one comparison, Reversed carries each one past all the keys before it. The Keys slider sets how many bars there are.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n − 1 comparisons and no writes on Already sorted, and n(n − 1)/2 comparisons on Reversed.'
  - 'Read the Array writes as the inversions plus the keys that move: one shift per inversion and one write that drops each moved key into its slot.'
  - 'Watch Nearly sorted finish almost at once, since the work follows the inversions.'
  misconceptions:
  - 'Insertion sort is quadratic on every input; on nearly sorted input its work is close to linear.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the comparisons, shifts and writes on eight keys that are already in order; then run it and read every row of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
    input: { keys: [5, 2, 9, 1, 5, 6, 3, 8, 7, 4] }
    mutations:
    - { find: 'a[j + 1] = key;', replace: 'a[j + 1] = key + 1;' }
    violates: [sorted-is-permutation]
  - id: equal-keys-pass
    prompt: Make the slide pass equal keys by stopping only at a strictly smaller key. The output is still sorted; run it and read which counts the independent oracle refuses.
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if a[j] <= key {', replace: 'if a[j] < key {' }
    violates: [shifts-equal-inversions, insertion-rows-consistent]
  - id: check-lies
    prompt: The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [5, 2, 9, 1, 5, 6, 3, 8, 7, 4] }
    mutations:
    - { find: 'a[j + 1] = key;', replace: 'a[j + 1] = key + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: insertion-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - shifts-equal-inversions
  - comparisons-equal-inversions-plus-stops
  - writes-equal-shifts-plus-moved
  - insertion-rows-consistent
  trace:
    path: steps
    adapter: insertion-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of insertion sort returns an ascending permutation of its input with the same length and the same count of every key; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.InsertionSort
      title: Insertion sort, the reference cases stated to Lean
      statement: 'isort {keys} = {sorted}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[j + 1] = key;', replace: 'a[j + 1] = key + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Insertion
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: incremental
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = inversions + keys that move, and inversions ≤ comparisons ≤ inversions + n − 1'
  worst: 'n(n − 1)/2 comparisons and n(n − 1)/2 + n − 1 array writes (Reversed)'
claims:
  - id: sorted-is-linear
    statement: >-
      On Already sorted at 128 keys insertion sort makes n − 1 = 127 comparisons and no write: each key is compared once with its left neighbour and stays where it is.
    readout: Comparisons
    expect: { value: 127 }
    setup:
      params: { shape: sorted, n: 128 }
---

Take each key in turn and slide it left into the sorted prefix.

Larger keys move one place right to make room, so the work is the number of inversions: Nearly sorted finishes almost at once, Reversed is the worst case.

Equal keys never pass each other, so it is stable; it is the sort quicksort and mergesort hand their small subfiles to.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [5, 2, 9, 1, … 10 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 26 |
| `n` | 10 |
| `shifts` | 19 |
| `sorted` | [1, 2, 3, 4, … 10 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 9 items] |
| `writes` | 27 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "shifts", "slot", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/insertion-sort) |
| CLI | `echo '{"keys":[5,2,9,1,5,6,3,8,7,4]}' \| just capabilities invoke algoglyph.insertion-sort -` |
| Rhai | `insertion_sort(#{ … })` or `invoke("algoglyph.insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_insertion-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
