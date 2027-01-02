---
# Derived by `node scripts/i18n.mjs --write` from algorithms/avl-tree-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/avl-tree-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: avl-tree-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# AVL tree sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort?file=algorithms%2Favl-tree-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys by inserting them one by one into an AVL tree, a binary search tree that restores, after every insertion, with a single or a double rotation, the rule that the heights of two sibling subtrees differ by at most one; then walk the tree in order and write the keys back.

## Motivation

Tree sort is the simplest way to sort through a search tree: insert every key, then read the tree
in order. Its weakness is the shape of the tree: sorted input turns a plain binary search tree into
a chain, and the sort becomes quadratic. The AVL tree, the first balanced search tree
(Adelson-Velsky and Landis, 1962), repairs the shape after every insertion with a rotation, which
changes the tree but never the order it is read in. AVL tree sort shows what that guarantee buys:
O(n log n) comparisons on every input, sorted input included, at the price of n tree nodes and some
rotations.

## How it works

A comparison is the new key against a node on its way down, so an insertion costs at most the height of the tree, which the balance keeps below 1.44 lg(n + 2): O(n log n) comparisons on every input, sorted or reversed included. Each node is one auxiliary write when it is created; the walk is n array writes. Equal keys go right, so the in-order walk keeps their order: the sort is stable.

Each row of `steps` is one insertion: the key, the comparisons on its way down, the rotations that rebalanced the path back up (a double rotation counts two) and the height of the tree after it. The rows sum to the totals; below two keys no tree is built and there is no row.

### Step by step

1. Start with an empty tree.
2. Take the next key and walk down from the root, comparing it with each node: smaller keys go left, the others right, so equal keys keep their input order.
3. Hang the key as a new leaf (one auxiliary write) where the walk ends.
4. Walk back up the path, updating each node's height; where the two subtrees of a node differ in height by two, rotate once if the new key went to the outer side, or twice (a double rotation) if it went to the inner side.
5. When every key is in the tree, walk it in order and write the keys back (one array write each).

## Assumptions

- keys is a list of at most 512 integers, the package's declared limit.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `keys` | list of integers | `[29, 10, 14, 37, … 12 items]` | at most 512 items | the integer keys to sort, in their input order |

## Output

| Field | Type |
|---|---|
| `aux_writes` | integer |
| `comparisons` | integer |
| `height` | integer |
| `n` | integer |
| `rotations` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, height, key, rotations, step) |
| `writes` | integer |

## Complexity

**n log n in every case; extra space n**

The bound counts comparisons, rotations, array writes and auxiliary writes. An insertion compares
the new key with one node per level, and the rotations keep the height below 1.44 lg(n + 2), so
each insertion costs O(log n) comparisons and the sort O(n log n) on every input. Sorted input,
the worst case of plain tree sort, costs Σ(⌊lg m⌋ + 1) comparisons over m = 1..n − 1: 321 at 64
keys and 4,097 at the limit of 512, where plain tree sort needs 2,016 and 130,816. The walk and
the nodes are n writes each, whatever the order; rotations relink nodes and write no key.

```math
C(n) = \sum_{m=1}^{n-1} \left( \lfloor \lg m \rfloor + 1 \right)
```

On sorted keys the comparisons C add up, over the trees of m keys, the length of the way a new key
walks.

## Learning objectives

- Run Already sorted at 64 keys: 321 comparisons, where plain tree sort needs 2,016; at 512 keys 4,097 against 130,816.
- Count the comparisons of Already sorted as Σ (⌊lg m⌋ + 1) over m = 1..n − 1: each new key walks the right spine of a tree the rotations keep balanced.
- Read Array writes and Auxiliary writes: n each on every input; the rotations relink nodes and write no key.

## Common misconceptions

- Already sorted is the worst input, as it is for plain tree sort; at eight keys it costs 17 comparisons and the worst permutation 18, the AVL height bound.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, rotations and the final height on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the in-order walk so a key is written back changed, then run it and read which property the independent oracle names.
- **loosen-the-balance** · Let a left subtree grow two levels taller than its sibling before a rotation. The output is still sorted; run it and read which counts the independent oracle refuses.
- **check-lies** · The same broken walk with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort), choose
**Step** and run the reference request below, then read each insertion: the key, its comparisons,
the rotations that rebalanced the tree and the height after it. Then run `[1, 2, 3, 4, 5, 6, 7, 8]`
and watch the rotations keep the height at four, then run `[1, 2, 3, 5, 6, 4, 7, 8]`, which costs
18 comparisons, the most any order of eight keys costs.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `avl-counts-replayed`: the comparisons, the rotations and the height equal those of a second AVL tree built apart from the script
- `avl-height-within-bound`: the tree is no higher than an AVL tree of n nodes can be, H(n) from N(h) = N(h - 1) + N(h - 2) + 1
- `avl-writes-are-walk-and-nodes`: n array writes (the in-order walk) and n auxiliary writes (one node per key) from two keys on, none below
- `avl-rows-consistent`: one typed row per key from two keys on, in input order, each replayed against the second tree, no insertion comparing more often than the tree before it can be high; the row sums are the totals and the last height is the tree's

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own AVL tree model sorts, that its rotations keep the in-order sequence, that its result is an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, rotation, height and write counts.

## Teaching notes

Ask learners to predict the comparisons of sorted input before running it, by drawing the tree
after each insertion, and then to check the rows. The broken exercises are chosen so that the
output can still look right: when the left side may grow two levels taller before a rotation, the
list is still sorted, yet the independent oracle refuses the comparison, rotation and height counts,
because the tree is no longer the AVL tree the contract describes. Say aloud what the Lean file
proves: that its own tree model sorts, that its rotations keep the in-order sequence, and that the
model's output on each reference case is the expected list; not that this Rhai computes that model.
The Rhai is conformance-tested by the oracle and the reference cases.

## Accessibility

The picture draws one row per insertion: a grey bar as long as the key's comparisons, a green bar
beneath it as long as the tree's height after it, on one scale, and an amber mark for each rotation
at the right edge. Nothing is said by colour alone, as the caption under the picture gives the
insertion's number, its key and its comparison, rotation and height counts as words and numbers.
The result's `steps` hold the same rows as data, so a screen reader can follow the sort insertion
by insertion. The Step slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.avl-tree-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/avl-tree-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort?file=algorithms%2Favl-tree-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.avl-tree-sort -` |
| HTTP | `POST /capabilities/algoglyph.avl-tree-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_avl-tree-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:9b35ebb778f96f75076ced707f7f7c7762eefa6f9f2174168a3e37daab4464ba` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/avl-tree-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:00bdf284737c04dca649bf9583110341131e271b632ef6286c3c8f29226c9f72` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
