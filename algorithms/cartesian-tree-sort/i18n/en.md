---
schema: algoglyph.i18n/v1
id: cartesian-tree-sort
locale: en
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
---

## motivation

Heapsort pays n log n on every input, even one that is already sorted. Cartesian tree sort
(Levcopoulos and Petersson, 1989) keeps the heap but feeds it only what the input's disorder
requires. The Cartesian tree of the keys is a min-heap whose in-order walk is the input; the next
key to write is always the root of a subtree not yet written, so a small priority queue of those
roots is enough. On sorted, reversed or constant input the tree is one path, the queue never holds
more than one node and the whole sort is linear. It is the clearest example of an adaptive sort
whose cost follows a measure of disorder rather than the size alone.

## steps

1. Build the Cartesian tree in one left-to-right pass with a stack of the right spine: pop every node whose key is greater than the new key; the last one popped becomes the new node's left child, and the new node becomes the right child of the node left on top.
2. Put the root, the first smallest key, into an empty priority queue (a binary heap by key).
3. Take the smallest node out of the queue and write its key to the output (one array write).
4. Put the node's left and right children, when it has them, into the queue.
5. Repeat until every key is written.

## complexity-interpretation

The bound counts comparisons, array writes and auxiliary writes. The stack makes between n − 1 and
2n − 3 comparisons on every input of two keys or more, because every node is pushed and popped at
most once. The queue then holds only roots of unwritten subtrees: on a path it never holds more
than one, so Already sorted, Reversed and keys all equal cost n − 1 comparisons, 511 at the limit
of 512 keys, with 2n − 1 auxiliary writes. On random input the queue grows, and each removal costs
a logarithm of its size, so the worst case is O(n log n) and an input of oscillation Osc costs
O(n log(Osc/n)). The output is n array writes on every input.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort), choose
**Step** and run the reference request below, then read each output step: the node the queue gave
up, its key, the heap comparisons of the step and the queue left after it. Then run
`[1, 2, 3, 4, 5, 6, 7, 8]` and see the queue stay at one node while the comparisons stop at seven,
and run an input of 64 keys that first rises and then falls: 125 comparisons, 2n − 3.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Ask learners to draw the Cartesian tree of a short list by hand, smallest key at the root, the
keys before it on the left and the keys after it on the right, and then to predict the queue after
every step from the drawing alone. The broken exercises are chosen so that the output can still
look right: when the stack also pops equal keys, the last of the equal smallest keys becomes the
root, the list is still sorted, and yet the independent oracle refuses the queue, because a node is
written before its ancestor in the tree the contract describes, and the heap's counts. Say aloud
what the Lean file proves: that its own model, the tree built by splits and written out by merging
its subtrees, returns an ascending permutation of the input, and that the model's output on each
reference case is the expected list; not that this Rhai computes that model. The Rhai is
conformance-tested by the oracle and the reference cases.

## accessibility

The picture draws one row per key written: a green mark at the input position of the node the
queue gave up, grey marks at the positions already written, and in a strip at the right an amber
bar as long as the queue after the step, on the scale of the widest queue. Nothing is said by
colour alone, as the caption under the picture gives the step's number, its key, the position it
came from, the heap comparisons and the nodes left in the queue as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort step by step. The Step
slider moves with the arrow keys.

## objective.path-is-linear

Run Already sorted or Reversed at 64 keys: 63 comparisons, n − 1, and 127 auxiliary writes, since the tree is one path.

## objective.organ-pipe

Run Organ pipe at 64 keys: 125 comparisons, 2n − 3, for an input that is neither ascending nor descending.

## objective.build-then-heap

Read the Comparisons readout when the Phase readout turns to the output: the build has made between n − 1 and 2n − 3 comparisons on every input; the rest belongs to the candidate heap.

## misconception.heap-is-n-log-n

A sort that outputs through a binary heap pays n log n on every input; on Already sorted, Reversed and keys all equal this one makes n − 1 comparisons.
