---
id: counting-sort
title: Key-indexed counting
taxonomy: sorting/radix
status: live
engine: array
labs:
  - sorting
sources:
  - id: sedgewick-aic
    ref: "Part 3: Sorting"
tags:
  - sorting
  - counting
  - stable
  - non-comparison
complexity: n + R operations for keys in 0..R−1
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - 'Read the counters on any input of n keys: no comparison, n Auxiliary writes for the distribution and n Array writes for the copy back, 512 of each at 512 keys.'
  - 'Explain how the counts, turned into start positions, send every key straight to its own slot of the auxiliary row.'
  - 'Explain why the drawn cost does not change with the order of the keys, and where the key range R enters: in the count table, which the plate neither draws nor counts.'
  misconceptions:
  - 'Counting sort compares keys to find their places; the comparison counter stays at zero on every input, because a key''s value is its address.'
algorithm:
  properties:
    in_place: false
    comparison_based: false
bounds:
  model: 'array writes and auxiliary writes (one write per key into the auxiliary row, one per key back); the count table over the key range is not drawn and its updates are not counted'
  average: 'exactly n auxiliary writes, n array writes and no comparison on every input'
claims:
  - id: one-write-each-way
    statement: >-
      On Random permutation at 512 keys key-indexed counting makes exactly n = 512 array writes, the copy back of the one distribution into the auxiliary row, and no comparison.
    readout: Array writes
    expect: { value: 512 }
    setup:
      params: { shape: random, n: 512 }
---

Count every key, turn the counts into start positions, and distribute the keys into the auxiliary array.

There are no comparisons at all: the comparison counter stays at zero. The count table itself is not drawn; the lower strip is the distribution.

It is the stable step that LSD radix sort repeats once per digit.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [3, 0, 4, 1, … 14 items] | at most 4096 items |
| `range` | integer | 6 | 1 to 1024 |

## Result of the reference request

| Field | Value |
|---|---|
| `array_writes` | 14 |
| `aux_writes` | 14 |
| `comparisons` | 0 |
| `counts` | [2, 2, 2, 4, 2, 2] |
| `n` | 14 |
| `placed` | [{"from":0,"key":3,"to":6}, {"from":1,"key":0,"to":0}, {"from":2,"key":4,"to":10}, {"from":3,"key":1,"to":2}, … 14 items] |
| `sorted` | [0, 0, 1, 1, … 14 items] |
| `starts` | [0, 2, 4, 6, 10, 12] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `array_writes`, `aux_writes`, `comparisons`, `n`
- a chart of `counts`
- a table of `placed` (["from", "key", "to"])
- a chart of `sorted`
- a chart of `starts`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.counting-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/counting-sort) |
| CLI | `echo '{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}' \| just capabilities invoke algoglyph.counting-sort -` |
| Rhai | `counting_sort(#{ … })` or `invoke("algoglyph.counting-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.counting-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_counting-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
