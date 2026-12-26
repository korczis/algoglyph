---
id: union-find-entity-merge
title: Merging duplicates with union-find
taxonomy: strings/similarity
status: live
engine: graph
sources:
  - id: practice-entity-resolution
tags:
  - entity resolution
  - union-find
  - clusters
motivation: Resolving one company or person across noisy public registries needs it.
interaction: "The Match threshold slider sets how alike two names must be to merge: lower it and clusters chain together, raise it and duplicates stay apart; the clusters, precision and recall follow."
complexity: "O(m log m) to sort the m candidate pairs, then near-constant time per union"
related:
  - connected-components
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites:
  - weighted-quick-union
  objectives:
  - Take candidate pairs from the most similar down, a match at or above the threshold becoming a union.
  - Read the components as the resolved entities.
  - See a lower threshold raise recall and tend to lower precision, as noisy names chain entities together.
  misconceptions:
  - Two records in one cluster are alike; they are joined by a chain of matches, and the two ends may have nothing in common.
  - The order of the pairs decides who ends up together; it decides only which matches count as merges, the clusters are the same in any order.
  - Precision 1 means every duplicate was found; it says only that nothing was joined wrongly, and recall tells what was missed.
  exercises:
  - id: miss-the-threshold
    prompt: Refuse a pair that is exactly as similar as the threshold, then run it and read which properties the independent oracle names.
    input: { entities: [0, 0, 1], pairs: [[0, 1], [1, 2]], similarity: [0.5, 0.2], threshold: 0.5 }
    mutations:
    - { find: 'if similarity[i] < th {', replace: 'if similarity[i] <= th {' }
    violates: [clusters-are-the-pieces, merges-most-similar-first, matches-and-scores-counted, merge-trace-replays]
  - id: take-pairs-as-listed
    prompt: Take the pairs in the order they are listed instead of by similarity. The clusters stay right; which properties notice?
    input: { entities: [0, 0, 0], pairs: [[0, 1], [1, 2], [0, 2]], similarity: [0.5, 0.8, 0.9], threshold: 0.4 }
    mutations:
    - { find: 'x > y || (x == y && i < j)', replace: 'i < j' }
    violates: [merges-most-similar-first, merge-trace-replays]
  - id: check-lies
    prompt: The missed threshold again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { entities: [0, 0, 1], pairs: [[0, 1], [1, 2]], similarity: [0.5, 0.2], threshold: 0.5 }
    mutations:
    - { find: 'if similarity[i] < th {', replace: 'if similarity[i] <= th {' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [clusters-are-the-pieces, merges-most-similar-first, matches-and-scores-counted, merge-trace-replays]
algorithm:
  paradigm: union-find
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: records-with-scored-pairs, statement: 'entities holds 1 to 200 integers, pairs up to 4,000 pairs of two different records, similarity one number from 0 to 1 for each pair, and threshold is a number from 0 to 1; two numbers closer than 2^-52 count as equal.' }
  oracle: entity-merge-reference
  properties:
  - clusters-are-the-pieces
  - merges-most-similar-first
  - matches-and-scores-counted
  - merge-trace-replays
  trace:
    path: steps
    adapter: candidate-pairs
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that uniting the clusters of each match in turn, in any order, joins exactly the records linked by a chain of matches, and states the number of clusters of each reference case to Lean from its list of matches; the choice of the matches by similarity, the order of the merges and the scores are not stated to it, and nothing proves that algorithm.rhai computes that model.
    case_theorems:
      file: cases.lean
      namespace: UnionFindEntityMerge
      title: Merging duplicates, the cluster counts of the reference cases stated to Lean
      statement: 'resolved {records} (matchesOf {matched}) = {resolved}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'if similarity[i] < th {', replace: 'if similarity[i] < th + 0.1 {' }
    editViolates: matches-and-scores-counted
    editLabel: the threshold
    stepWord: Pair
    lieViolates: [matches-and-scores-counted]
bounds:
  model: candidate pairs examined and merging matches
  worst: 'each of the m candidate pairs examined once; at most n − 1 merging matches for n records, each joining two clusters into one'
---

Pairwise matches become unions, and the components are the resolved entities.

Each vertex is a record, labelled with its name on small inputs; the outer ring is the entity it truly belongs to, the fill the cluster it has been merged into. Candidate pairs (names sharing enough trigrams) are taken from the most similar down: a match that joins two clusters is drawn thick, one inside a cluster thin, and one below the threshold fades.

Lower the threshold and recall rises while precision tends to fall, as noisy names chain records of different entities together through intermediate matches; raise it and duplicates stay apart.

**Data.** The plate merges records whose names are alike and scores the clusters against the entity each record truly belongs to; an edge list carries neither the names nor the true entities, so its precision and recall would have nothing to be measured against.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `entities` | json | [0, 1, 2, 3, … 14 items] | at most 200 items |
| `pairs` | json | [[0, 5], [0, 6], [0, 7], [0, 9], … 20 items] | at most 4000 items |
| `similarity` | json | [0.55, 0.55, 0.5, 0.75, … 20 items] | at most 4000 items |
| `threshold` | number | 0.45 | 0.0 to 1.0 |

## Result of the reference request

| Field | Value |
|---|---|
| `alike` | 20 |
| `both` | 17 |
| `comp` | [0, 1, 2, 3, … 14 items] |
| `matches` | 8 |
| `merges` | [5, 9, 3, 8, … 7 items] |
| `precision` | 1.0 |
| `recall` | 0.85 |
| `resolved` | 7 |
| `scans` | 20 |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 20 items] |
| `together` | 17 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `alike`, `both`, `matches`, `precision`, `recall`, `resolved`, `scans`, `together`
- a chart of `comp`
- a chart of `merges`
- a table of `steps` (["clusters", "first", "outcome", "pair", "second"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-find-entity-merge) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/union-find-entity-merge) |
| CLI | `echo '{"entities":[0,1,2,3,4,0,0,0,2,0,3,4,0,2],"pairs":[[0,5],[0,6],[0,7],[0,9],[0,12],[2,8],[2,13],[3,10],[4,11],[5,6],[5,7],[5,9],[5,12],[6,7],[6,9],[6,12],[7,9],[7,12],[8,13],[9,12]],"similarity":[0.55,0.55,0.5,0.75,0.5,1.0,0.27,0.38,0.67,1.0,0.31,0.43,0.21,0.31,0.43,0.21,0.4,0.38,0.27,0.4],"threshold":0.45}' \| just capabilities invoke algoglyph.union-find-entity-merge -` |
| Rhai | `union_find_entity_merge(#{ … })` or `invoke("algoglyph.union-find-entity-merge", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.union-find-entity-merge/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_union-find-entity-merge` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
