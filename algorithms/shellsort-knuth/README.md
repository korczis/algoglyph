---
id: shellsort-knuth
title: Shellsort, 3h + 1 increments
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
complexity: O(n^(3/2)) worst case for this sequence
related:
  - insertion-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - insertion-sort
  objectives:
  - 'Watch each h-sort move keys h places at a time, leaving the final 1-sort little to do.'
  - 'Count Σ(n − h) comparisons over the increments h < n and no writes on Already sorted.'
  - 'Measure the growth of the counters in the lab, the honest test of an increment sequence.'
  misconceptions:
  - 'The average case of the 3h + 1 sequence is proved; there is no proof of it, only of the worst case.'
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
  - id: doubling-increments
    prompt: Build the increments by h = 2h + 1 instead of h = 3h + 1. The output is still sorted, since the last pass is a full insertion sort; run it and read which properties the independent oracle refuses.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'h = 3 * h + 1;', replace: 'h = 2 * h + 1;' }
    violates: [shellsort-knuth-gaps-are-sequence, shellsort-knuth-rows-consistent]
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
  - { id: shellsort-knuth-keys-are-integers-1024, statement: 'keys is a list of at most 1024 integers, the package''s declared limit.' }
  oracle: shellsort-knuth-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - shellsort-knuth-gaps-are-sequence
  - shellsort-knuth-shifts-equal-chain-inversions
  - shellsort-knuth-comparisons-predicted
  - shellsort-knuth-writes-are-shifts-plus-moved
  - shellsort-knuth-rows-consistent
  trace:
    path: steps
    adapter: shellsort-knuth-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of Shellsort with Knuth's 3h + 1 increments returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its increments, comparison, shift and write counts.
    case_theorems:
      file: cases.lean
      namespace: ShellsortKnuth
      title: Shellsort with Knuth's 3h + 1 increments, the reference cases stated to Lean
      statement: shellsortKnuth [{keys}] = [{sorted}]
      proof: by apply shellsortKnuth_eq_of <;> decide +kernel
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
  properties:
    in_place: true
bounds:
  model: 'comparisons and array writes (a shift is one write)'
  best: 'Σ (n − h) comparisons over the increments h < n, and no writes (Already sorted)'
  worst: 'O(n^(3/2)) comparisons'
claims:
  - id: sorted-one-comparison-per-key-and-pass
    statement: >-
      On Already sorted at 128 keys Shellsort with Knuth's increments writes nothing and makes Σ (n − h) = 461 comparisons over h = 121, 40, 13, 4, 1.
    readout: Comparisons
    expect: { value: 461 }
    setup:
      params: { shape: sorted, n: 128 }
---

Insertion sort on keys h apart, for h = …, 40, 13, 4, 1: Knuth's increments.

Each h-sort moves keys far in few steps, so the final 1-sort (plain insertion sort) finds almost nothing left to do.

The measured growth exponent in the lab is the honest test of an increment sequence: there is no proof of its average case.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 1024 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 28 |
| `gaps` | [4, 1] |
| `n` | 12 |
| `shifts` | 15 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }] |
| `writes` | 26 |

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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-knuth) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/shellsort-knuth) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-knuth -` |
| Rhai | `shellsort_knuth(#{ … })` or `invoke("algoglyph.shellsort-knuth", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.shellsort-knuth/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_shellsort-knuth` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
