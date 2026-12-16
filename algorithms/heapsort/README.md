---
id: heapsort
title: Heapsort
taxonomy: sorting/priority-queues
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - heap
  - priority queue
  - in-place
complexity: 2 n lg n compares worst case, in place
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites: [binary-heap]
  objectives:
  - 'Run Reversed: the input is already a max-heap, so the construction makes n − 1 comparisons and no write before the first exchange.'
  - 'Read the Comparisons at 512 keys: 7,604 on Random permutation, 7,958 on Already sorted, and never more than 2n⌊lg n⌋ = 9,216 on any input.'
  - 'Explain why building the heap bottom-up costs fewer than 2n comparisons, while each of the n − 1 removals costs up to two per level.'
  misconceptions:
  - 'Sorted input makes heapsort faster; at 512 keys Already sorted costs 7,958 comparisons, more than the 7,604 of Random permutation.'
  exercises:
  - id: reversed-is-a-heap
    prompt: Before you run it, predict the construction's comparisons and exchanges on twelve keys in descending order; then run it and read the build counts and every removal row.
    input: { keys: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1] }
  - id: sink-to-the-smaller-child
    prompt: Break the sink so a parent moves towards its smaller child, then run it and read which properties the independent oracle names.
    input: { keys: [19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27] }
    mutations:
    - { find: 'if this[j - 1] < this[j] {', replace: 'if this[j - 1] > this[j] {' }
    violates: [heap-is-max-heap, sorted-is-ascending, agrees-with-reference-sort]
  - id: forget-the-root-exchange
    prompt: Leave the exchange of the root with the last key out of the running total, as if only the sink's exchanges cost writes. The list is still sorted; run it and read which counts the oracle refuses.
    input: { keys: [19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27] }
    mutations:
    - { find: 'x += 1 + r[1];', replace: 'x += r[1];' }
    violates: [heap-removals-replay, heap-work-matches-reference]
  - id: check-lies
    prompt: The same broken sink with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27] }
    mutations:
    - { find: 'if this[j - 1] < this[j] {', replace: 'if this[j - 1] > this[j] {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [heap-is-max-heap, sorted-is-ascending, agrees-with-reference-sort]
interaction: Choose the input shape and how many keys; the bars show the construction sinking every parent into a max-heap, then each removal exchanging the root with the last key of the heap and sinking the key that replaced it, with the comparisons and writes counted live.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: heapsort-keys-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: heapsort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - heap-is-max-heap
  - heap-removals-replay
  - heap-work-matches-reference
  - heap-within-bounds
  - heap-writes-twice-exchanges
  trace:
    path: steps
    adapter: heap-removals
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of heapsort's removal phase, which takes the largest key left and places it after the rest, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its heap, its sink or its counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Heapsort
      title: Heapsort, the reference cases stated to Lean
      statement: hsort [{keys}] = [{sorted}]
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if this[j - 1] < this[j] {', replace: 'if this[j - 1] > this[j] {' }
    editViolates: heap-is-max-heap
    editLabel: the heap property
    stepWord: Removal
    lieViolates: [heap-is-max-heap, sorted-is-ascending]
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
bounds:
  model: 'comparisons and array writes (every write is half of an exchange; no auxiliary write)'
  average: 'the heap construction at most 2n − 2ν(n) − e₂(n) < 2n comparisons (ν(n) the 1-bits of n, e₂(n) its trailing zero bits), reached by some permutation of every size up to 8, and n − 1 with no write on Reversed; keys all equal 3n − 6 comparisons and 2(n − 1) array writes for n ≥ 3'
  worst: 'at most 2n⌊lg n⌋ comparisons on any input'
claims:
  - id: sorted-costs-more
    statement: >-
      On Already sorted at 512 keys heapsort makes more than the 7,604 comparisons it needs on Random permutation.
    readout: Comparisons
    expect: { above: 7604 }
    setup:
      params: { shape: sorted, n: 512 }
---

Build a max-heap bottom-up, then repeatedly exchange the maximum to the end and restore the heap.

The first phase leaves a rough slope, largest keys towards the left; the second phase peels the maximum off the root and sinks the key that replaced it.

It never needs extra memory and never goes quadratic, but its long jumps across the array are why quicksort usually beats it in practice.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [19, 7, 42, 3, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `build_comparisons` | 15 |
| `build_exchanges` | 6 |
| `comparisons` | 48 |
| `exchanges` | 34 |
| `heap` | [42, 30, 36, 8, … 12 items] |
| `n` | 12 |
| `sorted` | [2, 3, 7, 8, … 12 items] |
| `steps` | [{"comparisons":4,"exchanges":3,"heap_size":11,"removed":42}, {"comparisons":5,"exchanges":4,"heap_size":10,"removed":36}, {"comparisons":4,"exchanges":3,"heap_size":9,"removed":30}, {"comparisons":4,"exchanges":3,"heap_size":8,"removed":27}, … 11 items] |
| `writes` | 68 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `build_comparisons`, `build_exchanges`, `comparisons`, `exchanges`, `n`, `writes`
- a chart of `heap`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "heap_size", "removed"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.heapsort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/heapsort) |
| CLI | `echo '{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}' \| just capabilities invoke algoglyph.heapsort -` |
| Rhai | `heapsort(#{ … })` or `invoke("algoglyph.heapsort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.heapsort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_heapsort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
