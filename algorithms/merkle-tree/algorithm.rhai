//! # Merkle tree and hash chain
//!
//! Hash n blocks pairwise up to one root, so that a replica finds the blocks that differ by
//! descending only where digests differ, and a short list of siblings proves one block against the
//! root; and seal a log as a hash chain, so that an auditor finds the entry tampered with.
//!
//! Every digest is SHA-256 of one 32-byte record, eight 32-bit words, big-endian. A leaf hashes
//! the word 0x6c656166 ('leaf'), the block's index and its six words. A parent hashes the first 128
//! bits of its left child's digest and then of its right child's, so what binds a tree together is
//! a 128-bit digest: finding a collision takes about 2^64 work, not 2^128. A chain link hashes the
//! first 128 bits of the previous link (zeros before entry 0) with the entry's four words.
//!
//! `blocks` is replica A's data and `copy` replica B's, a power of two of blocks each. B compares
//! the root and, below every digest that differs, the two children: `compared` counts those
//! digests, against `all_digests` in the whole tree. `transferred` lists the blocks the descent
//! reaches, and `repaired_root` is B's root once they are replaced by A's. `proofs[i]` lists the
//! sibling digests of block i from its leaf up to the root. `steps` has one row per digest compared:
//! the level above the leaves, the node, the first eight digits of both digests and what was found.
//!
//! `heads` are the chain's digests as the auditor anchored them, before one bit of the first word
//! of entry `entry` is flipped. `tamper` "edit" leaves the stored digests alone, "rewrite"
//! recomputes every one from that entry on, and "none" changes nothing. `found_alone` is the first
//! entry whose stored digest disagrees with its recomputation, `found` the first that disagrees
//! with it or with its anchor, and −1 means none: a rewrite is found only by the anchors.

fn example() {
    // the plate's kernel at its default seed: depth 3, two blocks differing, the first six log
    // entries, and the entry its run tampers with
    #{
        blocks: [
            [2348084964, 1196615638, 3999632104, 2178503905, 2872380842, 1236430774],
            [1115355685, 1724097787, 1478131505, 2524250870, 3140510815, 3240356459],
            [2609655636, 4269880394, 1447969846, 3226386556, 3693093960, 861206457],
            [2758302108, 459627985, 803512410, 959747220, 529953577, 903422367],
            [537477716, 846053021, 1943470223, 1843543193, 2430221272, 2112725615],
            [3966354653, 1551164886, 536085504, 3669314544, 344105213, 2834821888],
            [2938099130, 1345902723, 3648125612, 101660044, 4274963538, 433318463],
            [2098610515, 2580041637, 3330148263, 2035817838, 3074396819, 2630016948],
        ],
        copy: [
            [2348084964, 1196615638, 3999632104, 2178503905, 2872380842, 1236430774],
            [1115355685, 1724097787, 1478131505, 2524250870, 3140510815, 3240356459],
            [2609655636, 3733009482, 1447969846, 3226386556, 3693093960, 861206457],
            [2758302108, 459627985, 803512410, 959747220, 528905001, 903422367],
            [537477716, 846053021, 1943470223, 1843543193, 2430221272, 2112725615],
            [3966354653, 1551164886, 536085504, 3669314544, 344105213, 2834821888],
            [2938099130, 1345902723, 3648125612, 101660044, 4274963538, 433318463],
            [2098610515, 2580041637, 3330148263, 2035817838, 3074396819, 2630016948],
        ],
        log: [
            [3445088502, 3707544242, 3237646333, 3043470786],
            [1810792879, 2836046431, 1795144964, 706558498],
            [4288709211, 1175100250, 2356516611, 3815050972],
            [2743126649, 1365648352, 3217269042, 38992753],
            [3703915610, 2970505568, 2274613792, 170670536],
            [3272980113, 3573433349, 3725542622, 4113217390],
        ],
        tamper: "rewrite",
        entry: 4,
    }
}

fn meta() {
    #{
        entry: "merkle-tree",
        params: #{
            blocks: #{ max_items: 64, help: "replica A's blocks, a power of two of them, six 32-bit words each" },
            copy: #{ max_items: 64, help: "replica B's blocks, as many as A's" },
            log: #{ max_items: 64, help: "the log's entries, four 32-bit words each" },
            tamper: #{ options: ["edit", "rewrite", "none"], help: "edit one entry, or also recompute every later link" },
            entry: #{ min: 0, max: 63, help: "the entry tampered with, counted from 0" },
        },
        examples: #{
            // equal replicas compare one digest; an edit in place is found without any anchor
            equal_replicas: #{
                blocks: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]],
                copy: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]],
                log: [[1, 0, 0, 0], [2, 0, 0, 0], [3, 0, 0, 0]],
                tamper: "edit",
                entry: 1,
            },
        },
    }
}

fn round_constants() {
    [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ]
}

// SHA-256 of the 32 bytes of eight 32-bit words, as eight words. Integers have 64 bits, so a
// word shifted left by at most 30 and a sum of five words are exact; each is then cut to 32 bits.
fn sha256(k, words) {
    let w = words;
    w.push(0x80000000);
    w.pad(15, 0);
    w.push(256);
    for i in 16..64 {
        let x = w[i - 15];
        let y = w[i - 2];
        let s0 = ((x >> 7) | (x << 25)) ^ ((x >> 18) | (x << 14)) ^ (x >> 3);
        let s1 = ((y >> 17) | (y << 15)) ^ ((y >> 19) | (y << 13)) ^ (y >> 10);
        w.push((w[i - 16] + (s0 & 0xffffffff) + w[i - 7] + (s1 & 0xffffffff)) & 0xffffffff);
    }
    let a = 0x6a09e667;
    let b = 0xbb67ae85;
    let c = 0x3c6ef372;
    let d = 0xa54ff53a;
    let e = 0x510e527f;
    let f = 0x9b05688c;
    let g = 0x1f83d9ab;
    let h = 0x5be0cd19;
    for i in 0..64 {
        let s1 = (((e >> 6) | (e << 26)) ^ ((e >> 11) | (e << 21)) ^ ((e >> 25) | (e << 7))) & 0xffffffff;
        let t1 = h + s1 + ((e & f) ^ ((e ^ 0xffffffff) & g)) + k[i] + w[i];
        let s0 = (((a >> 2) | (a << 30)) ^ ((a >> 13) | (a << 19)) ^ ((a >> 22) | (a << 10))) & 0xffffffff;
        let t2 = s0 + ((a & b) ^ (a & c) ^ (b & c));
        h = g;
        g = f;
        f = e;
        e = (d + t1) & 0xffffffff;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) & 0xffffffff;
    }
    [
        (0x6a09e667 + a) & 0xffffffff, (0xbb67ae85 + b) & 0xffffffff,
        (0x3c6ef372 + c) & 0xffffffff, (0xa54ff53a + d) & 0xffffffff,
        (0x510e527f + e) & 0xffffffff, (0x9b05688c + f) & 0xffffffff,
        (0x1f83d9ab + g) & 0xffffffff, (0x5be0cd19 + h) & 0xffffffff,
    ]
}

fn leaf_hash(k, i, b) {
    sha256(k, [0x6c656166, i, b[0], b[1], b[2], b[3], b[4], b[5]])
}

fn node_hash(k, l, r) {
    sha256(k, [l[0], l[1], l[2], l[3], r[0], r[1], r[2], r[3]])
}

fn link_hash(k, p, e) {
    sha256(k, [p[0], p[1], p[2], p[3], e[0], e[1], e[2], e[3]])
}

fn hex(digest) {
    let s = "";
    for w in digest {
        let h = w.to_hex();
        while h.len() < 8 {
            h = "0" + h;
        }
        s += h;
    }
    s
}

fn valid_words(rows, count) {
    for row in rows {
        if type_of(row) != "array" || row.len() != count {
            return false;
        }
        for w in row {
            if type_of(w) != "i64" || w < 0 || w > 0xffffffff {
                return false;
            }
        }
    }
    true
}

// Level by level: the leaves' digests first, the root alone last.
fn build(k, blocks) {
    let level = [];
    for i in 0..blocks.len() {
        level.push(leaf_hash(k, i, blocks[i]));
    }
    let levels = [level];
    while level.len() > 1 {
        let next = [];
        for i in 0..level.len() / 2 {
            next.push(node_hash(k, level[2 * i], level[2 * i + 1]));
        }
        level = next;
        levels.push(level);
    }
    levels
}

// The first entry whose stored digest is not its recomputation or, with anchors, not its
// anchor; −1 when there is none.
fn audit(k, log, stored, anchors) {
    let prev = [0, 0, 0, 0];
    for i in 0..log.len() {
        if link_hash(k, prev, log[i]) != stored[i] {
            return i;
        }
        if anchors.len() > 0 && anchors[i] != stored[i] {
            return i;
        }
        prev = stored[i];
    }
    -1
}

fn run(input) {
    let blocks = input.blocks;
    let n = blocks.len();
    if n < 1 || (n & (n - 1)) != 0 {
        throw "the number of blocks is a power of two";
    }
    if input.copy.len() != n {
        throw "the copy has as many blocks as the original";
    }
    if !valid_words(blocks, 6) || !valid_words(input.copy, 6) {
        throw "a block is six integers from 0 to 4294967295";
    }
    if input.log.len() < 1 || !valid_words(input.log, 4) {
        throw "the log has at least one entry, each four integers from 0 to 4294967295";
    }
    if input.entry >= input.log.len() {
        throw "the entry tampered with is one of the log's";
    }
    let k = round_constants();
    let a = build(k, blocks);
    let b = build(k, input.copy);
    let depth = a.len() - 1;

    // the descent, one level at a time, over the nodes whose parents differ
    let ask = [0];
    let compared = 0;
    let level = depth;
    let transferred = [];
    let steps = [];
    while level >= 0 {
        let below = [];
        for i in ask {
            compared += 1;
            steps.push(told(level, i, a[level][i], b[level][i]));
            if a[level][i] != b[level][i] {
                if level == 0 {
                    transferred.push(i);
                } else {
                    below.push(2 * i);
                    below.push(2 * i + 1);
                }
            }
        }
        ask = below;
        level -= 1;
    }
    let repaired = input.copy;
    for i in transferred {
        repaired[i] = blocks[i];
    }

    let proofs = [];
    for i in 0..n {
        let path = [];
        let j = i;
        for l in 0..depth {
            path.push(hex(a[l][j ^ 1]));
            j = j >> 1;
        }
        proofs.push(path);
    }

    // the chain, its anchors, the tampering and the two audits
    let log = input.log;
    let stored = [];
    let prev = [0, 0, 0, 0];
    for e in log {
        prev = link_hash(k, prev, e);
        stored.push(prev);
    }
    let anchors = stored;
    if input.tamper != "none" {
        log[input.entry][0] = log[input.entry][0] ^ 1;
    }
    if input.tamper == "rewrite" {
        for i in input.entry..log.len() {
            stored[i] = link_hash(k, if i == 0 { [0, 0, 0, 0] } else { stored[i - 1] }, log[i]);
        }
    }
    #{
        root: hex(a[depth][0]),
        copy_root: hex(b[depth][0]),
        repaired_root: hex(build(k, repaired)[depth][0]),
        depth: depth,
        compared: compared,
        all_digests: 2 * n - 1,
        transferred: transferred,
        proofs: proofs,
        heads: anchors.map(|d| hex(d)),
        found_alone: audit(k, log, stored, []),
        found: audit(k, log, stored, anchors),
        steps: steps,
    }
}

// One row of the trace: two digests compared at a node.
fn told(level, node, a, b) {
    #{
        level: level,
        node: node,
        a: hex(a).sub_string(0, 8),
        b: hex(b).sub_string(0, 8),
        found: if a == b { "equal" } else { "differs" },
    }
}

// The digest over blocks lo to lo + size − 1, by recursion from the top.
fn subtree(k, blocks, lo, size) {
    if size == 1 {
        return leaf_hash(k, lo, blocks[lo]);
    }
    let half = size / 2;
    node_hash(k, subtree(k, blocks, lo, half), subtree(k, blocks, lo + half, half))
}

// The first four words of a digest written in hexadecimal.
fn head_words(s) {
    let words = [];
    for i in 0..4 {
        words.push(parse_int(s.sub_string(8 * i, 8), 16));
    }
    words
}

// Another method than `run`, which builds the trees level by level and descends them; both use
// the one `sha256` above, which the tests hold to a library's. The roots are recomputed by
// recursion from the leaves; the blocks transferred are those that differ word by word, with no
// digest read; the digests compared are 1 plus 2 for each distinct ancestor of a differing
// block; every proof is climbed from its block to the root, and its siblings are the digests
// their own blocks climb to; each head is checked from the head before it; where each audit stops is
// known from the kind of tampering; and the rows of the trace are the root and, level by level, the
// nodes whose parent stands above a block that differs.
fn check(input, output) {
    let k = round_constants();
    let n = input.blocks.len();
    if output.root != hex(subtree(k, input.blocks, 0, n))
        || output.copy_root != hex(subtree(k, input.copy, 0, n))
        || output.repaired_root != output.root {
        return false;
    }
    let differing = [];
    for i in 0..n {
        for w in 0..6 {
            if input.blocks[i][w] != input.copy[i][w] {
                differing.push(i);
                break;
            }
        }
    }
    if output.transferred != differing {
        return false;
    }
    let depth = 0;
    let compared = 1;
    let size = 2;
    while size <= n {
        depth += 1;
        let last = -1;
        for i in differing {
            if i / size != last {
                last = i / size;
                compared += 2;
            }
        }
        size *= 2;
    }
    if output.depth != depth || output.compared != compared || output.all_digests != 2 * n - 1 {
        return false;
    }
    if output.proofs.len() != n {
        return false;
    }
    let climbed = [];
    for l in 0..depth {
        let row = [];
        row.pad(n >> l, "");
        climbed.push(row);
    }
    for i in 0..n {
        let path = output.proofs[i];
        if path.len() != depth {
            return false;
        }
        let d = leaf_hash(k, i, input.blocks[i]);
        let j = i;
        for l in 0..depth {
            if path[l].len() != 64 {
                return false;
            }
            climbed[l][j] = hex(d);
            let sibling = head_words(path[l]);
            d = if j % 2 == 1 { node_hash(k, sibling, d) } else { node_hash(k, d, sibling) };
            j /= 2;
        }
        if hex(d) != output.root {
            return false;
        }
    }
    // a parent reads half of each child's digest: the whole of a sibling is held to the digest
    // its own blocks climb to
    for i in 0..n {
        for l in 0..depth {
            if output.proofs[i][l] != climbed[l][(i >> l) ^ 1] {
                return false;
            }
        }
    }
    let m = input.log.len();
    if output.heads.len() != m {
        return false;
    }
    for i in 0..m {
        let prev = if i == 0 { [0, 0, 0, 0] } else { head_words(output.heads[i - 1]) };
        if output.heads[i] != hex(link_hash(k, prev, input.log[i])) {
            return false;
        }
    }
    let alone = if input.tamper == "edit" { input.entry } else { -1 };
    let anchored = if input.tamper == "none" { -1 } else { input.entry };
    let ours = build(k, input.blocks);
    let theirs = build(k, input.copy);
    let rows = [];
    for up in 0..=depth {
        let level = depth - up;
        for node in 0..(n >> level) {
            if up == 0 || differing.some(|i| i >> (level + 1) == node / 2) {
                rows.push(told(level, node, ours[level][node], theirs[level][node]));
            }
        }
    }
    output.found_alone == alone && output.found == anchored && output.steps == rows
}
