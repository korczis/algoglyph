---
id: two-way-insertion-sort
title: Two-way insertion sort
taxonomy: sorting/elementary
status: live
engine: array
labs:
  - sorting
sources:
  - id: knuth-taocp-3
    ref: "5.2.1 Sorting by insertion"
  - id: bender-2006
    ref: gapped insertion, the idea carried further
tags:
  - sorting
  - insertion
  - quadratic
  - adaptive
  - online
complexity: n best, n² average and worst; extra space n
related:
  - binary-insertion-sort
  - insertion-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - insertion-sort
  objectives:
  - 'Watch the run spread from the middle of the auxiliary strip in both directions, each key shifting the shorter side.'
  - 'Count n auxiliary writes on Already sorted and on Reversed, where every key lands at an end of the run without a shift.'
  - 'Count exactly n array writes on every input, the copy back from the output area.'
  misconceptions:
  - 'Growing in both directions changes the growth of the shifts; it saves a constant factor, and they stay quadratic.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the comparisons, shifts and auxiliary writes on eight keys that are already in order; then run it and read every row of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the drop on the right side so a key is written into the block changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'key[pos] = x;', replace: 'key[pos] = x + 1;' }
    violates: [sorted-is-permutation]
  - id: shift-the-longer-side
    prompt: Make every insertion open the longer side of the block instead of the shorter one. The output is still sorted; run it and read which counts the independent oracle refuses.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'if pos - lo < hi - pos {', replace: 'if pos - lo > hi - pos {' }
    violates: [two-way-shifts-take-the-shorter-side, two-way-rows-consistent]
  - id: check-lies
    prompt: The same broken drop with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'key[pos] = x;', replace: 'key[pos] = x + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: two-way-keys-are-integers-256, statement: 'keys is a list of at most 256 integers, the package''s declared limit.' }
  oracle: two-way-insertion-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - two-way-comparisons-are-probes
  - two-way-shifts-take-the-shorter-side
  - two-way-aux-writes-are-changed-cells
  - two-way-writes-are-the-copy-back
  - two-way-rows-consistent
  trace:
    path: steps
    adapter: two-way-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of two-way insertion sort returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, shift and write counts.
    case_theorems:
      file: cases.lean
      namespace: TwoWayInsertionSort
      title: Two-way insertion sort, the reference cases stated to Lean
      statement: twoWayInsertionSort [{keys}] = [{sorted}]
      proof: by apply twoWayInsertionSort_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'key[pos] = x;', replace: 'key[pos] = x + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Insertion
    lieViolates: [sorted-is-permutation]
interaction: Choose the Input (Random permutation, Nearly sorted, Reversed, Few distinct keys, Organ pipe, Already sorted) and how many Keys; the bars replay the sort at the chosen Pace beside the Comparisons, Array writes and Auxiliary writes readouts, and New input when done draws a fresh list.
algorithm:
  paradigm: incremental
  properties:
    in_place: false
    comparison_based: true
bounds:
  model: 'comparisons, array writes and auxiliary writes (a shift in the output area is one auxiliary write)'
  best: 'n auxiliary writes (Already sorted, Reversed), and never fewer than Σ_{i=1}^{n−1} ⌊lg i⌋ comparisons'
  average: 'on every input, exactly n array writes'
  worst: 'Σ_{i=1}^{n−1} (⌊lg i⌋ + 1) comparisons (Reversed), and O(n²) auxiliary writes'
claims:
  - id: reversed-takes-the-top
    statement: >-
      On Reversed at 128 keys two-way insertion sort makes Σ (⌊lg i⌋ + 1) = 769 comparisons over i = 1 … 127, the top of its range: every binary search runs its full length.
    readout: Comparisons
    expect: { value: 769 }
    setup:
      params: { shape: reversed, n: 128 }
---

Insertion sort into an output area about twice the size of the input: the first key goes in the middle, and the sorted run grows in both directions, each new key opening its slot by shifting whichever side of the run is shorter.

Straight insertion only grows to the right, so a small key has to push every larger key along. Here a key smaller than the current minimum or larger than the current maximum lands at an end of the run without a single shift. Start with Random permutation at n = 64 and watch the run spread out from the middle of the auxiliary strip, then try Reversed, where every key is a new minimum and nothing moves.

The saving is a constant factor in the moves, never in the growth: the average and worst numbers of shifts stay quadratic, and the comparisons are those of the position search, sequential or binary. Knuth presents it among the refinements of straight insertion, next to binary insertion and list insertion; no author or date of a first publication is known, and there is no separate peer-reviewed analysis.

Shifting never reorders equal keys, so stability depends only on where a key equal to one already placed is inserted; the formulation decides, which is why the entry does not claim it. The idea of leaving free room in the output is taken to its conclusion by library sort, which scatters gaps between all the keys.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 256 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 27 |
| `comparisons` | 29 |
| `left_shifts` | 4 |
| `n` | 12 |
| `right_shifts` | 11 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 11 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `left_shifts`, `n`, `right_shifts`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "key", "shifted", "side", "slot", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.two-way-insertion-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/two-way-insertion-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.two-way-insertion-sort -` |
| Rhai | `two_way_insertion_sort(#{ … })` or `invoke("algoglyph.two-way-insertion-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.two-way-insertion-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_two-way-insertion-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
