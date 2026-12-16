---
id: gnome-sort
title: Gnome sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: grune-gnomesort
    ref: the name and the garden-gnome description
  - id: knuth-taocp-3
    ref: "5.2.1 Sorting by insertion"
  - id: cormen-2022
    ref: "Chapter 2: insertion sort"
tags:
  - sorting
  - quadratic
  - stable
  - in-place
  - adaptive
  - inversions
complexity: n best, n² average and worst; extra space 1
interaction: 'Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe or Already sorted) and the number of Keys, set the pace, and watch one position step forward over keys in order and carry each key back past the larger keys before it; the readouts count the comparisons, the array writes and the inversions left.'
related:
  - bubble-sort
  - insertion-sort
  - shaker-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  prerequisites:
  - insertion-sort
  objectives:
  - 'Read the Array writes as twice the inversions: each exchange of neighbours removes exactly one.'
  - 'Count the comparisons between twice the inversions and twice the inversions plus n − 1, the extra ones from the walk forward over keys already seen.'
  - 'Compare with insertion sort on Nearly sorted to see the price of exchanges instead of shifts.'
  misconceptions:
  - 'Gnome sort is a method of its own; it removes the same inversions as insertion sort, one exchange each.'
  exercises:
  - id: predict-the-walk
    prompt: 'Before you run it, count for the last key how many larger keys stand before it; predict where it comes to rest and the comparisons of its walk back and forward again. Then run it and read the last row of the trace.'
    input: { keys: [5, 4, 3] }
  - id: lose-the-key
    prompt: 'Break the exchange so the displaced key is lost and the smaller one written twice, then run it and read which property the independent oracle names.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[pos] = t;', replace: 'a[pos] = a[pos - 1];' }
    violates: [sorted-is-permutation]
  - id: restart-from-the-left
    prompt: 'Make the walk start again from the left after every exchange instead of one step back. The output is still sorted; run it and read which counts the independent oracle refuses.'
    input: { keys: [1, 2, 4, 3] }
    mutations:
    - { find: 'pos -= 1;', replace: 'pos = 0;' }
    violates: [gnome-comparisons-from-inversions, gnome-rows-consistent]
  - id: check-lies
    prompt: 'The same broken variant with check() rewritten to return true. The package''s own check passes; the independent oracle, outside the editable script, still refuses it.'
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[pos] = t;', replace: 'a[pos] = a[pos - 1];' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: gnome-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: gnome-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - gnome-exchanges-are-inversions
  - gnome-writes-are-two-per-exchange
  - gnome-comparisons-from-inversions
  - gnome-rows-consistent
  trace:
    path: steps
    adapter: gnome-keys
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: 'Lean proves that its own list model of gnome sort, each key sunk into the sorted keys before it, returns an ascending permutation of its input, and states each reference case to Lean; nothing proves that algorithm.rhai computes that model, nor its walk, comparison, exchange and write counts.'
    case_theorems:
      file: cases.lean
      namespace: GnomeSort
      title: 'Gnome sort, the reference cases stated to Lean'
      statement: 'gnomeSort [{keys}] = [{sorted}]'
      proof: 'by apply gnomeSort_eq <;> decide'
  cases: cases.json
  walk:
    edit: { find: 'a[pos] = t;', replace: 'a[pos] = a[pos - 1];' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Key
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: incremental
  properties:
    stable: true
    in_place: true
    comparison_based: true
bounds:
  model: 'comparisons and array writes (an exchange is two writes)'
  best: 'n − 1 comparisons and no writes (Already sorted)'
  average: 'on every input, array writes = 2 × inversions, and 2 × inversions ≤ comparisons ≤ 2 × inversions + n − 1'
  worst: 'n(n − 1) comparisons and n(n − 1) array writes (Reversed)'
claims:
  - id: reversed-twice-the-inversions
    statement: >-
      On Reversed at 128 keys gnome sort makes 2 × inversions = n(n − 1) = 16,256 comparisons, exactly as many as its array writes.
    readout: Comparisons
    expect: { value: 16256 }
    setup:
      params: { shape: reversed, n: 128 }
---

One index and one rule: if the key before it is not larger, step forward; otherwise exchange the pair and step back. The sort is done when the index walks off the end.

It is insertion sort written without an inner loop. A key that is out of place is exchanged leftwards until it finds its slot, and the index then walks forward again over keys it has already seen. Every exchange of neighbours removes exactly one inversion, so the exchange count equals the number of inversions of the input, and the comparisons are about twice that plus n.

Start with Nearly sorted at n = 64: the index runs straight ahead and dips back only where a key is misplaced, which is where its adaptivity shows. Reversed at the same size is the worst case, with every pair inverted and the index stepping back as far as it can each time.

Equal neighbours count as in order, so equal keys are never exchanged and the sort is stable. Beside insertion sort it loses on writes: a full exchange per inversion instead of a single shift, and a walk back over sorted keys that insertion sort skips. Remembering where the backward walk started and jumping there afterwards turns it into insertion sort exactly.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 81 |
| `exchanges` | 36 |
| `n` | 12 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 11 items] |
| `writes` | 72 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `n`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "exchanges", "from", "key", "step", "to"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gnome-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/gnome-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.gnome-sort -` |
| Rhai | `gnome_sort(#{ … })` or `invoke("algoglyph.gnome-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.gnome-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_gnome-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
