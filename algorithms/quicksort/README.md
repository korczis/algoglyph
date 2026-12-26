---
id: quicksort
title: Quicksort
taxonomy: sorting/quicksort
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - quicksort
  - partitioning
  - divide and conquer
  - in-place
complexity: 1.39 n lg n compares on average, n²/2 worst case
interaction: 'The Input menu decides how the partitions fall. The pivot is the rightmost key, so on Random permutation it lands anywhere in its range, while on Already sorted it is always the largest key left and each partition cuts off that key alone. The Keys slider sets how many bars there are.'
schema: algoglyph.entry/v2
aliases:
  - Partition-exchange sort
relations:
  - { type: compares_with, target: mergesort-top-down, reason: "Same problem: n log n on average, but in place and unstable against stable with auxiliary memory." }
  - { type: compares_with, target: heapsort, reason: "Both in place; heapsort never goes quadratic, quicksort usually runs faster." }
pedagogy:
  difficulty: intermediate
  prerequisites: [insertion-sort]
  objectives:
    - Partition a subfile around a pivot and say where the pivot ends up.
    - Explain why a bad pivot makes the comparisons quadratic.
  misconceptions:
    - Quicksort is always n log n; with this pivot rule sorted input is its worst case.
    - The pivot ends where it started; it is swapped into the place its rank gives, between the two sides.
    - Equal keys may be dropped or doubled by an exchange; the multiset of keys never changes.
  exercises:
  - id: lose-the-pivot
    prompt: Break the final placement so the pivot is written back changed, then run it and read which property the independent oracle names.
    input: { keys: [44, 75, 23, 43, 55, 12, 64, 77, 33, 18, 61, 50] }
    mutations:
    - { find: 'a[i] = v;', replace: 'a[i] = v + 1;' }
    violates: [sorted-is-permutation]
  - id: check-lies
    prompt: The same broken placement with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [44, 75, 23, 43, 55, 12, 64, 77, 33, 18, 61, 50] }
    mutations:
    - { find: 'a[i] = v;', replace: 'a[i] = v + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
  questions:
    - Why does sorting the smaller side first keep the stack small?
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: keys-are-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: quicksort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - agrees-with-counting-sort
  - partition-rows-consistent
  - comparisons-within-worst-case
  trace:
    path: steps
    adapter: partition-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own list model of quicksort returns an ascending permutation of its input, and that an output the script's check accepts equals the model's; nothing proves that algorithm.rhai computes that model, nor its comparison, exchange, step and stack counts.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Quicksort
      title: Quicksort, the reference cases stated to Lean
      statement: 'quicksort {keys} = {sorted}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[i] = v;', replace: 'a[i] = v + 1;' }
    editViolates: sorted-is-permutation
    editLabel: the multiset of keys
    stepWord: Partition
    lieViolates: [sorted-is-permutation]
algorithm:
  paradigm: divide-and-conquer
  properties: { stable: false, in_place: true, comparison_based: true, deterministic: true, adaptive: false }
  postconditions:
    - The array is ascending and a permutation of the input.
  invariants:
    - After a partition, no key left of the pivot is larger and no key right of it is smaller.
  limitations:
    - The rightmost key is the pivot, so sorted and reversed input degrade to n²/2 comparisons.
bounds:
  model: key comparisons
  best: ~n lg n
  average: ~2n ln n ≈ 1.39 n lg n
  worst: ~n²/2
  space: O(lg n) pending subfiles, smaller side first
experiments:
  - { id: sorted-input, title: Already sorted, params: { shape: sorted, n: 128 }, observe: "Every partition peels off one key: count the comparisons against the random case." }
  - { id: duplicates, title: Few distinct keys, params: { shape: few-unique, n: 128 }, observe: "Equal keys keep being partitioned; compare with three-way quicksort in the lab." }
claims:
  - id: sorted-is-quadratic
    statement: >-
      On Already sorted at 512 keys quicksort with the rightmost key as pivot makes (n − 1)(n + 4)/2 = 131,838 comparisons: every pivot is the largest key of its subarray.
    readout: Comparisons
    expect: { value: 131838 }
    setup:
      params: { shape: sorted, n: 512 }
---

Partition around the rightmost key, then sort the two sides.

The shaded band is the subfile being partitioned; the smaller side is sorted first, which keeps the pending stack logarithmic.

Already sorted and Reversed input make the rightmost key a terrible pivot: the bands shrink by one and the comparisons go quadratic. Median-of-three cures exactly this.

```mermaid
flowchart LR
  pick["Take the rightmost key of the subfile as the pivot"] --> scan["Partition: keys not larger go left, keys not smaller go right"]
  scan --> place["Swap the pivot into the place its rank gives"]
  place --> push["Push the larger side, sort the smaller side first"]
  push -->|"a side of two or more keys"| pick
  push -->|"every side of one key"| done(["Sorted"])
```

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [44, 75, 23, 43, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `comparisons` | 43 |
| `exchanges` | 11 |
| `max_pending` | 4 |
| `n` | 12 |
| `partitions` | 8 |
| `sorted` | [12, 18, 23, 33, … 12 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 8 items] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `comparisons`, `exchanges`, `max_pending`, `n`, `partitions`
- a chart of `sorted`
- a table of `steps` (["at", "comparisons", "exchanges", "hi", "lo", "pivot"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quicksort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/quicksort) |
| CLI | `echo '{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}' \| just capabilities invoke algoglyph.quicksort -` |
| Rhai | `quicksort(#{ … })` or `invoke("algoglyph.quicksort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.quicksort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_quicksort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
