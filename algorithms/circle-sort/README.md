---
id: circle-sort
title: Circle sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: bezemer-circlesort
    ref: the author's description
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
tags:
  - sorting
  - in-place
  - exchange
  - recursion
complexity: n log n best, unknown average and worst; extra space log n
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch each sweep compare keys in mirrored pairs round the circle, then in both halves, until a sweep exchanges nothing; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
  - mergesort-top-down
  - odd-even-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
  - 'Count the sweeps in the Phase readout: every sweep makes the same comparisons, so the Comparisons readout is the sweeps times one sweep''s.'
  - 'See Already sorted cost one sweep and no writes, (n/2) lg n comparisons when n is a power of two.'
  - 'Watch Reversed turned round by the very first circle: two sweeps and 2⌊n/2⌋ array writes.'
  misconceptions:
  - 'The number of sweeps is known to be logarithmic; the author claims it without a proof, and no analysis bounds it.'
  exercises:
  - id: predict-the-sweep
    prompt: 'Before you run it on seven keys, count the comparisons of one sweep: ⌈len/2⌉ for the whole circle, then for each half down to single keys. Then run it and read the comparisons of every row of the trace.'
    input: { keys: [7, 3, 6, 1, 5, 2, 4] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'this[h] = t;', replace: 'this[h] = this[l];' }
    violates: [sorted-is-permutation]
  - id: one-sweep-too-many
    prompt: 'Make the sort always run a second sweep before it stops. The output is still sorted; run it on keys already in order and read which counts the independent oracle refuses.'
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
    mutations:
    - { find: 'if r[1] == 0 {', replace: 'if r[1] == 0 && sweeps > 1 {' }
    violates: [circle-sweeps-until-quiet, circle-comparisons-per-sweep-from-n, circle-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'this[h] = t;', replace: 'this[h] = this[l];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: circle-keys-are-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: circle-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - circle-comparisons-per-sweep-from-n
  - circle-exchanges-replay
  - circle-sweeps-until-quiet
  - circle-writes-are-two-per-exchange
  - circle-rows-consistent
  trace:
    path: steps
    adapter: circle-sweeps
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: >-
      Lean proves, for its own model on natural numbers, that a sweep exchanging nothing finds the keys sorted, that every exchange adds to a bounded weighted sum so that the sweeps end, and hence that the result is the one ascending arrangement of the keys. Nothing proves that algorithm.rhai computes that model, nor the counts it reports, nor how few sweeps suffice; the Rhai is conformance-tested by the independent oracle and the reference cases.
    case_theorems:
      file: cases.lean
      namespace: CircleSort
      title: Circle sort, the reference cases stated to Lean
      statement: 'circleSort {keys} = {sorted}'
      proof: 'circleSort_eq (by decide +kernel)'
  cases: cases.json
  walk:
    edit: { find: 'this[h] = t;', replace: 'this[h] = this[l];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Sweep
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons, array writes (an exchange is two writes) and sweeps (the Phase readout)'
  best: 'one sweep and no writes (Already sorted); a sweep of n keys, n a power of two, makes (n/2) lg n comparisons'
  average: 'unknown; on every input, comparisons = sweeps × the comparisons of one sweep'
  worst: 'unknown'
claims:
  - id: sorted-one-sweep
    statement: >-
      On Already sorted at 512 keys circle sort makes one sweep of (n/2) lg n = 2,304 comparisons and stops: the sweep exchanged nothing.
    readout: Comparisons
    expect: { value: 2304 }
    setup:
      params: { shape: sorted, n: 512 }
---

Compare-exchange the first key with the last, the second with the second last, and so on to the middle; then do the same inside each half, down to single keys. Repeat whole sweeps until one makes no exchange.

The name comes from the author's diagrams, where the compared pairs form concentric circles. A segment of odd length has a middle key without a partner; the author's first version therefore sorted only lengths that are powers of two, and the fix compares the middle key with its right neighbour. Each exchange of an inverted pair, near or far, lowers the number of inversions by at least one, which is why the sweeps must eventually stop.

One sweep makes about (n/2) log n comparisons, so Already sorted costs a single sweep. Reversed is the showcase: the very first circle turns the whole array round. Start with Random permutation at n = 64 and count the sweeps, which is exactly the quantity nobody has bounded.

There is no peer-reviewed analysis. The author's page claims n log n log n, a logarithmic number of sweeps, without a proof, and the only easy upper bound from the inversion argument is very coarse; the average and worst case are therefore left unknown. It exchanges distant keys, so it is not stable, and the recursion needs a stack of depth log n.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 72 |
| `exchanges` | 14 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{"comparisons":24,"exchanges":10,"step":1}, {"comparisons":24,"exchanges":4,"step":2}, {"comparisons":24,"exchanges":0,"step":3}] |
| `sweeps` | 3 |
| `writes` | 28 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `sweeps`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.circle-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/circle-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.circle-sort -` |
| Rhai | `circle_sort(#{ … })` or `invoke("algoglyph.circle-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.circle-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_circle-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
