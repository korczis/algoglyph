---
id: sort-tapestry
title: Sort Tapestry
taxonomy: sorting/overview
status: live
engine: custom
sources:
  - id: knuth-taocp-3
    ref: "5.2 Internal sorting"
  - id: cormen-2022
    ref: "Chapter 2: insertion sort; Chapter 6: Heapsort; Chapter 7: Quicksort; Chapter 8: Sorting in linear time"
tags:
  - sorting
  - generators
  - permutations
complexity: see the algorithm
interaction: 'The Algorithm menu picks the sort that every row runs, and with it the pattern the cloth passes through. The Rows slider sets how many shuffles are sorted side by side, the Values per row slider how finely each is cut.'
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Choose Radix LSD, base 4, at 96 values per row: 0 comparisons / row and 384 writes / row, one pass of n writes per base-4 digit of n − 1, four at 96.'
  - 'Choose Selection at 96 values per row: 4,560 comparisons / row, n(n − 1)/2 on every row, and at most 2(n − 1) writes.'
  misconceptions:
  - 'Every sort compares keys; radix sort sorts every row with no comparison at all, only writes.'
  - 'The sort with fewer comparisons is the faster one; an exchange costs two writes, and selection sort, the hungriest for comparisons, writes less than any other here on a shuffled row.'
  - 'A cost belongs to an algorithm alone; it belongs to an algorithm and an input, and insertion sort on a sorted row needs only n − 1 comparisons.'
  exercises:
  - id: largest-first
    prompt: Let selection sort pick the largest key instead of the smallest, then run it and read which properties the independent oracle names. What does its row look like now, and did its comparisons change?
    input: { keys: [2, 3, 1] }
    mutations:
    - { find: 'if a[j] < a[m] {', replace: 'if a[j] > a[m] {' }
    violates: [rows-hold-the-sorted-keys, costs-recounted-per-method]
  - id: skip-a-digit
    prompt: Let radix sort jump over every second base-4 digit. Which keys end up in the wrong order, and why not all?
    input: { keys: [7, 2, 5, 1] }
    mutations:
    - { find: 'exp *= 4;', replace: 'exp *= 16;' }
    violates: [rows-hold-the-sorted-keys, costs-recounted-per-method]
  - id: check-lies
    prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [2, 3, 1] }
    mutations:
    - { find: 'if a[j] < a[m] {', replace: 'if a[j] > a[m] {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [rows-hold-the-sorted-keys, costs-recounted-per-method]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: keys-from-zero-up, statement: 'keys is a list of at most 192 integers, none of them negative.' }
  oracle: sort-tapestry-reference
  properties:
  - rows-hold-the-sorted-keys
  - neighbour-exchanges-count-inversions
  - costs-recounted-per-method
  trace:
    path: algorithms
    adapter: sorts-side-by-side
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that the check accepts a row exactly when it is ascending and holds every key as often as the input, that no input has two such rows, and states the row of each reference case; nothing proves that any of the methods sorts, or that algorithm.rhai computes this check.
    case_theorems:
      file: cases.lean
      namespace: SortTapestry
      title: Sort Tapestry, the rows of the reference cases stated to Lean
      statement: 'Only {keys} {sorted}'
      proof: 'accepted_alone (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'if a[j] < a[m] {', replace: 'if a[j] > a[m] {' }
    editViolates: rows-hold-the-sorted-keys
    editLabel: which key selection sort picks
    stepWord: Method
    lieViolates: [rows-hold-the-sorted-keys]
claims:
  - id: radix-writes-one-pass-per-digit
    statement: >-
      With Radix LSD, base 4, at 96 values per row the tapestry reads 384 writes per row once every row is sorted: four passes of 96 writes, one per base-4 digit of 95, and no comparison.
    readout: writes / row
    expect: { value: 384 }
    setup:
      params: { algorithm: radix, n: 96 }
---

Every row is its own shuffled spectrum, sorted in lockstep by one algorithm: its fingerprint is woven into the cloth.

Each row holds a permutation of n values coloured along the palette. All rows run the same algorithm from different shuffles, advancing the same number of operations per frame.

Quadratic sorts drift like sand; quicksort tears the cloth into blocks; heapsort first arranges the heap, a rough slope from the largest values at the left edge, then peels it from the right; radix never compares at all and sorts by base-4 digit, one pass per digit: four passes from 65 values up to 256, three at 64.

The readout counts comparisons and writes exactly as the generators perform them, averaged over the rows.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [9, 3, 14, 0, … 16 items] | at most 192 items |

## Result of the reference request

| Field | Value |
|---|---|
| `algorithms` | [{"algorithm":"bubble","comparisons":110,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"cocktail","comparisons":114,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"insertion","comparisons":74,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":122}, {"algorithm":"selection","comparisons":120,"sorted":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],"writes":26}, … 10 items] |
| `n` | 16 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `n`
- a table of `algorithms` (["algorithm", "comparisons", "writes"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sort-tapestry) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/sort-tapestry) |
| CLI | `echo '{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}' \| just capabilities invoke algoglyph.sort-tapestry -` |
| Rhai | `sort_tapestry(#{ … })` or `invoke("algoglyph.sort-tapestry", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.sort-tapestry/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_sort-tapestry` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
