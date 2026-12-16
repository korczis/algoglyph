---
id: shellsort-sedgewick
title: Shellsort, Sedgewick increments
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
  - shellsort
  - in-place
  - increments
complexity: O(n^(4/3)) worst case
related:
  - shellsort-knuth
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - shellsort-knuth
  objectives:
  - 'Run the insertion passes of Sedgewick''s increments 1, 8, 23, 77, 281, … and compare the counters with those of the 3h + 1 sequence on one input in the lab.'
  - 'Count Σ(n − h) comparisons over its increments h < n and no writes on Already sorted.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the increments, the comparisons and the writes on eight keys that are already in order; then run it and read every pass of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the drop so a moved key is written back changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j] = v;', replace: 'a[j] = v + 1;' }
    violates: [sorted-is-permutation]
  - id: equal-keys-pass
    prompt: Make each h-sort move a key past an equal one too, by stopping only at a strictly smaller key. The output is still sorted; run it and read which counts the independent oracle refuses.
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if !(v < u) {', replace: 'if !(v <= u) {' }
    violates: [shellsort-sedgewick-shifts-equal-chain-inversions, shellsort-sedgewick-rows-consistent]
  - id: check-lies
    prompt: The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j] = v;', replace: 'a[j] = v + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: shellsort-sedgewick-keys-are-integers-1024, statement: 'keys is a list of at most 1024 integers, the package''s declared limit.' }
  oracle: shellsort-sedgewick-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - shellsort-sedgewick-gaps-are-sequence
  - shellsort-sedgewick-shifts-equal-chain-inversions
  - shellsort-sedgewick-comparisons-predicted
  - shellsort-sedgewick-writes-are-shifts-plus-moved
  - shellsort-sedgewick-rows-consistent
  trace:
    path: steps
    adapter: shellsort-sedgewick-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of Shellsort with Sedgewick's increments returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its increments, comparison, shift and write counts.
    case_theorems:
      file: cases.lean
      namespace: ShellsortSedgewick
      title: Shellsort with Sedgewick's increments, the reference cases stated to Lean
      statement: shellsortSedgewick [{keys}] = [{sorted}]
      proof: by apply shellsortSedgewick_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[j] = v;', replace: 'a[j] = v + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Pass
    lieViolates: [sorted-is-permutation]
interaction: Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe, Already sorted) and how many Keys; the bars replay every h-sort at the chosen Pace beside the Comparisons, Array writes and Inversions left readouts, and New input when done draws a fresh list.
algorithm:
  paradigm: iterative-refinement
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'Σ (n − h) comparisons over the increments h < n, and no writes (Already sorted)'
  worst: 'O(n^(4/3)) comparisons'
claims:
  - id: sorted-one-comparison-per-key-and-pass
    statement: >-
      On Already sorted at 128 keys Shellsort with Sedgewick's increments writes nothing and makes Σ (n − h) = 403 comparisons over h = 77, 23, 8, 1.
    readout: Comparisons
    expect: { value: 403 }
    setup:
      params: { shape: sorted, n: 128 }
---

Shellsort with the increments 1, 8, 23, 77, 281, … = 4^k + 3·2^(k−1) + 1.

The same insertion passes as 3h + 1, with a sequence whose worst case is provably lower; compare their counters on the same input in the lab.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 30 |
| `gaps` | [8, 1] |
| `n` | 12 |
| `shifts` | 19 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }] |
| `writes` | 29 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `n`, `shifts`, `writes`
- a chart of `gaps`
- a chart of `sorted`
- a table of `steps` (["comparisons", "gap", "shifts", "step", "writes"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-sedgewick) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-sedgewick) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-sedgewick -` |
| Rhai | `shellsort_sedgewick(#{ … })` or `invoke("algoglyph.shellsort-sedgewick", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-sedgewick/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-sedgewick` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
