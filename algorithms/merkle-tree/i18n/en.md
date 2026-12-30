---
schema: algoglyph.i18n/v1
id: merkle-tree
locale: en
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
---

## motivation

Two data centres hold the same million files and one of them missed a few updates. Sending everything
again is out of the question, and so is asking about each file. Ralph Merkle's tree of 1979 answers
with a few digests; Git, backup tools, databases that replicate and certificate logs all stand on it.
The hash chain beside it answers another question: has anybody touched the log since I last looked?

## steps

1. Hash every block with its number; these digests are the leaves.
2. Hash the digests in pairs, level by level, until one is left, the root.
3. To repair a copy, compare the roots. If they are equal, stop.
4. Where two digests differ, compare those of the two children, down to the leaves.
5. Transfer the blocks of the leaves that differ.
6. For the log, hash each entry together with the digest before it, and let an auditor keep the digests.
7. To audit, compute every link again and compare it with the one stored and with the one kept.

```math
h_i = H(i, b_i), \qquad h = H(h_l, h_r), \qquad c_i = H(c_{i-1}, e_i)
```

A leaf is the hash H of a block b with its number, a node the hash of its left and right child, and a
link c of the log the hash of the link before it and the entry e.

## complexity-interpretation

Building a tree of n blocks takes 2n − 1 hashes once. A repair then compares the root and two digests for
every node above a difference, so d scattered differences cost about 2d per level: one changed block in a
million is found with some forty digests. A proof is even shorter, one digest per level.

## experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/merkle-tree) and run the request
below. Three digests are compared and block 1 is transferred. The log was rewritten from entry 1:
`found_alone` is −1, since the chain fits itself, and only `found` names the entry. Change `tamper` to
"edit" and both audits find it.

```json input
{"blocks":[[1,2,3,4,5,6],[7,8,9,10,11,12]],"copy":[[1,2,3,4,5,6],[7,8,9,10,11,0]],"log":[[1,0,0,0],[2,0,0,0],[3,0,0,0]],"tamper":"rewrite","entry":1}
```

## teaching

Play it with two learners who hold almost the same list and may ask only "what is your digest of this
half?". The first broken exercise never asks about the right half and leaves blocks unrepaired, which
the last comparison of roots shows. The second takes away the kept digests, and a carefully rewritten
log then passes: consistency is not authenticity.

## accessibility

The trace is a table with one row per comparison: level, node, the first digits of both digests and the
word equal or differs. Nothing is said by colour alone. The plate labels each node with its digest in
text. The depth and the number of differing blocks are sliders that move with the arrow keys, and the
tampering is chosen in a select.

## objective.repair-top-down

Repair a replica by descending two Merkle trees top-down, never into a matching subtree, so that the digests compared grow with the number of differences times the depth, not with the number of blocks.

## objective.cost-of-half-a-digest

State what hashing the first 128 bits of each child costs, collision resistance to about 2^64 work rather than 2^128.

## objective.edit-or-rewrite

Tell an entry edited in place, found where the chain's recomputation breaks, from one edited with every later link recomputed, found only by the heads an auditor anchored earlier.

## misconception.compare-every-block

Two replicas must be compared block by block; equal roots settle it with one digest, and a difference is found by asking only below digests that differ.

## misconception.chain-alone-is-proof

A hash chain alone proves a log untouched; whoever can edit an entry can recompute every later link, and only a digest kept elsewhere shows it.

## misconception.equal-digests-equal-blocks

Equal digests prove equal blocks; they make unequal ones infeasible to produce, since collisions exist and none is known how to find.
