---
id: introselect
title: Introselect
taxonomy: sorting/selection
status: live
engine: array
schema: algoglyph.entry/v2
tags:
  - selection
  - hybrid
  - quickselect
sources:
  - id: musser-1997
  - id: bfprt-1973
complexity: O(n) worst case with a cumulative scan budget
related: [quickselect, quicksort]
interaction: Change Keys, Input and Rank k. Step through one partition at a time with the IDE.
motivation: Limit the cost of choosing a cheap pivot repeatedly on a badly ordered input.
pedagogy:
  difficulty: advanced
  prerequisites: [quickselect]
  objectives:
  - Predict the switch by adding the lengths of the active ranges.
  - Verify the selected value by counting smaller and equal keys, including duplicates.
  misconceptions:
  - A logarithmic depth limit can spend linear work at each level before the fallback.
  exercises:
  - id: missing-step
    prompt: Drop the last partition record and check whether a correct key alone passes replay.
    mutations:
    - { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    violates: [introselect-replay]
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
  - The pivot starts at the right edge. The budget counts scanned keys, while a key may cost two comparisons.
bounds:
  model: Key comparisons and array writes recorded by the array engine
  worst: O(n) worst case with a cumulative scan budget
experiments:
  - id: sorted-middle
    title: Select the lower middle of a sorted list
    params: { shape: sorted, n: 32, k: 50 }
    observe: The first scans cost 32 and 31 keys. The next span exceeds the one remaining credit.
  - id: ties
    title: Many copies of the same key
    params: { shape: few-unique, n: 64, k: 0 }
    observe: Count how many ranks the equal band resolves at once.
claims:
  - id: sorted-middle-cost
    statement: On 32 already sorted keys the lower middle rank costs 245 comparisons.
    readout: Comparisons
    expect: { value: 245, tolerance: 0 }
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
  - introselect-replay
  trace:
    path: steps
    adapter: selection-bands
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves the selected rank from a permutation and a split around the returned key. The proof covers the model only.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.Introselect
      title: Introselect reference cases
      statement: '(Algoglyph.MedianOfMedians.ordered [{keys}])[{k}]? = some ({value})'
      proof: by decide
  cases: cases.json
  walk:
    edit: { find: 'steps: state.steps', replace: 'steps: state.steps.extract(0, state.steps.len() - 1)' }
    editViolates: introselect-replay
    editLabel: the missing partition
    stepWord: Partition
    lieViolates: [selection-rank, selection-split]
---

Start with quickselect and switch pivots when scans get expensive.

Quickselect spends at most twice the original length in scanned keys. A scan that would exceed this allowance switches permanently to median of medians. That selection costs linear work in the remaining length.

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
| `keys` | [3, 1, 4, 2, … 18 items] |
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
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.introselect) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/introselect) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.introselect -` |
| Rhai | `introselect(#{ … })` or `invoke("algoglyph.introselect", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.introselect/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_introselect` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
