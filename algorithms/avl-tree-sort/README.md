---
id: avl-tree-sort
title: AVL tree sort
taxonomy: sorting/trees
status: live
engine: array
labs:
  - sorting
sources:
  - id: knuth-taocp-3
    ref: "6.2.3 Balanced trees"
  - id: cormen-2022
    ref: "13.2 Rotations"
tags:
  - sorting
  - search tree
  - balanced tree
  - online
complexity: n log n in every case; extra space n
related:
  - avl-tree
  - heapsort
  - tree-sort
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  prerequisites: [tree-sort, avl-tree]
  objectives:
  - 'Run Already sorted at 64 keys: 321 comparisons, where plain tree sort needs 2,016; at 512 keys 4,097 against 130,816.'
  - 'Count the comparisons of Already sorted as Σ (⌊lg m⌋ + 1) over m = 1..n − 1: each new key walks the right spine of a tree the rotations keep balanced.'
  - 'Read Array writes and Auxiliary writes: n each on every input; the rotations relink nodes and write no key.'
  misconceptions:
  - 'Already sorted is the worst input, as it is for plain tree sort; at eight keys it costs 17 comparisons and the worst permutation 18, the AVL height bound.'
  exercises:
  - id: count-the-sorted-case
    prompt: Before you run it, predict the comparisons, rotations and the final height on eight keys that are already in order; then run it and read every row of the trace.
    input: { keys: [1, 2, 3, 4, 5, 6, 7, 8] }
  - id: lose-the-key
    prompt: Break the in-order walk so a key is written back changed, then run it and read which property the independent oracle names.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = tree.key[node];', replace: 'a[k] = tree.key[node] + 1;' }
    violates: [sorted-is-permutation]
  - id: loosen-the-balance
    prompt: Let a left subtree grow two levels taller than its sibling before a rotation. The output is still sorted; run it and read which counts the independent oracle refuses.
    input: { keys: [8, 7, 6, 5, 4, 3, 2, 1] }
    mutations:
    - { find: 'if b > 1 {', replace: 'if b > 2 {' }
    violates: [avl-counts-replayed, avl-rows-consistent]
  - id: check-lies
    prompt: The same broken walk with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
    input: { keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
    mutations:
    - { find: 'a[k] = tree.key[node];', replace: 'a[k] = tree.key[node] + 1;' }
    - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
    violates: [sorted-is-permutation]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: avl-keys-are-integers-512, statement: 'keys is a list of at most 512 integers, the package''s declared limit.' }
  oracle: avl-tree-sort-reference
  properties:
  - sorted-is-ascending
  - sorted-is-permutation
  - agrees-with-reference-sort
  - avl-counts-replayed
  - avl-height-within-bound
  - avl-writes-are-walk-and-nodes
  - avl-rows-consistent
  trace:
    path: steps
    adapter: avl-insertion-rows
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves that its own AVL tree model sorts, that its rotations keep the in-order sequence, that its result is an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, rotation, height and write counts.
    case_theorems:
      file: cases.lean
      namespace: AvlTreeSort
      title: AVL tree sort, the reference cases stated to Lean
      statement: avlTreeSort [{keys}] = [{sorted}]
      proof: by apply avlTreeSort_eq_of <;> decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'a[k] = tree.key[node];', replace: 'a[k] = tree.key[node] + 1;' }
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
  invariants:
    - The heights of the two subtrees of every node differ by at most one after each insertion.
bounds:
  model: 'comparisons (one per node passed on the way down; rotations compare nothing), array writes (the in-order walk) and auxiliary writes (one node per key)'
  best: 'Σ (⌊lg m⌋ + 1) comparisons over m = 1..n − 1 on Already sorted, Reversed and keys all equal'
  worst: 'at most Σ H(m) comparisons over m = 1..n − 1, H(m) the greatest height of an AVL tree of m nodes (fewest nodes N(h) = N(h − 1) + N(h − 2) + 1), reached by some permutation of every size up to eight; H(m) < 1.4405 lg(m + 2), so O(n log n) (Adelson-Velsky and Landis; Knuth)'
  space: 'n tree nodes: n auxiliary writes and n array writes on every input'
claims:
  - id: sorted-input-stays-logarithmic
    statement: >-
      On Already sorted at 64 keys AVL tree sort makes 321 comparisons, Σ (⌊lg m⌋ + 1) for m = 1..63, where the unbalanced tree needs 2,016.
    readout: Comparisons
    expect: { value: 321 }
    setup:
      params: { shape: sorted, n: 64 }
---

Tree sort into an AVL tree: after every insertion the balance factors are updated on the path back to the root, and a single or double rotation restores the rule that the two subtrees of any node differ in height by at most one; an in-order walk then reads the keys out sorted.

A rotation changes the shape of the tree but never its in-order sequence, which is why the tree can be rebalanced at every step without disturbing the order the result is read from. The AVL tree, due to Adelson-Velsky and Landis in 1962, was the first binary search tree with a logarithmic bound on its height.

That bound makes every insertion O(log n), rebalancing included, so the sort is n log n in the best, average and worst case. Already sorted at n = 64 is the input that shows the difference: plain tree sort turns it into a chain of length n and quadratic comparisons, the AVL tree keeps it logarithmic. Sorted input saves little, so the method is not adaptive.

On its own it is rarely the best choice: heapsort and mergesort give the same guarantee with less memory and better access to it. It earns its place when the tree is wanted anyway, for insertions, deletions and searches, and the sorted listing is one operation among them; equal keys sent always to the right keep their arrival order.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `keys` | json | [29, 10, 14, 37, … 12 items] | at most 512 items |

## Result of the reference request

| Field | Value |
|---|---|
| `aux_writes` | 12 |
| `comparisons` | 28 |
| `height` | 4 |
| `n` | 12 |
| `rotations` | 4 |
| `sorted` | [5, 7, 10, 10, … 12 items] |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 12 items] |
| `writes` | 12 |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `aux_writes`, `comparisons`, `height`, `n`, `rotations`, `writes`
- a chart of `sorted`
- a table of `steps` (["comparisons", "height", "key", "rotations", "step"])

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.avl-tree-sort) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/avl-tree-sort) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.avl-tree-sort -` |
| Rhai | `avl_tree_sort(#{ … })` or `invoke("algoglyph.avl-tree-sort", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.avl-tree-sort/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_avl-tree-sort` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
