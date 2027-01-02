---
# Derived by `node scripts/i18n.mjs --write` from algorithms/merkle-tree (i18n/*.md, algorithm.rhai, contract.json), algorithms/merkle-tree/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: merkle-tree
locale: en
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Merkle tree and hash chain

**Language:** English · [čeština](README.cs.md) · [on the site](https://korczis.github.io/algoglyph/#/ide/merkle-tree?file=algorithms%2Fmerkle-tree%2Fi18n%2FREADME.en.md&lang=en)

> **Draft.** Written by agent (Claude Opus 5.6); not yet reviewed by a person.

Hash n blocks pairwise up to one root, so that a replica finds the blocks that differ by descending only where digests differ, and a short list of siblings proves one block against the root; and seal a log as a hash chain, so that an auditor finds the entry tampered with.

## Motivation

Two data centres hold the same million files and one of them missed a few updates. Sending everything
again is out of the question, and so is asking about each file. Ralph Merkle's tree of 1979 answers
with a few digests; Git, backup tools, databases that replicate and certificate logs all stand on it.
The hash chain beside it answers another question: has anybody touched the log since I last looked?

## How it works

Every digest is SHA-256 of one 32-byte record, eight 32-bit words, big-endian. A leaf hashes the word 0x6c656166 ('leaf'), the block's index and its six words. A parent hashes the first 128 bits of its left child's digest and then of its right child's, so what binds a tree together is a 128-bit digest: finding a collision takes about 2^64 work, not 2^128. A chain link hashes the first 128 bits of the previous link (zeros before entry 0) with the entry's four words.

`blocks` is replica A's data and `copy` replica B's, a power of two of blocks each. B compares the root and, below every digest that differs, the two children: `compared` counts those digests, against `all_digests` in the whole tree. `transferred` lists the blocks the descent reaches, and `repaired_root` is B's root once they are replaced by A's. `proofs[i]` lists the sibling digests of block i from its leaf up to the root. `steps` has one row per digest compared: the level above the leaves, the node, the first eight digits of both digests and what was found.

`heads` are the chain's digests as the auditor anchored them, before one bit of the first word of entry `entry` is flipped. `tamper` "edit" leaves the stored digests alone, "rewrite" recomputes every one from that entry on, and "none" changes nothing. `found_alone` is the first entry whose stored digest disagrees with its recomputation, `found` the first that disagrees with it or with its anchor, and −1 means none: a rewrite is found only by the anchors.

### Step by step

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

## Assumptions

- blocks and copy hold the same number of blocks, a power of two up to 64, each six 32-bit words; log holds at least one entry and at most 64, each four 32-bit words; tamper is edit, rewrite or none; and entry numbers one of the entries from 0.

## Input

| Parameter | Type | Default | Range | Meaning |
|---|---|---|---|---|
| `blocks` | [array] | `[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774], [1115355685,1724097787,1478131505,2524250870,3140510815,3240356459], [2609655636,4269880394,1447969846,3226386556,3693093960,861206457], [2758302108,459627985,803512410,959747220,529953577,903422367], … 8 items]` | at most 64 items | replica A's blocks, a power of two of them, six 32-bit words each |
| `copy` | [array] | `[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774], [1115355685,1724097787,1478131505,2524250870,3140510815,3240356459], [2609655636,3733009482,1447969846,3226386556,3693093960,861206457], [2758302108,459627985,803512410,959747220,528905001,903422367], … 8 items]` | at most 64 items | replica B's blocks, as many as A's |
| `entry` | integer | `4` | from 0, to 63 | the entry tampered with, counted from 0 |
| `log` | [array] | `[[3445088502, 3707544242, 3237646333, 3043470786], [1810792879, 2836046431, 1795144964, 706558498], [4288709211, 1175100250, 2356516611, 3815050972], [2743126649, 1365648352, 3217269042, 38992753], [3703915610, 2970505568, 2274613792, 170670536], [3272980113, 3573433349, 3725542622, 4113217390]]` | at most 64 items | the log's entries, four 32-bit words each |
| `tamper` | text | `"rewrite"` |  | edit one entry, or also recompute every later link |

## Output

| Field | Type |
|---|---|
| `all_digests` | integer |
| `compared` | integer |
| `copy_root` | text |
| `depth` | integer |
| `found` | integer |
| `found_alone` | integer |
| `heads` | list of texts |
| `proofs` | [array] |
| `repaired_root` | text |
| `root` | text |
| `steps` | list of records (a, b, found, level, node) |
| `transferred` | list of integers |

## Complexity

**O(d log n) digests to find d differing blocks of n; O(n) to audit a chain of n links**

Building a tree of n blocks takes 2n − 1 hashes once. A repair then compares the root and two digests for
every node above a difference, so d scattered differences cost about 2d per level: one changed block in a
million is found with some forty digests. A proof is even shorter, one digest per level.

## Learning objectives

- Repair a replica by descending two Merkle trees top-down, never into a matching subtree, so that the digests compared grow with the number of differences times the depth, not with the number of blocks.
- State what hashing the first 128 bits of each child costs, collision resistance to about 2^64 work rather than 2^128.
- Tell an entry edited in place, found where the chain's recomputation breaks, from one edited with every later link recomputed, found only by the heads an auditor anchored earlier.

## Common misconceptions

- Two replicas must be compared block by block; equal roots settle it with one digest, and a difference is found by asking only below digests that differ.
- A hash chain alone proves a log untouched; whoever can edit an entry can recompute every later link, and only a digest kept elsewhere shows it.
- Equal digests prove equal blocks; they make unequal ones infeasible to produce, since collisions exist and none is known how to find.

## Exercises

- **ask-the-left-child-twice** · Ask for the left child twice instead of both children, then run it and read which properties the independent oracle names. Which blocks are never repaired?
- **audit-without-anchors** · Let the auditor ignore the digests kept from earlier. This log was rewritten from entry 1 on; what does the audit say?
- **check-lies** · The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.

## Experiment

Open the [IDE of the plate](https://korczis.github.io/algoglyph/#/ide/merkle-tree) and run the request
below. Three digests are compared and block 1 is transferred. The log was rewritten from entry 1:
`found_alone` is −1, since the chain fits itself, and only `found` names the entry. Change `tamper` to
"edit" and both audits find it.

```json input
{"blocks":[[1,2,3,4,5,6],[7,8,9,10,11,12]],"copy":[[1,2,3,4,5,6],[7,8,9,10,11,0]],"log":[[1,0,0,0],[2,0,0,0],[3,0,0,0]],"tamper":"rewrite","entry":1}
```

## What the independent oracle checks

- `roots-rehashed`: the roots are those of the blocks hashed again, and the repaired copy has the root of the original
- `repair-finds-the-differences`: exactly the blocks that differ are transferred, and the digests compared are the root and two below every node that differs
- `proofs-climb-to-the-root`: each block has the digests of its siblings from the leaf up, and hashing along them gives the root
- `audit-finds-the-tampering`: the heads are those of the log before it was tampered with, and both audits stop where a real audit does
- `descent-trace-replays`: the rows are the digests in the order they are compared, and children follow only a digest that differs

## Formal verification

Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.

Lean proves, for a pairing without collisions, that the descent reaches exactly the leaves that differ, that a valid proof names the leaf and that anchored heads expose a rewritten log, and states the repair of each reference case with digests that keep the blocks whole; SHA-256 meets that assumption only computationally, and nothing proves that algorithm.rhai computes this model.

## Teaching notes

Play it with two learners who hold almost the same list and may ask only "what is your digest of this
half?". The first broken exercise never asks about the right half and leaves blocks unrepaired, which
the last comparison of roots shows. The second takes away the kept digests, and a carefully rewritten
log then passes: consistency is not authenticity.

## Accessibility

The trace is a table with one row per comparison: level, node, the first digits of both digests and the
word equal or differs. Nothing is said by colour alone. The plate labels each node with its digest in
text. The depth and the number of differing blocks are sliders that move with the arrow keys, and the
tampering is chosen in a select.

## Run it

The reference request, as the package runs it:

```json input
{"blocks":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,4269880394,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,529953577,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"copy":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,3733009482,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,528905001,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"entry":4,"log":[[3445088502,3707544242,3237646333,3043470786],[1810792879,2836046431,1795144964,706558498],[4288709211,1175100250,2356516611,3815050972],[2743126649,1365648352,3217269042,38992753],[3703915610,2970505568,2274613792,170670536],[3272980113,3573433349,3725542622,4113217390]],"tamper":"rewrite"}
```

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.merkle-tree) · [its plate](https://korczis.github.io/algoglyph/#/p/merkle-tree) · [its code, docs and contract](https://korczis.github.io/algoglyph/#/ide/merkle-tree?file=algorithms%2Fmerkle-tree%2Fi18n%2FREADME.en.md&lang=en) |
| CLI | `echo '{"blocks":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,4269880394,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,529953577,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"copy":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,3733009482,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,528905001,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"entry":4,"log":[[3445088502,3707544242,3237646333,3043470786],[1810792879,2836046431,1795144964,706558498],[4288709211,1175100250,2356516611,3815050972],[2743126649,1365648352,3217269042,38992753],[3703915610,2970505568,2274613792,170670536],[3272980113,3573433349,3725542622,4113217390]],"tamper":"rewrite"}' \| just capabilities invoke algoglyph.merkle-tree -` |
| HTTP | `POST /capabilities/algoglyph.merkle-tree/invoke` (`just capabilities http`) |
| MCP | `algoglyph_merkle-tree` (`algoglyph capabilities mcp`) |

## Version and evidence

| What | State |
|---|---|
| Contract | version 1, `sha256:9af273ecb77a39a7b09d8d342ef972b85a75b84c6219e230b878100b85a594e3` |
| Runtime crate | algoglyph-runtime 0.1.0 |
| Lean model | `algorithms/merkle-tree/algorithm.lean`: compiles with no sorry, admit or axiom; checked by `scripts/lean.mjs` |
| Tests | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Browser audit | `scripts/lib/audit-contract.mjs` |
| Gate | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Package | `sha256:d830fd905c74bd08a0570f839a1862eec3681f4046a25cf0a56df6153c6324d9` |
| The prose of this document | Draft: written by agent (Claude Opus 5.6) |
