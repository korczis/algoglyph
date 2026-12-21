---
id: comb-sort
title: Comb sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: dobosiewicz-1980
    ref: the original proposal
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
  - id: sedgewick-1996
    ref: h-bubble variants among Shellsort's relatives
tags:
  - sorting
  - exchange
  - gaps
  - in-place
complexity: n log n best, average unknown, n² worst; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch bubble passes over keys a shrinking gap apart, the gap divided by 1.3 before every pass until it is 1; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
  - shaker-sort
  - shellsort-knuth
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - bubble-sort
  objectives:
  - 'Watch long exchanges across a wide gap give way to short ones as the gap shrinks by the factor 1.3.'
  - 'Count on Already sorted one pass of n − g comparisons per gap g and no writes at all.'
  - 'Count the passes in the Phase readout, one per gap, and the extra passes at gap 1 that the final bubble phase needs.'
  misconceptions:
  - 'The shrink factor 1.3 is an analysed optimum; it is a common empirical choice.'
  exercises:
  - id: predict-the-gaps
    prompt: 'Before you run it on sixteen keys, write down the gaps: start at 16 and take ⌊10g/13⌋ until it is 1. Then run it and compare with the gap of every row of the trace.'
    input: { keys: [15, 3, 9, 0, 12, 6, 14, 1, 8, 11, 2, 13, 5, 10, 4, 7] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[i + gap] = t;', replace: 'a[i + gap] = a[i];' }
    violates: [sorted-is-permutation]
  - id: shrink-by-1-2
    prompt: 'Make the gap shrink by 1.2 instead of 1.3. The output is still sorted; run it and read which properties the independent oracle names.'
    input: { keys: [15, 3, 9, 0, 12, 6, 14, 1, 8, 11, 2, 13, 5, 10, 4, 7] }
    mutations:
    - { find: 'gap = gap * 10 / 13;', replace: 'gap = gap * 10 / 12;' }
    violates: [comb-gaps-shrink-by-13-tenths, comb-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[i + gap] = t;', replace: 'a[i + gap] = a[i];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: comb-keys-are-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: comb-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - comb-gaps-shrink-by-13-tenths
  - comb-comparisons-are-n-minus-gap
  - comb-exchanges-replay
  - comb-writes-are-two-per-exchange
  - comb-rows-consistent
  trace:
    path: steps
    adapter: comb-passes
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own model of comb sort, gapped passes then bubble passes until one exchanges nothing, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its gaps, comparison, exchange and write counts.'
    case_theorems:
      file: cases.lean
      namespace: CombSort
      title: 'Comb sort, the reference cases stated to Lean'
      statement: 'combSort [{keys}] = [{sorted}]'
      proof: 'by apply combSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[i + gap] = t;', replace: 'a[i + gap] = a[i];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Pass
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons, array writes (an exchange is two writes) and passes (the Phase readout)'
  best: 'no writes on Already sorted, and n − g comparisons for each gap g = ⌊10g/13⌋ from g = n down to 1'
  average: 'unknown (no analysis)'
  worst: 'O(n²), from the passes with gap 1'
claims:
  - id: sorted-one-pass-per-gap
    statement: >-
      On Already sorted at 128 keys comb sort writes nothing and makes Σ (n − g) = 1,400 comparisons, one pass for each of the 14 gaps g = ⌊10g/13⌋ from 128 down to 1.
    readout: Comparisons
    expect: { value: 1400 }
    setup:
      params: { shape: sorted, n: 128 }
---

Bubble sort over keys a gap apart: compare and exchange pairs h positions away, shrink h by a constant factor after each pass, and finish with ordinary bubble passes once h reaches 1.

The gap exists for the turtles. Bubble sort moves a small key near the right end one place per pass; one exchange across a gap of h removes many inversions at once, the same idea Shellsort applies with full insertion sorts at each gap. Start with Random permutation at n = 64 and watch the long early exchanges give way to short ones.

The shrink factor 1.3 that most implementations use is a common choice, not an analysed result. Passes with a gap above 1 are logarithmic in number, so Already sorted costs on the order of n log n comparisons and no exchanges; the quadratic upper bound comes only from the final bubble phase.

There is no known average-case analysis: Sedgewick's survey lists variants that replace each h-sort with a single bubble-type pass among the relatives of Shellsort whose average behaviour is known only from experiments. Exchanges across a gap can jump over an equal key, so comb sort is not stable; compare it in the lab against both bubble sort and Shellsort to place it between them.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 58 |
| `exchanges` | 17 |
| `gaps` | [9, 6, 4, 3, … 7 items] |
| `n` | 12 |
| `passes` | 7 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{"comparisons":3,"exchanges":1,"gap":9,"step":1}, {"comparisons":6,"exchanges":1,"gap":6,"step":2}, {"comparisons":8,"exchanges":6,"gap":4,"step":3}, {"comparisons":9,"exchanges":1,"gap":3,"step":4}, … 7 items] |
| `writes` | 34 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `passes`, `writes`
- a chart of `gaps`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "gap", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/comb-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.comb-sort -` |
| Rhai | `comb_sort(#{ … })` or `invoke("algoglyph.comb-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.comb-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_comb-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
