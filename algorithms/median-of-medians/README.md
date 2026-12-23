---
id: median-of-medians
title: Median of medians
taxonomy: sorting/selection
status: live
engine: array
schema: algoglyph.entry/v2
tags:
  - selection
  - median
  - pivot
  - linear-time
sources:
  - id: bfprt-1973
complexity: O(n) worst case with groups of five
related: [quickselect, quicksort]
interaction: Change Keys, Input and Rank k. Step through one partition at a time with the IDE.
motivation: Find a percentile even when the input order is chosen to defeat quickselect.
pedagogy:
  difficulty: advanced
  prerequisites: [quickselect]
  objectives:
  - Track each lower median into the front of the active range and find the pivot in that prefix.
  - Verify the selected value by counting smaller and equal keys, including duplicates.
  misconceptions:
  - The median of the medians need not be the median of the original list.
  exercises:
  - id: missing-step
    prompt: Drop the last partition record and check whether a correct key alone passes replay.
    mutations:
    - { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    violates: [median-of-medians-replay]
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
  - The key at k equals the key at k in a sorted copy.
  - The output is a permutation with no larger key before k and no smaller key after it.
  invariants:
  - Each completed partition has strictly smaller keys before the equal band and larger keys after.
  limitations:
  - A short final group contributes its lower median. At most a constant number of groups affect the rounding in the discard bound.
bounds:
  model: Key comparisons and array writes recorded by the array engine
  worst: O(n) worst case with groups of five
experiments:
  - id: sorted-middle
    title: Select the lower middle of a sorted list
    params: { shape: sorted, n: 32, k: 50 }
    observe: Compare the small ranges used to collect medians with the wider partition they prepare.
  - id: ties
    title: Many copies of the same key
    params: { shape: few-unique, n: 64, k: 0 }
    observe: Count how many ranks the equal band resolves at once.
claims:
  - id: sorted-middle-cost
    statement: On 32 already sorted keys the lower middle rank costs 229 comparisons.
    readout: Comparisons
    expect: { value: 229, tolerance: 0 }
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
  - median-of-medians-replay
  trace:
    path: steps
    adapter: selection-bands
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves the selected rank from a permutation and a split around the returned key. The proof covers the model only.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.MedianOfMedians
      title: Median of medians reference cases
      statement: '(Algoglyph.MedianOfMedians.ordered [{keys}])[{k}]? = some ({value})'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    editViolates: median-of-medians-replay
    editLabel: the missing partition
    stepWord: Partition
    lieViolates: [selection-rank, selection-split]
---

Select a rank with a pivot chosen from groups of five.

At least half the full groups on each side contribute three keys on that side, up to rounding and one incomplete group. The recursive sizes are at most n/5 and 7n/10 plus constants. Their sum contracts, so linear work per level gives a linear total.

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
| `keys` | [4, 1, 0, 4, … 18 items] |
| `steps` | [{ 6 fields }, { 6 fields }] |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.median-of-medians) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/median-of-medians) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.median-of-medians -` |
| Rhai | `median_of_medians(#{ … })` or `invoke("algoglyph.median-of-medians", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.median-of-medians/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_median-of-medians` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
