---
id: bubble-sort
title: Bubble sort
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
  - in-place
complexity: n²/2 compares worst case
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch each pass carry the largest key of the shrinking band to its end and the sort stop after a pass with no exchange; the readouts count the comparisons, the array writes and the inversions left.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n − 1 comparisons and no writes on Already sorted, where the first pass makes no exchange and the run stops.'
  - 'Read the Array writes as twice the inversions of the input: each exchange of neighbours removes exactly one.'
  - 'Watch a small key near the right end, a turtle, move only one place per pass.'
  misconceptions:
  - 'The early exit makes bubble sort competitive; it helps only on nearly sorted input, and elsewhere insertion sort is faster.'
  exercises:
  - id: predict-the-passes
    prompt: 'Before you run it, count for every key how many larger keys stand before it; predict the passes as one more than the largest count, and the exchanges as their sum. Then run it and read every row of the trace.'
    input: { keys: [2, 3, 4, 5, 6, 7, 8, 1] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j + 1] = t;', replace: 'a[j + 1] = a[j];' }
    violates: [sorted-is-permutation]
  - id: exchange-equal-keys
    prompt: 'Make each pass exchange equal neighbours too. The output is still sorted; run it on keys with repeats and read which counts the independent oracle refuses.'
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if a[j + 1] < a[j] {', replace: 'if a[j + 1] <= a[j] {' }
    violates: [bubble-exchanges-are-inversions, bubble-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j + 1] = t;', replace: 'a[j + 1] = a[j];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: bubble-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: bubble-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - bubble-exchanges-are-inversions
  - bubble-writes-are-two-per-exchange
  - bubble-passes-from-inversion-table
  - bubble-comparisons-shrink-per-pass
  - bubble-rows-consistent
  trace:
    path: steps
    adapter: bubble-passes
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of bubble sort, passes that carry the largest key to the end until one exchanges nothing, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange, pass and write counts.'
    case_theorems:
      file: cases.lean
      namespace: BubbleSort
      title: 'Bubble sort, the reference cases stated to Lean'
      statement: 'bubbleSort [{keys}] = [{sorted}]'
      proof: 'by apply bubbleSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[j + 1] = t;', replace: 'a[j + 1] = a[j];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Pass
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: true
    in_place: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = 2 × inversions'
  worst: 'n(n − 1)/2 comparisons and n(n − 1) array writes (Reversed)'
claims:
  - id: reversed-writes-twice-the-inversions
    statement: >-
      On Reversed at 128 keys bubble sort makes 2 × inversions = n(n − 1) = 16,256 array writes: each of the 8,128 inversions is removed by one exchange of two writes.
    readout: Array writes
    expect: { value: 16256 }
    setup:
      params: { shape: reversed, n: 128 }
---

Exchange neighbours that are out of order, pass after pass, until a pass changes nothing.

Each pass carries the largest remaining key to the end of the band; small keys near the end ("turtles") move only one place per pass.

The early exit makes it linear on sorted input, and it is still slower than insertion sort on everything else.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 11 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 11 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "hi", "settled", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bubble-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/bubble-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.bubble-sort -` |
| Rhai | `bubble_sort(#{ … })` or `invoke("algoglyph.bubble-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.bubble-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_bubble-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
