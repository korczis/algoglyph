---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cartesian-tree-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/cartesian-tree-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cartesian-tree-sort
locale: en
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Cartesian tree sort

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort?file=algorithms%2Fcartesian-tree-sort%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.5); not yet reviewed by a person.

Sort a list of integer keys through their Cartesian tree, the binary tree that is a min-heap and whose in-order walk is the input, built in one pass with a stack along its right spine; then a priority queue starts with the root, and each step takes out the smallest queued node, writes its key and queues its two children.

## Motivation

Heapsort pays n log n on every input, even one that is already sorted. Cartesian tree sort
(Levcopoulos and Petersson, 1989) keeps the heap but feeds it only what the input's disorder
requires. The Cartesian tree of the keys is a min-heap whose in-order walk is the input; the next
key to write is always the root of a subtree not yet written, so a small priority queue of those
roots is enough. On sorted, reversed or constant input the tree is one path, the queue never holds
more than one node and the whole sort is linear. It is the clearest example of an adaptive sort
whose cost follows a measure of disorder rather than the size alone.

## How it works

A comparison is two keys against each other, on the stack or in the queue's binary heap. The queue only ever holds the children of nodes already written, so on input that is nearly sorted it stays small and the sort takes O(n log(Osc/n)) comparisons (Levcopoulos and Petersson 1989); `widest_queue` is its largest size. The nodes are n auxiliary writes, the queue's cells more, counted as the cells whose key changes from one step to the next; the output is n array writes.

Each row of `steps` is one key written out: the node the queue gave up, its key, the queue's size after the node's children joined it and the heap comparisons of that step. The stack's comparisons come before the first row; below two keys nothing is built and there is no row.

### Step by step

1. Build the Cartesian tree in one left-to-right pass with a stack of the right spine: pop every node whose key is greater than the new key; the last one popped becomes the new node's left child, and the new node becomes the right child of the node left on top.
2. Put the root, the first smallest key, into an empty priority queue (a binary heap by key).
3. Take the smallest node out of the queue and write its key to the output (one array write).
4. Put the node's left and right children, when it has them, into the queue.
5. Repeat until every key is written.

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
| `n` | integer |
| `sorted` | list of integers |
| `steps` | list of records (comparisons, key, node, queue, step) |
| `widest_queue` | integer |
| `writes` | integer |

## Complexity

**n best, n log n average and worst; extra space n**

The bound counts comparisons, array writes and auxiliary writes. The stack makes between n − 1 and
2n − 3 comparisons on every input of two keys or more, because every node is pushed and popped at
most once. The queue then holds only roots of unwritten subtrees: on a path it never holds more
than one, so Already sorted, Reversed and keys all equal cost n − 1 comparisons, 511 at the limit
of 512 keys, with 2n − 1 auxiliary writes. On random input the queue grows, and each removal costs
a logarithm of its size, so the worst case is O(n log n) and an input of oscillation Osc costs
O(n log(Osc/n)). The output is n array writes on every input.

## Learning objectives

- Run Already sorted or Reversed at 64 keys: 63 comparisons, n − 1, and 127 auxiliary writes, since the tree is one path.
- Run Organ pipe at 64 keys: 125 comparisons, 2n − 3, for an input that is neither ascending nor descending.
- Read the Comparisons readout when the Phase readout turns to the output: the build has made between n − 1 and 2n − 3 comparisons on every input; the rest belongs to the candidate heap.

## Common misconceptions

- A sort that outputs through a binary heap pays n log n on every input; on Already sorted, Reversed and keys all equal this one makes n − 1 comparisons.

## Exercises

- **count-the-sorted-case** · Before you run it, predict the comparisons, the widest queue and the auxiliary writes on eight keys that are already in order; then run it and read every row of the trace.
- **lose-the-key** · Break the output so a key is written changed, then run it and read which property the independent oracle names.
- **pop-equal-keys** · Let the stack pop a node whose key equals the new one, so the last of equal smallest keys becomes the root. The output is still sorted; run it and read how the independent oracle refuses the queue and the heap's counts.
- **check-lies** · The same broken output with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort), choose
**Step** and run the reference request below, then read each output step: the node the queue gave
up, its key, the heap comparisons of the step and the queue left after it. Then run
`[1, 2, 3, 4, 5, 6, 7, 8]` and see the queue stay at one node while the comparisons stop at seven,
and run an input of 64 keys that first rises and then falls: 125 comparisons, 2n − 3.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## What the independent oracle checks

- `sorted-is-ascending`: the sorted list is ascending
- `sorted-is-permutation`: the sorted list holds every key as often as the input does
- `agrees-with-reference-sort`: equal to a reference sort of the input
- `cartesian-build-comparisons-closed-form`: the comparisons outside the output rows are the stack's, (n - R) + (n - 1 - M) from the keys alone
- `cartesian-queue-follows-tree`: each step writes a queued node (the root, or a child of a node already written) whose key is the smallest queued, and the queue grows by its children; the widest queue is the largest
- `cartesian-heap-replayed`: each step's heap comparisons and the queue's cell writes equal a second binary heap run on the same tree by the documented rules
- `cartesian-writes-are-output`: n array writes, one per key written out, from two keys on; none below
- `cartesian-rows-consistent`: one typed row per key written from two keys on, numbered in order, every node written once with its own key

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves that its own model, the Cartesian tree built by splits at the first smallest key and written out by merging its subtrees, returns an ascending permutation of its input with the same count of every key, and states each reference case to Lean as the model's output; nothing proves that algorithm.rhai computes that model, nor its comparison, queue and write counts.

## Teaching notes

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

## Accessibility

The picture draws one row per key written: a green mark at the input position of the node the
queue gave up, grey marks at the positions already written, and in a strip at the right an amber
bar as long as the queue after the step, on the scale of the widest queue. Nothing is said by
colour alone, as the caption under the picture gives the step's number, its key, the position it
came from, the heap comparisons and the nodes left in the queue as words and numbers. The result's
`steps` hold the same rows as data, so a screen reader can follow the sort step by step. The Step
slider moves with the arrow keys.

## Run it

The reference request, as the package runs it:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cartesian-tree-sort) · [its plate](https://korczis.github.io/algoglyph/#/p/cartesian-tree-sort) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort?file=algorithms%2Fcartesian-tree-sort%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cartesian-tree-sort -` |
| HTTP | `POST /capabilities/algoglyph.cartesian-tree-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cartesian-tree-sort` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:695b79d0a3a75051e5305cb50bfbeb28847c84d578d6604b40156f6e70cfe00c` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/cartesian-tree-sort/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:ecb5a7724c645fac363fc4c3ae00a1055308dc71f05891008c3eb0ce14611e26` |
| The prose of this document | Draft: written by agent (Claude Opus 5.5) |
