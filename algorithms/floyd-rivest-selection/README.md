---
id: floyd-rivest-selection
title: Floyd–Rivest selection
taxonomy: sorting/selection
status: live
engine: array
schema: algoglyph.entry/v2
tags:
  - selection
  - sampling
  - pivot
sources:
  - id: floyd-rivest-1975
complexity: Rank-biased sampling above 16 keys with a linear scan per partition
related: [quickselect, quicksort]
interaction: Change Keys, Input and Rank k. Step through one partition at a time with the IDE.
motivation: Estimate a useful pivot from fewer keys when the requested rank is close to an end.
pedagogy:
  difficulty: advanced
  prerequisites: [quickselect]
  objectives:
  - Locate the small sample containing k before the full partition.
  - Verify the selected value by counting smaller and equal keys, including duplicates.
  misconceptions:
  - A sample guides the pivot choice. Only the full partition can establish its global rank.
  exercises:
  - id: missing-step
    prompt: Drop the last partition record and check whether a correct key alone passes replay.
    mutations:
    - { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    violates: [floyd-rivest-selection-replay]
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
  - The contiguous sample is representative on shuffled input. Ordered or adversarial inputs can bias it.
bounds:
  model: Key comparisons and array writes recorded by the array engine
  worst: Sample recursion adds work to each scan. A poor pivot may discard only one cell.
experiments:
  - id: sorted-middle
    title: Select the lower middle of a sorted list
    params: { shape: sorted, n: 32, k: 50 }
    observe: The first partition works inside the sample. The next uses its selected key across all 32 cells.
  - id: ties
    title: Many copies of the same key
    params: { shape: few-unique, n: 64, k: 0 }
    observe: Count how many ranks the equal band resolves at once.
claims:
  - id: sorted-middle-cost
    statement: On 32 already sorted keys the lower middle rank costs 64 comparisons.
    readout: Comparisons
    expect: { value: 64, tolerance: 0 }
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
  - floyd-rivest-selection-replay
  trace:
    path: steps
    adapter: selection-bands
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves the selected rank from a permutation and a split around the returned key. The proof covers the model only.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.FloydRivestSelection
      title: Floyd–Rivest selection reference cases
      statement: '(Algoglyph.MedianOfMedians.ordered [{keys}])[{k}]? = some ({value})'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    editViolates: floyd-rivest-selection-replay
    editLabel: the missing partition
    stepWord: Partition
    lieViolates: [selection-rank, selection-split]
---

Select a rank using a smaller sample to steer the pivot.

This one-pivot adaptation of SELECT uses an integer window of up to floor(n^(2/3)) cells. Shift the sample rank toward the middle by roughly half the square root of the sample size times the bit length of n − 1. The cutoff is small so sampling is visible. The paper’s comparison constants do not transfer to this three-way partition.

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
| `keys` | [4, 3, 1, 4, … 18 items] |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }] |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-rivest-selection) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/floyd-rivest-selection) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.floyd-rivest-selection -` |
| Rhai | `floyd_rivest_selection(#{ … })` or `invoke("algoglyph.floyd-rivest-selection", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.floyd-rivest-selection/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_floyd-rivest-selection` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
