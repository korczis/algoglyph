---
id: cartesian-tree-sort
title: Cartesian tree sort
taxonomy: sorting/trees
status: live
engine: array
labs:
  - sorting
sources:
  - id: vuillemin-1980
    ref: Cartesian trees introduced
  - id: levcopoulos-1989
    ref: the adaptive sort built on them
  - id: cormen-2022
    ref: "Chapter 6: Heapsort (binary heaps)"
tags:
  - sorting
  - search tree
  - adaptive
  - heap
complexity: n best, n log n average and worst; extra space n
related:
  - heapsort
  - mergesort-natural
  - smoothsort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: advanced
  prerequisites: [binary-heap, heapsort]
  objectives:
  - 'Run Already sorted or Reversed at 64 keys: 63 comparisons, n − 1, and 127 auxiliary writes, since the tree is one path.'
  - 'Run Organ pipe at 64 keys: 125 comparisons, 2n − 3, for an input that is neither ascending nor descending.'
  - 'Read the Comparisons readout when the Phase readout turns to the output: the build has made between n − 1 and 2n − 3 comparisons on every input; the rest belongs to the candidate heap.'
  misconceptions:
  - 'A sort that outputs through a binary heap pays n log n on every input; on Already sorted, Reversed and keys all equal this one makes n − 1 comparisons.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the comparisons, the widest queue and the auxiliary writes on eight keys that are already in order; then run it and read every row of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the output so a key is written changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = nodes[m];', replace: 'a[k] = nodes[m] + 1;' }
    violates: [sorted-is-permutation]
  - id: pop-equal-keys
    prompt: Let the stack pop a node whose key equals the new one, so the last of equal smallest keys becomes the root. The output is still sorted; run it and read how the independent oracle refuses the queue and the heap's counts.
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if nodes[top] > nodes[i] {', replace: 'if nodes[top] >= nodes[i] {' }
    violates: [cartesian-queue-follows-tree, cartesian-heap-replayed]
  - id: check-lies
    prompt: The same broken output with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = nodes[m];', replace: 'a[k] = nodes[m] + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: cartesian-keys-are-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: cartesian-tree-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - cartesian-build-comparisons-closed-form
  - cartesian-queue-follows-tree
  - cartesian-heap-replayed
  - cartesian-writes-are-output
  - cartesian-rows-consistent
  trace:
    path: steps
    adapter: cartesian-output-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own model, the Cartesian tree built by splits at the first smallest key and written out by merging its subtrees, returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, queue and write counts.
    case_theorems:
      file: cases.lean
      namespace: CartesianTreeSort
      title: Cartesian tree sort, the reference cases stated to Lean
      statement: cartesianTreeSort [{keys}] = [{sorted}]
      proof: by apply cartesianTreeSort_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[k] = nodes[m];', replace: 'a[k] = nodes[m] + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Output
    lieViolates: [sorted-is-permutation]
interaction: Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe, Already sorted) and how many Keys; the bars replay the build and then the output at the chosen Pace beside the Comparisons, Array writes, Auxiliary writes and Phase readouts, and New input when done draws a fresh list.
algorithm:
  properties:
    stable: false
    in_place: false
    comparison_based: true
bounds:
  model: 'comparisons (the build''s stack, then the candidate heap), array writes (one per key output) and auxiliary writes (the copied nodes and every change of the drawn candidate heap)'
  best: 'n − 1 comparisons and 2n − 1 auxiliary writes on Already sorted, Reversed and keys all equal; 2n − 3 comparisons on Organ pipe'
  average: 'the build between n − 1 and 2n − 3 comparisons on every input of n ≥ 2 keys; n array writes'
  worst: 'O(n log n); O(n log(Osc/n)) for an input of oscillation Osc (Levcopoulos and Petersson)'
claims:
  - id: organ-pipe-is-linear
    statement: >-
      On Organ pipe at 64 keys Cartesian tree sort makes 125 comparisons, 2n − 3: linear, although the input first rises and then falls.
    readout: Comparisons
    expect: { value: 125 }
    setup:
      params: { shape: organ-pipe, n: 64 }
---

Build the Cartesian tree of the input, whose root is the smallest key with the trees of the left and right parts below it, then output keys with a small binary heap that holds only the roots of the subtrees not yet output.

The Cartesian tree, introduced by Vuillemin, is a heap by key and a search tree by position at the same time: an in-order walk returns the input order. It is built in linear time with one left-to-right pass and a stack, because each key is pushed and popped at most once. The smallest key still to come is always the root of one of the pending subtrees, so the heap of candidates is only as large as the input is disordered.

Levcopoulos and Petersson turned this into heapsort adapted for presorted files. On ascending input the tree is a single path, the candidate heap never holds more than one key and the whole sort is linear; in the worst case each removal costs a logarithm of a heap that never exceeds n, which gives n log n. Start with Nearly sorted at n = 128, then Random permutation at the same size: the comparison counter shows how the cost follows the disorder.

The price is memory: child links for every key and a candidate heap that can grow towards n, so it does not sort in place, and the heap does not keep equal keys in input order, so it is not stable. On random data it is slower than heapsort; on data that arrives in locally monotone stretches it shows why adaptivity pays, the same lesson smoothsort teaches without extra memory.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 37 |
| `comparisons` | 43 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 12 items] |
| `widest_queue` | 4 |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `n`, `widest_queue`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "node", "queue", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cartesian-tree-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/cartesian-tree-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cartesian-tree-sort -` |
| Rhai | `cartesian_tree_sort(#{ … })` or `invoke("algoglyph.cartesian-tree-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.cartesian-tree-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_cartesian-tree-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
