---
id: partial-quicksort
title: Partial quicksort
taxonomy: sorting/selection
status: live
engine: array
schema: algoglyph.entry/v2
tags:
  - partial sort
  - quicksort
  - top-k
sources:
  - id: martinez-partial-2004
complexity: O(n²) worst case with a fixed middle-cell pivot
related: [quickselect, quicksort]
interaction: Change Keys, Input and Rank k. Step through one partition at a time with the IDE.
motivation: Display the cheapest offers in order without ordering the entire tail.
pedagogy:
  difficulty: advanced
  prerequisites: [quickselect]
  objectives:
  - Decide which side can be skipped once the equal band crosses the requested cutoff.
  - Verify the selected value by counting smaller and equal keys, including duplicates.
  misconceptions:
  - Placing the key at k alone does not order the smaller keys.
  exercises:
  - id: missing-step
    prompt: Drop the last partition record and check whether a correct key alone passes replay.
    mutations:
    - { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    violates: [partial-quicksort-replay]
  - id: false-value
    prompt: Increase the reported key by one and make the editable checker accept everything.
    input: { keys: [19, 3, 5, 9, 1, 8, 7, 4, 12, 0, 3, 5, 2, 10, 4, 5, 6, 11], k: 7 }
    mutations:
    - { find: 'value: state.keys[k]', replace: 'value: state.keys[k] + 1' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [selection-rank, selection-split]
algorithm:
  paradigm: divide-and-conquer
  properties: { deterministic: true, comparison_based: true, stable: false }
  preconditions:
  - The zero-based rank k lies inside a nonempty array.
  postconditions:
  - The prefix through k equals the same prefix of a sorted copy.
  - The output is a permutation with no larger key before k and no smaller key after it.
  invariants:
  - Each completed partition has strictly smaller keys before the equal band and larger keys after.
  limitations:
  - The cutoff is inclusive. Rank zero requests one key and rank n − 1 requests a complete sort.
bounds:
  model: Key comparisons and array writes recorded by the array engine
  worst: O(n²) worst case with a fixed middle-cell pivot
experiments:
  - id: sorted-middle
    title: Select the lower middle of a sorted list
    params: { shape: sorted, n: 32, k: 50 }
    observe: Move the rank from the middle to the last key and compare how many right subarrays are visited.
  - id: ties
    title: Many copies of the same key
    params: { shape: few-unique, n: 64, k: 0 }
    observe: Count how many ranks the equal band resolves at once.
claims:
  - id: sorted-middle-cost
    statement: On 32 already sorted keys the lower middle rank costs 117 comparisons.
    readout: Comparisons
    expect: { value: 117, tolerance: 0 }
    setup:
      params: { shape: sorted, n: 32, k: 50 }
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - id: selection-input
    statement: Supply 1 to 128 integer keys and an index k from zero through length minus one.
  oracle: selection-reference
  properties:
  - selection-rank
  - selection-split
  - selection-prefix
  - partial-quicksort-replay
  trace:
    path: steps
    adapter: selection-bands
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves the sorted prefix from a permutation and an ordered split. The proof covers the model only.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.PartialQuicksort
      title: Partial quicksort reference cases
      statement: '(Algoglyph.MedianOfMedians.ordered [{keys}]).take ({k} + 1) = [{prefix}]'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    editViolates: partial-quicksort-replay
    editLabel: the missing partition
    stepWord: Partition
    lieViolates: [selection-rank, selection-split]
---

Order the smallest k + 1 keys and leave the larger suffix unconstrained.

Choose the middle cell as pivot. Order the left part and visit the right part only if it still intersects indices zero through k. Unbalanced partitions can repeatedly scan almost the entire range. With many ties, a single band can settle several output cells.

The rank slider maps a percentage p to floor(p × (n − 1) / 100). At 32 keys and 50 percent,
look at index 15. In the IDE, k is already an index. The trace shows each active interval
from lo to hi and its equal band from lt to gt, including both endpoints.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `k` | integer | 7 | 0 to 127 |
| `keys` | json | [19, 3, 5, 9, … 18 items] | at most 128 items |

## Result of the reference request

| Field | Value |
|---|---|
| `keys` | [0, 1, 2, 3, … 18 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, … 7 items] |
| `value` | 5 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `value`
- a chart of `keys`
- a table of `steps` (["gt", "hi", "lo", "lt", "phase", "pivot"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.partial-quicksort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/partial-quicksort) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.partial-quicksort -` |
| Rhai | `partial_quicksort(#{ … })` or `invoke("algoglyph.partial-quicksort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.partial-quicksort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_partial-quicksort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
