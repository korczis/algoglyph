---
id: binary-search
title: Binary search
taxonomy: searching/elementary
status: live
engine: custom
sources:
  - id: sedgewick-aic
    ref: "Part 4: Searching"
tags:
  - search
  - sorted array
  - divide and conquer
complexity: 'at most ⌊lg n⌋ + 1 probes'
interaction: 'The Keys slider sets the length of the array, and with it the most probes a search may take. The Share of searches for a present key slider sets how often the key is there to be found: at 0 every search runs until its interval is empty.'
related:
  - interpolation-search
  - sequential-search
  - bst-search-insert
schema: algoglyph.entry/v2
pedagogy:
  difficulty: introductory
  objectives:
  - Keep an interval that must hold the key and halve it by probing its middle.
  - See why at most ⌊lg n⌋ + 1 probes are needed, whether the key is found or not.
  - Read the probe map as the implicit balanced binary search tree.
  misconceptions:
  - The middle is rounded up, or the interval keeps the probed element; either skips a key or never ends.
  - A miss costs fewer probes than a hit; it costs the full floor of lg n plus one on a path that never hits.
  - The keys may be in any order; the argument that half can be discarded needs them ascending.
  exercises:
  - id: skip-a-key
    prompt: Break the search so it steps over the probed element's right neighbour, then look up the neighbour and read which invariant the independent oracle names.
    input: { keys: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], key: 23 }
    mutations:
    - { find: 'lo = mid + 1;', replace: 'lo = mid + 2;' }
    violates: [miss-is-real, agrees-with-linear-scan, trace-replays]
  - id: check-lies
    prompt: The same broken search with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], key: 23 }
    mutations:
    - { find: 'lo = mid + 1;', replace: 'lo = mid + 2;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [miss-is-real, agrees-with-linear-scan, trace-replays]
algorithm:
  paradigm: search
contract:
  version: 3
  runtime:
    mode: live
  preconditions:
  - { id: keys-are-integers, statement: keys is a list of at most 4096 integers and key an integer. }
  - { id: sorted-ascending, statement: The keys are in ascending order; the discarded half is only provably empty then. }
  oracle: binary-search-reference
  properties:
  - found-index-holds-key
  - miss-is-real
  - agrees-with-linear-scan
  - probes-within-bound
  - trace-replays
  trace:
    path: steps
    adapter: probe-interval
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves termination, a found index holds the key, a miss is real on ascending input and the probe bound, for its own model; nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.BinarySearch
      title: Binary search, the reference cases stated to Lean
      statement: '(search ({keys} : List Int).toArray {key} 0 ({keys} : List Int).length).isSome = {found} ∧ probes ({keys} : List Int).toArray {key} 0 ({keys} : List Int).length = {probes}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'let mid = (lo + hi) / 2;', replace: 'let mid = lo;' }
    editViolates: probes-within-bound
    editLabel: the probe bound
    stepWord: Probe
    lieViolates: [miss-is-real, agrees-with-linear-scan, trace-replays]
bounds:
  model: probes
  worst: '⌊lg n⌋ + 1 probes, hit or miss'
claims:
  - id: misses-on-a-power-of-two
    statement: >-
      On 128 = 2^7 keys every one of the default seed's 200 misses costs exactly ⌊lg 128⌋ = 7
      probes: each interval splits into a left part no larger than its right, so only the path
      that goes right every time reaches the eighth probe the ⌊lg n⌋ + 1 bound allows, a miss
      above the second-largest key, and none of these misses lies there.
    readout: Most probes in one search
    expect: { value: 7 }
    setup:
      params: { n: 128, hit: 0, runs: 200 }
  - id: misses-probes-in-all
    statement: >-
      The same 200 misses on 128 keys take 200 · 7 = 1400 probes in all, recomputed by a binary
      search written in the test.
    readout: Probes in all
    expect: { value: 1400 }
    setup:
      params: { n: 128, hit: 0, runs: 200 }
  - id: hits-probes-in-all
    statement: >-
      200 searches for present keys among 128 take 1203 probes in all, a mean of about 6.0 against
      the 7 of a miss: a hit can stop early, recomputed by a binary search written in the test.
    readout: Probes in all
    expect: { value: 1203 }
    setup:
      params: { n: 128, hit: 1, runs: 200 }
  - id: misses-on-1024-keys
    statement: >-
      On 1024 = 2^10 keys the default seed's 100 misses each cost exactly ⌊lg 1024⌋ = 10 probes, for
      the same reason as on 128 keys.
    readout: Most probes in one search
    expect: { value: 10 }
    setup:
      params: { n: 1024, hit: 0, runs: 100 }
---

Halve the sorted interval that can hold the key, lg n times at most.

Keep an interval of the sorted array that must hold the key if it is present, probe its middle and discard the half that cannot hold it. At most ⌊lg n⌋ + 1 probes are needed, whether the key is found or not.

The bars are the keys, the shaded band is the interval still in play and the horizontal line is the key sought. Below, every probe ever made is placed at its position in the array and its step in the search, joined to the probe after it. A position is always probed at the same step, so the map is the implicit balanced binary search tree.

Searches look for a stored key with the chosen probability and otherwise for a key not stored; the readouts and the chart count the probes of every search from the run.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `key` | integer | 31 |  |
| `keys` | json | [2, 3, 5, 7, … 15 items] | at most 4096 items |

## Result of the reference request

| Field | Value |
|---|---|
| `bound` | 4 |
| `found` | true |
| `index` | 10 |
| `n` | 15 |
| `probes` | 4 |
| `steps` | [{ 6 fields }, { 6 fields }, { 6 fields }, { 6 fields }] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `bound`, `found`, `index`, `n`, `probes`
- a table of `steps` (["hi", "lo", "mid", "probe", "value", "went"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-search) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/binary-search) |
| CLI | `echo '{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}' \| just capabilities invoke algoglyph.binary-search -` |
| Rhai | `binary_search(#{ … })` or `invoke("algoglyph.binary-search", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.binary-search/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_binary-search` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
