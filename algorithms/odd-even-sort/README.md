---
id: odd-even-sort
title: Odd-even transposition sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: habermann-1972
    ref: the proof that n rounds always suffice
  - id: knuth-taocp-3
    ref: "5.3.4 Networks for sorting"
tags:
  - sorting
  - quadratic
  - stable
  - in-place
  - adaptive
  - parallel
  - brick sort
complexity: n best, n² average and worst; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch odd and even rounds order their disjoint pairs of neighbours until an odd and an even round both exchange nothing; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
  - shaker-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - bubble-sort
  objectives:
  - 'Count the Rounds readout: every exchange falls within the first n rounds, and the run stops after at most 2⌈n/2⌉ + 2.'
  - 'Read the Array writes as twice the inversions, as in bubble sort.'
  - 'See Already sorted end after two rounds and n − 1 comparisons.'
  misconceptions:
  - 'Parallel rounds make the total work smaller; on one processor it stays quadratic, and only the rounds are few.'
  exercises:
  - id: predict-the-rounds
    prompt: 'Before you run it on eight keys in reverse order, predict the comparisons of an odd and an even round together and the total exchanges. Then run it and read every round of the trace.'
    input: { keys: [8, 7, 6, 5, 4, 3, 2, 1] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[i + 1] = t;', replace: 'a[i + 1] = a[i];' }
    violates: [sorted-is-permutation]
  - id: even-round-first
    prompt: 'Make every pair of rounds start with the even pairs. The output is still sorted; run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'for start in [1, 0] {', replace: 'for start in [0, 1] {' }
    violates: [odd-even-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[i + 1] = t;', replace: 'a[i + 1] = a[i];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 2
  runtime:
    mode: live
  preconditions:
  - { id: odd-even-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: odd-even-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - odd-even-exchanges-are-inversions
  - odd-even-writes-are-two-per-exchange
  - odd-even-comparisons-per-round-pair
  - odd-even-rounds-replay
  - odd-even-last-exchange-within-n
  - odd-even-rows-consistent
  trace:
    path: steps
    adapter: odd-even-rounds
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of odd-even transposition sort, n pairs of rounds, returns an ascending permutation of any input with the same count of every key; nothing proves that algorithm.rhai computes that model, that its earlier stop is sound, nor its round, comparison, exchange and write counts.
    case_theorems:
      file: cases.lean
      namespace: OddEvenSort
      title: Odd-even transposition sort, the reference cases stated to Lean
      statement: 'oddEvenSort {keys} = {sorted}'
      proof: 'by decide +kernel'
  cases: cases.json
  walk:
    edit: { find: 'a[i + 1] = t;', replace: 'a[i + 1] = a[i];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Round
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: iterative-refinement
  properties:
    stable: true
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons, array writes (an exchange is two writes) and rounds'
  best: '2 rounds, n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = 2 × inversions'
  worst: 'the last exchange within the first n rounds, and at most 2⌈n/2⌉ + 2 rounds before the run stops'
claims:
  - id: sorted-two-rounds
    statement: >-
      On Already sorted at 128 keys odd-even transposition sort stops after 2 rounds, an odd and an even phase that exchange nothing, with n − 1 = 127 comparisons.
    readout: Rounds
    expect: { value: 2 }
    setup:
      params: { shape: sorted, n: 128 }
---

Alternate two kinds of round over neighbouring pairs: counting positions from 0, the odd round compares (1, 2), (3, 4), …, the even round (0, 1), (2, 3), …, and every pair out of order is exchanged; the run begins with an odd round.

The pairs of one round never overlap, so on a row of processors each round takes constant time and n rounds always sort n keys; Habermann proved this bound by induction. As a network it uses only comparators between neighbours, which is why it maps onto a linear array of simple cells. On one processor it compares the same neighbouring pairs as bubble sort in a different order, and exchanges exactly as many times as the input has inversions.

The sequential version here stops after an odd and an even round in a row make no exchange, so Already sorted costs two rounds. Try Random permutation at n = 64 and count the rounds: the work stays quadratic, which is the price of the regularity that makes it parallel.

It is stable, because only neighbours are exchanged and only when strictly out of order. For sorting large inputs in parallel, networks that also compare distant keys, such as bitonic sort and Batcher's merge, reach depth of order log² n instead of n.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 77 |
| `exchanges` | 36 |
| `last_exchange_round` | 11 |
| `n` | 12 |
| `rounds` | 14 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{"comparisons":5,"exchanges":3,"start":1,"step":1}, {"comparisons":6,"exchanges":6,"start":0,"step":2}, {"comparisons":5,"exchanges":5,"start":1,"step":3}, {"comparisons":6,"exchanges":4,"start":0,"step":4}, … 14 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `last_exchange_round`, `n`, `rounds`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "start", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.odd-even-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/odd-even-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.odd-even-sort -` |
| Rhai | `odd_even_sort(#{ … })` or `invoke("algoglyph.odd-even-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.odd-even-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_odd-even-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
