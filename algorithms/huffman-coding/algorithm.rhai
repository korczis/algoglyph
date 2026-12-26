//! # Huffman coding
//!
//! A prefix code built from symbol weights: the two lightest trees are joined under a new parent
//! until one is left, and a symbol's code is its path from the root, 0 for left and 1 for right.
//!
//! The queue is a binary heap of trees ordered by weight, and `comparisons` counts its weight
//! comparisons, as the plate does. Each row of `merges` is one join, the first tree taken on the
//! left. `encoded_length` is the sum of weight times code length over the symbols: the bits the
//! code spends on a text in which each symbol occurs as often as its weight says. `message` is
//! any text over the symbols; `bits` is that text encoded and `decoded` the text read back from
//! the bits alone by walking the tree. A single symbol is one leaf with the empty code, which
//! carries no message. The plate's entropy bound is not reported here: it needs a logarithm, whose
//! last bits depend on the platform.

fn example() {
    // the plate's 14 symbols and Zipf-like weights at its default seed
    #{
        symbols: "abcdefghijklmn",
        weights: [125, 200, 71, 111, 91, 1000, 250, 100, 500, 83, 77, 333, 167, 143],
        message: "feedbackhelm",
    }
}

fn meta() {
    #{
        entry: "huffman-coding",
        params: #{
            symbols: #{ help: "the alphabet, 1 to 64 different characters, one per weight" },
            weights: #{ max_items: 64, help: "how often each symbol occurs, in the order of symbols, each an integer from 1 to 10,000,000,000,000" },
            message: #{ help: "a text over the symbols to encode and decode, at most 1,000 characters; empty for one symbol" },
        },
        examples: #{
            // Fibonacci weights: every merge takes the tree just made, so the tree is a path
            fibonacci: #{ symbols: "abcdefgh", weights: [1, 1, 2, 3, 5, 8, 13, 21], message: "headache" },
            // equal weights, a power of two of them: every code has the same length
            uniform: #{ symbols: "abcdefgh", weights: [5, 5, 5, 5, 5, 5, 5, 5], message: "abcdefgh" },
            // one symbol: one leaf, the empty code
            single: #{ symbols: "a", weights: [7], message: "" },
        },
    }
}

fn run(input) {
    let symbols = input.symbols.to_chars();
    let n = symbols.len();
    if n < 1 || n > 64 {
        throw "there are 1 to 64 symbols";
    }
    if input.weights.len() != n {
        throw "each symbol has one weight";
    }
    let index = #{};
    for i in 0..n {
        let s = symbols[i].to_string();
        if s in index {
            throw `the symbol ${s} is listed twice`;
        }
        index[s] = i;
    }
    let total = 0;
    for w in input.weights {
        if type_of(w) != "i64" || w < 1 || w > 10_000_000_000_000 {
            throw "every weight is an integer from 1 to 10,000,000,000,000";
        }
        total += w;
    }
    let message = input.message.to_chars();
    if message.len() > 1000 {
        throw "the message has at most 1,000 characters";
    }
    if n == 1 && message.len() > 0 {
        throw "one symbol has the empty code, so a message over it cannot be read back";
    }
    for ch in message {
        if !(ch.to_string() in index) {
            throw `the message holds ${ch}, which is not a symbol`;
        }
    }

    // nodes 0..n are the leaves; a merge appends its parent, so children come before parents
    let weight = input.weights;
    let left = [];
    let right = [];
    left.pad(n, -1);
    right.pad(n, -1);
    // the heap of node ids, root at 1; slot 0 is unused
    let q = #{ a: [-1], comparisons: 0 };
    for x in 0..n {
        q.push_id(weight, x);
    }
    let merges = [];
    while q.a.len() > 2 {
        let a = q.pop_id(weight);
        let b = q.pop_id(weight);
        let z = weight.len();
        weight.push(weight[a] + weight[b]);
        left.push(a);
        right.push(b);
        merges.push(#{ left: weight[a], right: weight[b], weight: weight[z] });
        q.push_id(weight, z);
    }

    // from the root down, a child's path is its parent's with one more bit
    let root = weight.len() - 1;
    let path = [];
    path.pad(weight.len(), "");
    let z = root;
    while z >= n {
        path[left[z]] = path[z] + "0";
        path[right[z]] = path[z] + "1";
        z -= 1;
    }

    let codes = [];
    let encoded_length = 0;
    let longest = 0;
    for i in 0..n {
        let len = path[i].len();
        codes.push(#{ symbol: symbols[i].to_string(), weight: weight[i], code: path[i], length: len });
        encoded_length += weight[i] * len;
        if len > longest {
            longest = len;
        }
    }

    let bits = "";
    for ch in message {
        bits += path[index[ch.to_string()]];
    }
    let decoded = "";
    let at = root;
    for bit in bits {
        at = if bit == '0' { left[at] } else { right[at] };
        if at < n {
            decoded += symbols[at];
            at = root;
        }
    }

    #{
        codes: codes,
        merges: merges,
        total_weight: total,
        encoded_length: encoded_length,
        longest_code: longest,
        comparisons: q.comparisons,
        bits: bits,
        message_bits: bits.len(),
        decoded: decoded,
    }
}

// Whether the node at heap position i is lighter than the one at j: one counted comparison.
fn lighter(weight, i, j) {
    this.comparisons += 1;
    weight[this.a[i]] < weight[this.a[j]]
}

fn exch(i, j) {
    let x = this.a[i];
    this.a[i] = this.a[j];
    this.a[j] = x;
}

// Node x goes in at the bottom and rises past every heavier parent.
fn push_id(weight, x) {
    this.a.push(x);
    let k = this.a.len() - 1;
    while k > 1 && this.lighter(weight, k, k / 2) {
        this.exch(k, k / 2);
        k = k / 2;
    }
}

// The lightest node leaves; the last one takes its place and sinks below every lighter child.
fn pop_id(weight) {
    let top = this.a[1];
    let last = this.a.pop();
    let n = this.a.len() - 1;
    if n == 0 {
        return top;
    }
    this.a[1] = last;
    let k = 1;
    while 2 * k <= n {
        let j = 2 * k;
        if j < n && this.lighter(weight, j + 1, j) {
            j += 1;
        }
        if !this.lighter(weight, j, k) {
            break;
        }
        this.exch(k, j);
        k = j;
    }
    top
}

// Independent of `run`: no tree and no heap. The merge weights come from two queues, the sorted
// weights and the sums in the order they were made, which are sorted by themselves; the codes are
// held to their length, to being prefix-free pair by pair and to Kraft's sum of exactly 1; their
// weighted length is the sum of the merge weights; and the bits are the codes put end to end, cut
// back into the message by the code table alone. That the sum of merge weights is the least any
// prefix code reaches is Huffman's theorem, cited and not checked here. The comparisons are only
// bounded: ⌊lg k⌋ for a push into place k and 2⌊lg k⌋ for a pop that leaves k.
fn check(input, output) {
    let symbols = input.symbols.to_chars();
    let n = symbols.len();
    let codes = output.codes;
    if codes.len() != n || output.merges.len() != n - 1 {
        return false;
    }

    // the two queues: every step takes the two smallest of the four numbers at their fronts
    let sorted = input.weights;
    sorted.sort();
    let sums = [];
    let i = 0;
    let j = 0;
    let least = 0;
    for step in output.merges {
        let two = [];
        for k in 0..2 {
            if j >= sums.len() || (i < n && sorted[i] <= sums[j]) {
                two.push(sorted[i]);
                i += 1;
            } else {
                two.push(sums[j]);
                j += 1;
            }
        }
        let sum = two[0] + two[1];
        if step.left != two[0] || step.right != two[1] || step.weight != sum {
            return false;
        }
        sums.push(sum);
        least += sum;
    }

    // the table: each symbol in order with its weight, a string of bits and its length
    let total = 0;
    let weighted = 0;
    let longest = 0;
    let of_symbol = #{};
    let of_code = #{};
    let at_length = [];
    at_length.pad(n + 1, 0);
    for k in 0..n {
        let c = codes[k];
        let len = c.code.len();
        if c.symbol != symbols[k].to_string() || c.weight != input.weights[k] || c.length != len || len >= n {
            return false;
        }
        for bit in c.code {
            if bit != '0' && bit != '1' {
                return false;
            }
        }
        total += c.weight;
        weighted += c.weight * len;
        if len > longest {
            longest = len;
        }
        at_length[len] += 1;
        of_symbol[c.symbol] = c.code;
        of_code[c.code] = c.symbol;
    }
    if output.total_weight != total || output.longest_code != longest || output.encoded_length != weighted || weighted != least {
        return false;
    }
    for x in 0..n {
        for y in 0..n {
            if x != y && codes[y].code.starts_with(codes[x].code) {
                return false;
            }
        }
    }
    // Kraft's sum in integers: two codes of one length weigh as much as one a bit shorter. Codes
    // free of prefixes sum to at most 1, so a sum with nothing left over at any length is 1
    let carried = 0;
    for len in 0..longest {
        carried += at_length[longest - len];
        if carried % 2 != 0 {
            return false;
        }
        carried /= 2;
    }

    let bits = "";
    for ch in input.message {
        bits += of_symbol[ch.to_string()];
    }
    if output.bits != bits || output.message_bits != bits.len() || output.decoded != input.message {
        return false;
    }
    let read = "";
    let word = "";
    for bit in output.bits {
        word += bit;
        if word in of_code {
            read += of_code[word];
            word = "";
        }
    }
    if word != "" || read != input.message {
        return false;
    }

    let most = 0;
    for k in 2..(n + 1) {
        most += lg(k);
    }
    for k in 2..(n + 1) {
        // from k trees to k − 1: two pops, then the parent goes in at place k − 1
        most += 2 * lg(k - 1) + (if k > 2 { 2 * lg(k - 2) } else { 0 }) + lg(k - 1);
    }
    output.comparisons >= 0 && output.comparisons <= most
}

// ⌊lg k⌋ for k ≥ 1.
fn lg(k) {
    let d = 0;
    while k > 1 {
        k /= 2;
        d += 1;
    }
    d
}
