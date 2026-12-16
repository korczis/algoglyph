---
id: exchange-sort
title: Exchange sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: knuth-taocp-3
    ref: "5.2.2 Sorting by exchanging"
  - id: astrachan-2003
    ref: the unsettled naming of early exchange sorts
tags:
  - sorting
  - quadratic
  - in-place
  - exchange
complexity: n² in every case; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch each position be compared with every later one, taking the smaller key each time; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
  - insertion-sort
  - selection-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Count n(n − 1)/2 comparisons on every input: only the writes depend on the data.'
  - 'See the Array writes stay at most twice the inversions, from none on Already sorted to n(n − 1) on Reversed.'
  - 'Compare with selection sort, which makes the same comparisons with at most one exchange per position.'
  misconceptions:
  - 'Exchanging a distant inverted pair can leave more inversions than before; it creates some with the keys between them, yet always removes at least one in total.'
  exercises:
  - id: predict-the-exchanges
    prompt: 'Before you run it, walk the keys after position 0 and count the times a key smaller than every one before it appears: that is the first scan''s exchanges. Then run it and compare with the first row of the trace.'
    input: { keys: [5, 3, 1] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j] = t;', replace: 'a[j] = a[i];' }
    violates: [sorted-is-permutation]
  - id: exchange-equal-keys
    prompt: 'Make the scan exchange on equal keys too. The output is still sorted; run it on keys with repeats and read which counts the independent oracle refuses.'
    input: { keys: [3, 1, 3, 2, 1, 3] }
    mutations:
    - { find: 'if a[j] < a[i] {', replace: 'if a[j] <= a[i] {' }
    violates: [exchange-exchanges-are-running-minima, exchange-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[j] = t;', replace: 'a[j] = a[i];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: exchange-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: exchange-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - exchange-comparisons-are-all-pairs
  - exchange-exchanges-are-running-minima
  - exchange-writes-are-two-per-exchange
  - exchange-writes-within-twice-inversions
  - exchange-rows-consistent
  trace:
    path: steps
    adapter: exchange-positions
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of exchange sort, each position taking the minimum of the keys from it onwards, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange and write counts.'
    case_theorems:
      file: cases.lean
      namespace: ExchangeSort
      title: 'Exchange sort, the reference cases stated to Lean'
      statement: 'exchangeSort [{keys}] = [{sorted}]'
      proof: 'by apply exchangeSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[j] = t;', replace: 'a[j] = a[i];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Position
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: incremental
  properties:
    stable: false
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n(n − 1)/2 comparisons and no writes (Already sorted)'
  average: 'on every input, n(n − 1)/2 comparisons and at most 2 × inversions array writes'
  worst: 'n(n − 1)/2 comparisons and n(n − 1) array writes (Reversed)'
claims:
  - id: quadratic-on-every-input
    statement: >-
      On Random permutation at 128 keys exchange sort makes n(n − 1)/2 = 8,128 comparisons, as on every input of that size: it compares every pair of positions once.
    readout: Comparisons
    expect: { value: 8128 }
    setup:
      params: { shape: random, n: 128 }
---

For each position i, compare the key there with every key to its right and exchange the two whenever the right one is smaller; after the inner loop, position i holds the minimum of the rest.

The name is not settled: early papers used "sorting by exchange" for what is now called bubble sort, and Knuth uses exchange sorting for the whole class of methods that keep exchanging inverted pairs until none remains. Here it names the naive variant that also exchanges distant pairs. An exchange of a distant inverted pair can create new inversions with the keys between them, but it always lowers the total by at least one, which is why the method terminates.

Both loops always run to the end, so every input costs n(n − 1)/2 comparisons; only the number of exchanges depends on the data, from none on Already sorted to as many as the comparisons. Start with Random permutation at n = 32 and compare the writes with selection sort, which makes the same comparisons but a single exchange per position.

It is not stable: exchanging the key at i with a smaller key far away can carry it past an equal key. Restricting the exchanges to neighbours gives bubble sort, which is stable; replacing the running exchanges by one exchange with the minimum gives selection sort.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 66 |
| `exchanges` | 35 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 11 items] |
| `writes` | 70 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "key", "position", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.exchange-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/exchange-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.exchange-sort -` |
| Rhai | `exchange_sort(#{ … })` or `invoke("algoglyph.exchange-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.exchange-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_exchange-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
