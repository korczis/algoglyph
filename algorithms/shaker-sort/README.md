---
id: shaker-sort
title: Cocktail shaker sort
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
  - bidirectional
  - in-place
complexity: n²/2 compares worst case
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch a forward sweep carry the largest key of the window right and a backward sweep the smallest left, each end of the window moving to the last exchange; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - bubble-sort
  objectives:
  - 'Watch both ends of the band move to the last exchange of their pass, so a turtle travels left in a single backward pass.'
  - 'Read the Array writes as twice the inversions, exactly as in bubble sort; only the comparisons change.'
  - 'Count n − 1 comparisons on Already sorted and n(n − 1)/2 on Reversed.'
  misconceptions:
  - 'Shaking in both directions saves exchanges; each exchange still removes one inversion, and only comparisons are saved.'
  exercises:
  - id: predict-the-turtle
    prompt: 'Before you run it, predict how many sweeps carry the 1 at the far end to the front, and how many a plain bubble sort would need. Then run it and read the backward sweep in the trace.'
    input: { keys: [2, 3, 4, 5, 6, 7, 8, 1] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j + 1] = t;', replace: 'a[j + 1] = a[j];' }
    violates: [sorted-is-permutation]
  - id: shrink-by-one
    prompt: 'Make the forward sweep shrink the window by one place instead of to its last exchange. The output is still sorted; run it and read which counts the independent oracle refuses.'
    input: { keys: [2, 1, 3, 4, 5, 6] }
    mutations:
    - { find: 'hi = last;', replace: 'hi -= 1;' }
    violates: [shaker-comparisons-within-all-pairs, shaker-rows-consistent]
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
  - { id: shaker-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: shaker-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - shaker-exchanges-are-inversions
  - shaker-writes-are-two-per-exchange
  - shaker-comparisons-within-all-pairs
  - shaker-passes-replay
  - shaker-rows-consistent
  trace:
    path: steps
    adapter: shaker-sweeps
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of cocktail shaker sort, forward and backward passes over a shrinking window, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its sweep, comparison, exchange and write counts.'
    case_theorems:
      file: cases.lean
      namespace: ShakerSort
      title: 'Cocktail shaker sort, the reference cases stated to Lean'
      statement: 'shakerSort [{keys}] = [{sorted}]'
      proof: 'by apply shakerSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[j + 1] = t;', replace: 'a[j + 1] = a[j];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Sweep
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
  - id: sorted-one-pass
    statement: >-
      On Already sorted at 128 keys cocktail shaker sort makes n − 1 = 127 comparisons and no write: the first pass exchanges nothing and ends the sort.
    readout: Comparisons
    expect: { value: 127 }
    setup:
      params: { shape: sorted, n: 128 }
---

Bubble sort that alternates direction, so small keys travel left as fast as large keys travel right.

The band shrinks from both ends, each end moving to the last exchange it saw. Organ pipe input shows the turtles it rescues.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 53 |
| `exchanges` | 36 |
| `n` | 12 |
| `passes` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 8 fields }, { 8 fields }, { 8 fields }, { 8 fields }, … 8 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `sorted`
- a table of `steps` (["bound", "comparisons", "direction", "exchanges", … 8 items])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shaker-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shaker-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shaker-sort -` |
| Rhai | `shaker_sort(#{ … })` or `invoke("algoglyph.shaker-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shaker-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shaker-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
