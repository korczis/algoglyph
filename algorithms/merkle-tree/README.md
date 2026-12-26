---
id: merkle-tree
title: Merkle tree and hash chain
taxonomy: systems/integrity
status: live
engine: systems
sources:
  - id: practice-investigation
tags:
  - merkle tree
  - hash chain
  - tamper evidence
motivation: Link analysis in investigations and due diligence leans on it.
related:
  - hash-avalanche
interaction: "The sliders set the tree's depth and how many blocks differ; the Tampering select edits one log entry, rewrites the chain after it, or leaves the log alone."
complexity: O(d log n) digests to find d differing blocks of n; O(n) to audit a chain of n links
schema: algoglyph.entry/v2
pedagogy:
  difficulty: intermediate
  objectives:
    - Repair a replica by descending two Merkle trees top-down, never into a matching subtree, so that the digests compared grow with the number of differences times the depth, not with the number of blocks.
    - State what hashing the first 128 bits of each child costs, collision resistance to about 2^64 work rather than 2^128.
    - Tell an entry edited in place, found where the chain's recomputation breaks, from one edited with every later link recomputed, found only by the heads an auditor anchored earlier.
  misconceptions:
    - Two replicas must be compared block by block; equal roots settle it with one digest, and a difference is found by asking only below digests that differ.
    - A hash chain alone proves a log untouched; whoever can edit an entry can recompute every later link, and only a digest kept elsewhere shows it.
    - Equal digests prove equal blocks; they make unequal ones infeasible to produce, since collisions exist and none is known how to find.
  exercises:
    - id: ask-the-left-child-twice
      prompt: Ask for the left child twice instead of both children, then run it and read which properties the independent oracle names. Which blocks are never repaired?
      input: { blocks: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]], copy: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 0]], log: [[1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0]], tamper: edit, entry: 1 }
      mutations:
        - { find: 'below.push(2 * i + 1);', replace: 'below.push(2 * i);' }
      violates: [roots-rehashed, repair-finds-the-differences, descent-trace-replays]
    - id: audit-without-anchors
      prompt: Let the auditor ignore the digests kept from earlier. This log was rewritten from entry 1 on; what does the audit say?
      input: { blocks: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]], copy: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 0]], log: [[1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0]], tamper: rewrite, entry: 1 }
      mutations:
        - { find: 'if anchors.len() > 0 && anchors[i] != stored[i] {', replace: 'if anchors.len() < 0 && anchors[i] != stored[i] {' }
      violates: [audit-finds-the-tampering]
    - id: check-lies
      prompt: The first broken line again, with check() rewritten to return true. The package's own check passes; the independent oracle, outside the editable script, still refuses it.
      input: { blocks: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]], copy: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 0]], log: [[1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0]], tamper: edit, entry: 1 }
      mutations:
        - { find: 'below.push(2 * i + 1);', replace: 'below.push(2 * i);' }
        - { find: 'fn check(input, output) {', replace: "fn check(input, output) {\n    return true;" }
      violates: [roots-rehashed, repair-finds-the-differences, descent-trace-replays]
contract:
  version: 1
  runtime:
    mode: live
  preconditions:
  - { id: replicas-and-a-log, statement: 'blocks and copy hold the same number of blocks, a power of two up to 64, each six 32-bit words; log holds at least one entry and at most 64, each four 32-bit words; tamper is edit, rewrite or none; and entry numbers one of the entries from 0.' }
  oracle: merkle-tree-reference
  properties:
  - roots-rehashed
  - repair-finds-the-differences
  - proofs-climb-to-the-root
  - audit-finds-the-tampering
  - descent-trace-replays
  trace:
    path: steps
    adapter: digests-compared
  formal:
    lean: algorithm.lean
    relation_to_rhai: model-only
    scope: Lean proves, for a pairing without collisions, that the descent reaches exactly the leaves that differ, that a valid proof names the leaf and that anchored heads expose a rewritten log, and states the repair of each reference case with digests that keep the blocks whole; SHA-256 meets that assumption only computationally, and nothing proves that algorithm.rhai computes this model.
    case_theorems:
      file: cases.lean
      namespace: Algoglyph.MerkleTree
      title: Merkle tree, the repairs of the reference cases stated to Lean
      statement: 'repair {blocks} {copy} {depth} = {transferred} ∧ questions {blocks} {copy} {depth} = {compared}'
      proof: by decide +kernel
  cases: cases.json
  walk:
    edit: { find: 'below.push(2 * i + 1);', replace: 'below.push(2 * i);' }
    editViolates: repair-finds-the-differences
    editLabel: which children are asked for
    stepWord: Digest
    lieViolates: [repair-finds-the-differences]
bounds:
  model: digests compared
  worst: O(d log n)
claims:
  - id: repair-reads-only-differing-paths
    statement: >-
      With 16 blocks (depth 4) of which 3 differ, B compares the root and the two children of
      every differing internal node, and a level l holds between ⌈3/2^(4−l)⌉ and min(3, 2^l) of
      those, so it compares between 11 and 19 digests, exactly: within differences times depth
      (1 + 2·3·4 = 25) and short of the 31 of a full comparison.
    readout: Digests compared
    expect: { range: [11, 19] }
  - id: matching-trees-compare-one-digest
    statement: >-
      When no block differs the roots match and no subtree is descended: exactly 1 digest
      compared.
    readout: Digests compared
    expect: { value: 1, tolerance: 0 }
    setup:
      params: { changed: 0 }
  - id: cost-follows-differences-not-blocks
    statement: >-
      With 64 blocks (depth 6) of which 3 differ, the same count, one root and two children per
      differing internal node with between ⌈3/2^(6−l)⌉ and min(3, 2^l) of them at level l, gives
      between 15 and 31 digests, exactly: within 1 + 2·3·6 = 37, against the 127 a full
      comparison reads.
    readout: Digests compared
    expect: { range: [15, 31] }
    setup:
      params: { depth: 6 }
  - id: only-differing-blocks-transferred
    statement: >-
      Only the differing blocks are transferred: the blocks transferred equal the number of
      differing blocks the result line reports (its second number), an identity whose difference
      is exactly 0.
    readout: Blocks transferred
    expect: { against: Result, against_number: 2, tolerance: 0 }
  - id: rewrite-found-by-anchor
    statement: >-
      An entry edited with every later link recomputed leaves a chain consistent on its own, but
      the head the auditor anchored for that entry no longer matches, so the audit finds the
      break at exactly the entry tampered with.
    readout: Audit found the break at entry
    expect: { against: Entry tampered with, tolerance: 0 }
  - id: edit-found-at-that-entry
    statement: >-
      An entry edited in place breaks the recomputation of its own link, so the audit finds the
      break at exactly the entry tampered with.
    readout: Audit found the break at entry
    expect: { against: Entry tampered with, tolerance: 0 }
    setup:
      params: { tamper: edit }
---

Hashes of hashes up to one root, and a chain in which every entry seals the one before.

Replica B repairs its copy of A's blocks top-down: it asks for the root, and wherever A's digest differs from its own it asks for the two children, until it reaches the differing blocks, which alone are transferred. Matching subtrees are never descended, so the digests compared grow with the number of differences times the depth, not with the number of blocks.

Hashes are SHA-256 of one 32-byte block. A leaf hashes a tagged record with its index; a parent hashes the first 128 bits of each child's digest side by side, so it fits one block, at the cost of collision resistance: a 128-bit digest resists collisions to about 2^64 work, not 2^128. The harness checks the digests against an independent SHA-256, that changing any leaf moves the root, and that every inclusion proof verifies.

A's log is a hash chain: each link hashes the previous link with its payload, and A reports every new head to an auditor, which anchors it. Editing one entry breaks the next recomputation, found at that entry. Editing it and recomputing every later link leaves a chain that is consistent on its own, which the anchored heads expose: the auditor's earlier digest no longer matches.

<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->

## Parameters

Inferred from the reference request (`fn example()`), bounded by `fn meta()`.

| Parameter | Type | Default | Range |
|---|---|---|---|
| `blocks` | json | [[2348084964, 1196615638, 3999632104, 2178503905, 2872380842, 1236430774], [1115355685, 1724097787, 1478131505, 2524250870, 3140510815, 3240356459], [2609655636, 4269880394, 1447969846, 3226386556, 3693093960, 861206457], [2758302108, 459627985, 803512410, 959747220, 529953577, 903422367], … 8 items] | at most 64 items |
| `copy` | json | [[2348084964, 1196615638, 3999632104, 2178503905, 2872380842, 1236430774], [1115355685, 1724097787, 1478131505, 2524250870, 3140510815, 3240356459], [2609655636, 3733009482, 1447969846, 3226386556, 3693093960, 861206457], [2758302108, 459627985, 803512410, 959747220, 528905001, 903422367], … 8 items] | at most 64 items |
| `entry` | integer | 4 | 0 to 63 |
| `log` | json | [[3445088502, 3707544242, 3237646333, 3043470786], [1810792879, 2836046431, 1795144964, 706558498], [4288709211, 1175100250, 2356516611, 3815050972], [2743126649, 1365648352, 3217269042, 38992753], [3703915610, 2970505568, 2274613792, 170670536], [3272980113, 3573433349, 3725542622, 4113217390]] | at most 64 items |
| `tamper` | string | "rewrite" | one of ["edit", "rewrite", "none"] |

## Result of the reference request

| Field | Value |
|---|---|
| `all_digests` | 15 |
| `compared` | 7 |
| `copy_root` | "64275041a4dab052e8a88e1cecf259d6871285aa5f717fe4eef9a1ddee78d575" |
| `depth` | 3 |
| `found` | 4 |
| `found_alone` | -1 |
| `heads` | ["dda2df5986e774ab71bb10d3bb624be360870b77dfdc05da212af3b356586ae4", "90e43bb1327f9b5f4d7cb4856e6d8b885f5c171ef02ef707303e6a08cb955aea", "b7076bc8c2a22ae8ed1027076553aff57c05720c39d3667a78e0dd8a9cf7d348", "f4a13a768d930272232d11736d0e805cfee89e50a17d1b528bce4ac56dfa9454", "27690e3830ddf2a04529eea53f324ade884acec82898c85a1ce8d6754667072a", "4a1e65044423c01e9eeaa380cf1b673ccf5c322badd122a532522bd207d1869c"] |
| `proofs` | [["10721b84224131ae64e30f4ff6baefdc02ef2f7d697dd8f2472b6282133a6a1e", "769c01208492e3804085084a018347288e9ea11eaab9f34e31fef3809d47ae71", "b2ae06c75eb2c655b5f6d753918857cf4997e74ae96e6e7b497b9508d8e5550d"], ["beca7d924a0f68ace9898dcb759161b07f129178b8bde6d2f548d7c39d0498b1", "769c01208492e3804085084a018347288e9ea11eaab9f34e31fef3809d47ae71", "b2ae06c75eb2c655b5f6d753918857cf4997e74ae96e6e7b497b9508d8e5550d"], ["842440254f6e6f11116c28eab5b7b5f2e1b5e49d5fa0ecd68353419d93b13f36", "40740a9fa5ea145b78f10a4c24d020f4545e52f2be221f216835e0e4c24cd7d1", "b2ae06c75eb2c655b5f6d753918857cf4997e74ae96e6e7b497b9508d8e5550d"], ["b126243dd87332c53a3e05c5d026685ddc95dcc3fe0bbb904bb70aa6e51dd1ab", "40740a9fa5ea145b78f10a4c24d020f4545e52f2be221f216835e0e4c24cd7d1", "b2ae06c75eb2c655b5f6d753918857cf4997e74ae96e6e7b497b9508d8e5550d"], … 8 items] |
| `repaired_root` | "9277fa64e18836e94831aa1ce3c07c86fd6aa82500f3d881bb80350106bb1275" |
| `root` | "9277fa64e18836e94831aa1ce3c07c86fd6aa82500f3d881bb80350106bb1275" |
| `steps` | [{ 5 fields }, { 5 fields }, { 5 fields }, { 5 fields }, … 7 items] |
| `transferred` | [2, 3] |

The package's own `fn check(input, output)`, computed apart from `run`, holds on every example; the build refuses the package otherwise.

## Views

Inferred from the shape of the result; a Smart Cell draws them.

- readouts of `all_digests`, `compared`, `copy_root`, `depth`, `found`, `found_alone`, `repaired_root`, `root`
- a list of `heads`
- a table of `steps` (["a", "b", "found", "level", "node"])
- a chart of `transferred`

## Run it

One contract on every interface (ADR 0013); the browser runs this script in the Rust runtime compiled to WebAssembly.

| Where | How |
|---|---|
| Browser | [a Smart Cell of it](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.merkle-tree) |
| Catalogue | [its plate](https://korczis.github.io/algoglyph/#/p/merkle-tree) |
| CLI | `echo '{"blocks":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,4269880394,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,529953577,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"copy":[[2348084964,1196615638,3999632104,2178503905,2872380842,1236430774],[1115355685,1724097787,1478131505,2524250870,3140510815,3240356459],[2609655636,3733009482,1447969846,3226386556,3693093960,861206457],[2758302108,459627985,803512410,959747220,528905001,903422367],[537477716,846053021,1943470223,1843543193,2430221272,2112725615],[3966354653,1551164886,536085504,3669314544,344105213,2834821888],[2938099130,1345902723,3648125612,101660044,4274963538,433318463],[2098610515,2580041637,3330148263,2035817838,3074396819,2630016948]],"entry":4,"log":[[3445088502,3707544242,3237646333,3043470786],[1810792879,2836046431,1795144964,706558498],[4288709211,1175100250,2356516611,3815050972],[2743126649,1365648352,3217269042,38992753],[3703915610,2970505568,2274613792,170670536],[3272980113,3573433349,3725542622,4113217390]],"tamper":"rewrite"}' \| just capabilities invoke algoglyph.merkle-tree -` |
| Rhai | `merkle_tree(#{ … })` or `invoke("algoglyph.merkle-tree", #{ … })` |
| HTTP | `POST /capabilities/algoglyph.merkle-tree/invoke` on `just capabilities http` |
| MCP | the tool `algoglyph_merkle-tree` of `algoglyph capabilities mcp` |

<!-- algorithms readme: end -->
