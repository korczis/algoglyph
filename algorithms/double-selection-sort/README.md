---
id: double-selection-sort
title: Double selection sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: knuth-taocp-3
    ref: "5.2.3 Sorting by selection"
  - id: cormen-2022
    ref: simultaneous minimum and maximum
  - id: sedgewick-2011
    ref: "Chapter 2: Sorting"
tags:
  - sorting
  - selection
  - quadratic
  - in-place
complexity: n² in every case; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch each pass find the minimum and the maximum of the unsorted middle together and exchange them to its two ends; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - heapsort
  - selection-sort
  - shaker-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - selection-sort
  objectives:
  - 'Watch the two sorted bands close in from both ends, two keys placed per pass.'
  - 'Count between ⌊n²/4⌋ comparisons on Reversed, every key a new minimum, and 2⌊n²/4⌋ on Already sorted, every key also checked against the maximum.'
  - 'See the Array writes stay at most 4⌊n/2⌋, two exchanges per pass.'
  misconceptions:
  - 'Finding both extremes in one pass halves the comparisons; it halves the passes, and the comparisons stay of order n².'
  exercises:
  - id: predict-the-comparisons
    prompt: 'Before you run it on seven keys in reverse order, predict the comparisons: every key of a pass after the first is a new minimum, so each costs one comparison. Then run it and read every row of the trace.'
    input: { keys: [7, 6, 5, 4, 3, 2, 1] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[mn] = t;', replace: 'a[mn] = a[lo];' }
    violates: [sorted-is-permutation]
  - id: forget-the-moved-maximum
    prompt: 'Remove the fix for a maximum that started where the minimum goes. Run it and read which properties the independent oracle names.'
    input: { keys: [9, 1, 5, 3, 7] }
    mutations:
    - { find: 'if mx == lo {', replace: 'if false {' }
    violates: [sorted-is-ascending, agrees-with-reference-sort]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[mn] = t;', replace: 'a[mn] = a[lo];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: double-selection-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: double-selection-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - double-selection-passes-are-half-n
  - double-selection-comparisons-from-records
  - double-selection-exchanges-replay
  - double-selection-writes-are-two-per-exchange
  - double-selection-rows-consistent
  trace:
    path: steps
    adapter: double-selection-passes
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of double selection sort, the minimum and maximum of the middle taken to its ends, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its pass, comparison, exchange and write counts.'
    case_theorems:
      file: cases.lean
      namespace: DoubleSelectionSort
      title: 'Double selection sort, the reference cases stated to Lean'
      statement: 'doubleSelectionSort [{keys}] = [{sorted}]'
      proof: 'by apply doubleSelectionSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[mn] = t;', replace: 'a[mn] = a[lo];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Pass
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: '⌊n²/4⌋ comparisons (Reversed)'
  worst: '2⌊n²/4⌋ comparisons (Already sorted), and at most 4⌊n/2⌋ array writes on any input'
claims:
  - id: reversed-at-the-lower-bound
    statement: >-
      On Reversed at 128 keys double selection sort makes ⌊n²/4⌋ = 4,096 comparisons, its lower bound and half of the 8,192 it makes on Already sorted.
    readout: Comparisons
    expect: { value: 4096 }
    setup:
      params: { shape: reversed, n: 128 }
---

Selection sort from both ends: each pass finds the smallest and the largest key of the unsorted middle, puts the minimum at its left edge and the maximum at its right edge, and the middle shrinks by two.

The sorted parts grow from both sides towards each other, so there are about half as many passes as in plain selection sort, but each pass still scans the whole middle. Finding both extremes together can be done with fewer comparisons than two separate scans by taking keys in pairs, which changes the constant and never the quadratic order.

One trap hides in the exchanges: if the maximum sat exactly at the left edge, moving the minimum there displaces it, and its index has to follow it before the second exchange. Start with Random permutation at n = 64 and watch the two bands close in; then try Already sorted, which costs the most comparisons of all: a key that is not a new minimum is also compared with the maximum, and on sorted keys none is.

No publication names this variant: the textbooks describe straight selection and, separately, the simultaneous minimum-and-maximum problem, so it is best read as a variant of selection sort rather than a discovery of its own. Like selection sort it is not stable, since a long exchange can carry a key past an equal one. The real speed-up of selection comes from remembering comparisons, as heapsort and tournament sort do.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 64 |
| `exchanges` | 8 |
| `n` | 12 |
| `passes` | 6 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }, { 7 fields }] |
| `writes` | 16 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "hi", "lo", … 7 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.double-selection-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/double-selection-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.double-selection-sort -` |
| Rhai | `double_selection_sort(#{ … })` or `invoke("algoglyph.double-selection-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.double-selection-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_double-selection-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
