---
id: binary-insertion-sort
title: Binary insertion sort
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
  - binary search
  - in-place
complexity: n lg n compares, n²/4 moves
related:
  - insertion-sort
  - binary-search
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - insertion-sort
  - binary-search
  objectives:
  - 'Find each insertion point by binary search and watch the Comparisons readout fall far below insertion sort''s on the same input.'
  - 'See the Array writes stay those of insertion sort, the inversions plus the keys that move, because every larger key still shifts one place.'
  - 'Count Σ(⌊lg i⌋ + 1) comparisons on Reversed, where every binary search runs its full length.'
  misconceptions:
  - 'Binary search makes insertion sort n log n; it cuts only the comparisons, and the writes stay quadratic.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the comparisons, shifts and writes on eight keys that are already in order; then run it and read every row of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[lo] = v;', replace: 'a[lo] = v + 1;' }
    violates: [sorted-is-permutation]
  - id: search-before-equal-keys
    prompt: Make the search stop before the equal keys instead of after them. The output is still sorted; run it and read which counts the independent oracle refuses.
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if v < a[mid] {', replace: 'if v <= a[mid] {' }
    violates: [binary-insertion-shifts-equal-inversions, binary-insertion-rows-consistent]
  - id: check-lies
    prompt: The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[lo] = v;', replace: 'a[lo] = v + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: binary-insertion-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: binary-insertion-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - binary-insertion-shifts-equal-inversions
  - binary-insertion-comparisons-are-probes
  - binary-insertion-writes-equal-inversions-plus-moved
  - binary-insertion-rows-consistent
  trace:
    path: steps
    adapter: binary-insertion-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of binary insertion sort returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.
    case_theorems:
      file: cases.lean
      namespace: BinaryInsertionSort
      title: Binary insertion sort, the reference cases stated to Lean
      statement: binaryInsertionSort [{keys}] = [{sorted}]
      proof: by apply binaryInsertionSort_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[lo] = v;', replace: 'a[lo] = v + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Insertion
    lieViolates: [sorted-is-permutation]
interaction: Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe, Already sorted) and how many Keys; the bars replay the sort at the chosen Pace beside the Comparisons, Array writes and Inversions left readouts, and New input when done draws a fresh list.
algorithm:
  paradigm: incremental
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'no array writes on Already sorted, and never fewer than Σ_{i=1}^{n−1} ⌊lg i⌋ comparisons'
  average: 'on every input, array writes = inversions + keys that move'
  worst: 'Σ_{i=1}^{n−1} (⌊lg i⌋ + 1) comparisons and n(n − 1)/2 + n − 1 array writes, both on Reversed'
claims:
  - id: reversed-takes-the-top
    statement: >-
      On Reversed at 128 keys binary insertion sort makes Σ (⌊lg i⌋ + 1) = 769 comparisons over i = 1 … 127, the top of its range: every binary search runs its full length.
    readout: Comparisons
    expect: { value: 769 }
    setup:
      params: { shape: reversed, n: 128 }
---

Insertion sort that finds each insertion point by binary search.

Comparisons drop to about n lg n, but every key still has to be moved one place at a time, so the writes stay quadratic: compare the two counters with plain insertion sort.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 29 |
| `n` | 12 |
| `shifts` | 36 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 11 items] |
| `writes` | 45 |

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/binary-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.binary-insertion-sort -` |
| Rhai | `binary_insertion_sort(#{ … })` or `invoke("algoglyph.binary-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.binary-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_binary-insertion-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
