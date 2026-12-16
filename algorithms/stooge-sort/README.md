---
id: stooge-sort
title: Stooge sort
taxonomy: sorting/esoteric
status: live
engine: custom
sources:
  - id: cormen-2009
    ref: an end-of-chapter problem on stooge sort
  - id: cormen-2022
    ref: "Chapter 4: the master method"
  - id: broder-1984
    ref: the slower slowsort
tags:
  - sorting
  - esoteric
  - in-place
  - recursion
  - deterministic
complexity: n^2.71 in every case; extra space log n
related:
  - bubble-sort
  - mergesort-top-down
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites: [mergesort-top-down]
  objectives:
  - 'Read comparisons, counted live at the end of a run at 24 keys: 3,280 of 3,280, C(n) = 1 + 3·C(n − ⌊n/3⌋), whatever the input shape.'
  - 'Choose Already sorted: all of the comparisons and no swap.'
  - 'Compare the growth exponent fitted to the kernel with the master theorem''s log 3 / log 1.5 = 2.7095 beside it; for even n, 1.5n keys cost exactly 3·C(n) + 1.'
  misconceptions:
  - 'Recursion on overlapping thirds is as good as mergesort''s halves; three calls on two thirds give n^2.7095, worse than every quadratic sort.'
  exercises:
  - id: sorted-costs-the-same
    prompt: Before you run it, predict the comparisons, the swaps and the deepest call on ten keys that are already in order; then run it and compare with the reference request, whose keys are scrambled.
    input: { keys: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }
  - id: round-the-thirds-up
    prompt: Round the third up instead of down, so each call works on fewer than two thirds of its range; run it and read which properties the independent oracle names.
    input: { keys: [0, 2, 1, 3] }
    mutations:
    - { find: 'let third = size / 3;', replace: 'let third = (size + 2) / 3;' }
    violates: [sorted-is-ascending, agrees-with-reference-sort, stooge-comparisons-recurrence]
  - id: swap-equal-keys
    prompt: Make a call swap its ends when they are equal too. The output is still sorted; run it on equal keys and read which properties the oracle refuses.
    input: { keys: [5, 5, 5, 5] }
    mutations:
    - { find: 'if a[lo] > a[hi] {', replace: 'if a[lo] >= a[hi] {' }
    violates: [stooge-swaps-remove-inversions, stooge-swap-rows-replay]
  - id: check-lies
    prompt: The same thirds rounded up with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [0, 2, 1, 3] }
    mutations:
    - { find: 'let third = size / 3;', replace: 'let third = (size + 2) / 3;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-ascending, agrees-with-reference-sort, stooge-comparisons-recurrence]
interaction: Choose the input shape and how many keys, up to 128; the run steps through the calls on an explicit stack, drawing the range of the current call and the calls waiting, while the chart adds this run's comparisons to the kernel's counts, the recurrence and the power n^2.71.
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: stooge-keys-integers-32, statement: 'keys is a list of at most 32 integers, the package''s declared limit: 9,841 calls at 32 keys.' }
  oracle: stooge-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - stooge-comparisons-recurrence
  - stooge-depth-recurrence
  - stooge-swaps-remove-inversions
  - stooge-swap-rows-replay
  trace:
    path: steps
    adapter: stooge-swaps
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of stooge sort returns a permutation of its input, that its comparison count is the recurrence C(n) = 1 + 3·C(n − ⌊n/3⌋), and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, and that the model's output is ascending on every input is not proved, only on the reference cases.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.StoogeSort
      title: Stooge sort, the reference cases stated to Lean
      statement: 'stoogeSort [{keys}] = [{sorted}] ∧ calls ([{keys}] : List Int).length = {comparisons}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if size >= 3 {', replace: 'if size >= 4 {' }
    editViolates: stooge-comparisons-recurrence
    editLabel: the call recurrence
    stepWord: Swap
    lieViolates: [sorted-is-ascending, stooge-comparisons-recurrence]
algorithm:
  paradigm: divide-and-conquer
  properties:
    stable: false
claims:
  - id: comparisons-equal-the-recurrence
    statement: >-
      A completed run on 24 keys makes exactly 3,280 comparisons, C(24) of C(n) = 1 + 3·C(n −
      ⌊n/3⌋), whatever the keys; read on the third completed run of Random permutations.
    readout: last completed run
    expect: { value: 3280 }
    setup:
      params: { n: 24, shape: random, runs: 3 }
bounds:
  model: 'comparisons (one per call) and swaps, counted live'
  best: 'no swap on Already sorted'
  average: 'exactly C(n) = 1 + 3·C(n − ⌊n/3⌋) comparisons on every input of n ≥ 3 keys, 1 for n = 2 (algorithms/stooge-sort/tests/plate-stooge-sort.test.ts, against the kernel); at most as many swaps as the input has inversions'
  worst: 'Θ(n^(log 3 / log 1.5)) by the master method (Cormen et al.); C(1.5n) = 3·C(n) + 1 for even n'
---

Exchange the first and last keys if they are out of order; then, for three or more keys, recursively sort the first two thirds, the last two thirds, and the first two thirds again.

It is always correct: after the first call the largest keys of the front part sit in its upper third, inside the range of the second call, which therefore carries the largest third of the whole range to the end. The cost follows T(n) = 3T(2n/3) + Θ(1), and the master method gives Θ(n^(log 3 / log 1.5)), about n^2.71: worse than every quadratic sort, and the same on every input, because the comparisons never depend on the keys.

Cormen and colleagues pose it as a textbook problem, credited with a wink to fictional professors named after the Three Stooges; it exercises a correctness proof by induction with careful rounding of the thirds and a recurrence with an unusual exponent. Its original author is unknown. Three calls on two thirds push the exponent above 2, where mergesort's two calls on halves give n log n: the contrast is the lesson.

This is a bespoke plate: at the array engine's largest size the run takes tens of millions of comparisons, too many to record and replay as a trace. The plate caps n at 128 keys, lets the reader choose the input shape, and runs the kernel's recursion step by step on an explicit stack, drawing the calls that wait on it. The chart plots, on log-log axes, the comparisons the compiled kernel counts for every n up to the chosen one, the exact recurrence C(n) = 1 + 3·C(n − ⌊n/3⌋), this run's count as it rises, and n^(log 3 / log 1.5) through the chosen n; the readouts give the exponent fitted to the kernel's counts. The rounding of the thirds makes the curve a staircase around the power. Try Already sorted too: stooge sort does all of its work without changing anything.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [9, 3, 7, 1, … 10 items] | at most 32 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 364 |
| `max_depth` | 5 |
| `n` | 10 |
| `sorted` | [0, 1, 2, 3, … 10 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 14 items] |
| `swaps` | 14 |
| `writes` | 28 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `max_depth`, `n`, `swaps`, `writes`
- a chart of `sorted`
- a table of `steps` (["call_no", "depth", "hi", "high", "lo", "low"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.stooge-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/stooge-sort) |
| CLI | `echo '{"keys":[9,3,7,1,8,2,6,4,5,0]}' \| just capabilities invoke algoglyph.stooge-sort -` |
| Rhai | `stooge_sort(#{ … })` or `invoke("algoglyph.stooge-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.stooge-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_stooge-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
