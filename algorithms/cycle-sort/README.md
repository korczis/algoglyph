---
id: cycle-sort
title: Cycle sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: haddon-1990
    ref: the original description
  - id: knuth-taocp-3
    ref: "5.2 Internal sorting"
  - id: sedgewick-2011
    ref: "Chapter 2: Sorting"
tags:
  - sorting
  - quadratic
  - in-place
  - minimal writes
  - permutation cycles
complexity: n² in every case; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch each key be counted to its final place and written there once, following the cycle until it closes; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - counting-sort
  - selection-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - selection-sort
  objectives:
  - 'Read the Array writes as the number of keys out of place: each is written once, straight to its final position, and never more than n.'
  - 'Count at least n(n − 1)/2 comparisons on every input, and exactly that with no write on Already sorted.'
  - 'See Reversed break into cycles of two, each key trading places with its mirror, while Random permutation forms long cycles.'
  misconceptions:
  - 'Few writes mean little work; the comparisons stay quadratic on every input, Already sorted included.'
  exercises:
  - id: predict-the-writes
    prompt: 'Before you run it, compare the keys with their sorted order and count the positions that differ: that is every write the sort will make. Then run it and read the writes of every row of the trace.'
    input: { keys: [2, 3, 4, 5, 1] }
  - id: skip-no-equal-key
    prompt: 'Break the first move of each cycle so it no longer skips keys equal to the one it places, then run it and read which property the independent oracle names. The output is still sorted.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: "            loop {\n                c += 1;", replace: "            while false {\n                c += 1;" }
    violates: [cycle-writes-are-misplaced-positions]
  - id: miscount-first-write
    prompt: 'Make the first write of each cycle go uncounted. The output is still sorted; run it and read which properties the independent oracle names.'
    input: { keys: [2, 1, 4, 3] }
    mutations:
    - { find: "            w += 1;\n            item = displaced;\n            while pos != start {", replace: "            item = displaced;\n            while pos != start {" }
    violates: [cycle-writes-are-misplaced-positions, cycle-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: "            loop {\n                c += 1;", replace: "            while false {\n                c += 1;" }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [cycle-writes-are-misplaced-positions]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: cycle-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: cycle-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - cycle-writes-are-misplaced-positions
  - cycle-comparisons-at-least-all-pairs
  - cycle-cycles-replay
  - cycle-rows-consistent
  trace:
    path: steps
    adapter: cycle-starts
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of cycle sort, every key spread to its final place by the counts of smaller keys, returns an ascending list with every key as often as the input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its cycle, comparison and write counts.'
    case_theorems:
      file: cases.lean
      namespace: CycleSort
      title: 'Cycle sort, the reference cases stated to Lean'
      statement: 'cycleSort [{keys}] = [{sorted}]'
      proof: 'by apply cycleSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: "            loop {\n                c += 1;", replace: "            while false {\n                c += 1;" }
    editViolates: cycle-writes-are-misplaced-positions
    editLabel: the writes
    stepWord: Start
    lieViolates: [cycle-writes-are-misplaced-positions]
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons and array writes (a write puts one key in its final place)'
  best: 'n(n − 1)/2 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = keys not at their sorted position, and comparisons ≥ n(n − 1)/2'
  worst: 'at most n array writes'
claims:
  - id: reversed-writes-every-key-once
    statement: >-
      On Reversed at 128 keys every key is out of place, and cycle sort writes each of them exactly once: n = 128 array writes, the most it makes on any input of that size.
    readout: Array writes
    expect: { value: 128 }
    setup:
      params: { shape: reversed, n: 128 }
---

Follow the cycles of the permutation: take a key, count how many keys are smaller to find its final position, write it there, pick up the key it displaces, and continue until the cycle returns to its start.

Every key that is out of place is written exactly once, straight to its final position, and a key already in place is never written at all. That is the minimum possible: each misplaced key must be written at least once. Equal keys need care: before writing, the kernel skips past copies of the held key that already sit at the target, otherwise the cycle would never close.

Finding a final position costs a linear scan, and every start position is scanned, so the comparison version is quadratic on every input, Already sorted included. Start with Random permutation at n = 64 and watch the writes counter stay below n while the comparisons climb; Reversed at the same size breaks into cycles of two, each key trading places with its mirror, and Already sorted shows a full scan with no writes.

Selection sort also keeps exchanges low, at most n − 1, but it can move a key more than once; cycle sort writes each key at most once. The method makes sense where a write is far dearer than a read, for instance on memory that wears out with rewriting or when each record is large. With cheap writes any n log n method is faster. It sorts in place and is not stable.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 147 |
| `cycles` | 2 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 11 items] |
| `writes` | 9 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `cycles`, `n`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "start", "step", "writes"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cycle-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/cycle-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cycle-sort -` |
| Rhai | `cycle_sort(#{ … })` or `invoke("algoglyph.cycle-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.cycle-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_cycle-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
