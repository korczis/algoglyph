---
schema: algoglyph.i18n/v1
id: avl-tree-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Tree sort is the simplest way to sort through a search tree: insert every key, then read the tree
in order. Its weakness is the shape of the tree: sorted input turns a plain binary search tree into
a chain, and the sort becomes quadratic. The AVL tree, the first balanced search tree
(Adelson-Velsky and Landis, 1962), repairs the shape after every insertion with a rotation, which
changes the tree but never the order it is read in. AVL tree sort shows what that guarantee buys:
O(n log n) comparisons on every input, sorted input included, at the price of n tree nodes and some
rotations.

## steps

1. Start with an empty tree.
2. Take the next key and walk down from the root, comparing it with each node: smaller keys go left, the others right, so equal keys keep their input order.
3. Hang the key as a new leaf (one auxiliary write) where the walk ends.
4. Walk back up the path, updating each node's height; where the two subtrees of a node differ in height by two, rotate once if the new key went to the outer side, or twice (a double rotation) if it went to the inner side.
5. When every key is in the tree, walk it in order and write the keys back (one array write each).

## complexity-interpretation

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

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort), choose
**Step** and run the reference request below, then read each insertion: the key, its comparisons,
the rotations that rebalanced the tree and the height after it. Then run `[1, 2, 3, 4, 5, 6, 7, 8]`
and watch the rotations keep the height at four, then run `[1, 2, 3, 5, 6, 4, 7, 8]`, which costs
18 comparisons, the most any order of eight keys costs.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to predict the comparisons of sorted input before running it, by drawing the tree
after each insertion, and then to check the rows. The broken exercises are chosen so that the
output can still look right: when the left side may grow two levels taller before a rotation, the
list is still sorted, yet the independent oracle refuses the comparison, rotation and height counts,
because the tree is no longer the AVL tree the contract describes. Say aloud what the Lean file
proves: that its own tree model sorts, that its rotations keep the in-order sequence, and that the
model's output on each reference case is the expected list; not that this Rhai computes that model.
The Rhai is conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per insertion: a grey bar as long as the key's comparisons, a green bar
beneath it as long as the tree's height after it, on one scale, and an amber mark for each rotation
at the right edge. Nothing is said by colour alone, as the caption under the picture gives the
insertion's number, its key and its comparison, rotation and height counts as words and numbers.
The result's `steps` hold the same rows as data, so a screen reader can follow the sort insertion
by insertion. The Step slider moves with the arrow keys.

## objective.sorted-at-scale

Run Already sorted at 64 keys: 321 comparisons, where plain tree sort needs 2,016; at 512 keys 4,097 against 130,816.

## objective.right-spine

Count the comparisons of Already sorted as Σ (⌊lg m⌋ + 1) over m = 1..n − 1: each new key walks the right spine of a tree the rotations keep balanced.

## objective.writes-are-n

Read Array writes and Auxiliary writes: n each on every input; the rotations relink nodes and write no key.

## misconception.sorted-is-worst

Already sorted is the worst input, as it is for plain tree sort; at eight keys it costs 17 comparisons and the worst permutation 18, the AVL height bound.
