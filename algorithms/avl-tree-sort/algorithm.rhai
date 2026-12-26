//! # AVL tree sort
//!
//! Sort a list of integer keys by inserting them one by one into an AVL tree, a binary search tree
//! that restores, after every insertion, with a single or a double rotation, the rule that the
//! heights of two sibling subtrees differ by at most one; then walk the tree in order and write the
//! keys back.
//!
//! A comparison is the new key against a node on its way down, so an insertion costs at most the
//! height of the tree, which the balance keeps below 1.44 lg(n + 2): O(n log n) comparisons on
//! every input, sorted or reversed included. Each node is one auxiliary write when it is created;
//! the walk is n array writes. Equal keys go right, so the in-order walk keeps their order: the
//! sort is stable.
//!
//! Each row of `steps` is one insertion: the key, the comparisons on its way down, the rotations
//! that rebalanced the path back up (a double rotation counts two) and the height of the tree
//! after it. The rows sum to the totals; below two keys no tree is built and there is no row.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "avl-tree-sort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

// The tree is a map of arrays indexed by node (the input position): key, left, right, height,
// -1 for no child; each function is called on it (`tree.insert(root, i)`) and changes it in place.
fn height_of(x) {
    if x < 0 { 0 } else { this.height[x] }
}

fn fix(x) {
    let l = this.height_of(this.left[x]);
    let r = this.height_of(this.right[x]);
    let m = if l > r { l } else { r };
    this.height[x] = 1 + m;
}

fn rotate_right(y) {
    let x = this.left[y];
    this.left[y] = this.right[x];
    this.right[x] = y;
    this.fix(y);
    this.fix(x);
    x
}

fn rotate_left(x) {
    let y = this.right[x];
    this.right[x] = this.left[y];
    this.left[y] = x;
    this.fix(x);
    this.fix(y);
    y
}

fn rebalance(x) {
    this.fix(x);
    let b = this.height_of(this.left[x]) - this.height_of(this.right[x]);
    if b > 1 {
        let l = this.left[x];
        if this.height_of(this.left[l]) < this.height_of(this.right[l]) {
            this.left[x] = this.rotate_left(l);
            this.rotations += 1;
        }
        this.rotations += 1;
        return this.rotate_right(x);
    }
    if b < -1 {
        let r = this.right[x];
        if this.height_of(this.right[r]) < this.height_of(this.left[r]) {
            this.right[x] = this.rotate_right(r);
            this.rotations += 1;
        }
        this.rotations += 1;
        return this.rotate_left(x);
    }
    x
}

fn insert(node, id) {
    if node < 0 {
        return id;
    }
    this.comparisons += 1;
    if this.key[id] < this.key[node] {
        let l = this.left[node];
        this.left[node] = this.insert(l, id);
    } else {
        let r = this.right[node];
        this.right[node] = this.insert(r, id);
    }
    this.rebalance(node)
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let writes = 0;
    let aux_writes = 0;
    let tree = #{ key: [], left: [], right: [], height: [], comparisons: 0, rotations: 0 };
    let root = -1;
    let steps = [];
    if n >= 2 {
        for i in 0..n {
            tree.key.push(a[i]);
            tree.left.push(-1);
            tree.right.push(-1);
            tree.height.push(1);
            aux_writes += 1;
            let c = tree.comparisons;
            let r = tree.rotations;
            root = tree.insert(root, i);
            steps.push(#{
                step: i + 1,
                key: a[i],
                comparisons: tree.comparisons - c,
                rotations: tree.rotations - r,
                height: tree.height[root],
            });
        }
        let stack = [];
        let cur = root;
        let k = 0;
        while cur >= 0 || stack.len() > 0 {
            while cur >= 0 {
                stack.push(cur);
                cur = tree.left[cur];
            }
            let node = stack.pop();
            a[k] = tree.key[node];
            writes += 1;
            k += 1;
            cur = tree.right[node];
        }
    }
    let height = if root >= 0 { tree.height[root] } else { 0 };
    #{
        n: n,
        comparisons: tree.comparisons,
        rotations: tree.rotations,
        height: height,
        writes: writes,
        aux_writes: aux_writes,
        sorted: a,
        steps: steps,
    }
}

// The greatest height of an AVL tree of m nodes: the largest h whose sparsest AVL tree, N(h) =
// N(h − 1) + N(h − 2) + 1 nodes, has at most m.
fn most_height(m) {
    let h = 0;
    let p = 0;
    let q = 1;
    while q <= m {
        let r = q + p + 1;
        p = q;
        q = r;
        h += 1;
    }
    h
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the walk is n writes and every node one auxiliary write; the totals are the sums of the rows. A
// row is held to what is true of every AVL tree: its height h leaves room for its nodes and is no
// greater than most_height allows; every way down it ends after ⌈h / 2⌉ to h nodes; an insertion
// makes it at most one higher, only along a way of h nodes and without a rotation, and one at the
// end of such a way that does not make it higher rotates, twice at most. Which of these the
// rotations were only the tree itself tells, so they are judged by these bounds.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let steps = output.steps;
    let nodes = if n >= 2 { n } else { 0 };
    if !ascending(output.sorted) || !same_keys(a, output.sorted) || steps.len() != nodes {
        return false;
    }
    let high = 0;
    // the nodes a full tree of this height has
    let room = 0;
    for i in 0..nodes {
        let r = steps[i];
        let grown = r.height - high;
        if grown == 1 {
            room = 2 * room + 1;
        }
        if r.step != i + 1
            || r.key != a[i]
            || grown < 0
            || grown > 1
            || room < i + 1
            || r.height > most_height(i + 1)
            || r.comparisons < (high + 1) / 2
            || r.comparisons > high
            || r.rotations < 0
            || r.rotations > 2
            || (grown == 1 && (r.comparisons != high || r.rotations != 0))
            || (grown == 0 && r.comparisons == high && r.rotations == 0)
        {
            return false;
        }
        high = r.height;
    }
    output.n == n
        && output.height == high
        && output.writes == nodes
        && output.aux_writes == nodes
        && output.comparisons == total(steps, "comparisons")
        && output.rotations == total(steps, "rotations")
}

// True when every key of `s` is at most the key after it.
fn ascending(s) {
    for i in 1..s.len() {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    true
}

// True when the ascending list `s` holds every key of `a` exactly as often: each key of `a` is
// found by binary search at the start of its run in `s` and tallied there, and every run's tally
// must equal its length.
fn same_keys(a, s) {
    let n = s.len();
    if a.len() != n {
        return false;
    }
    let taken = [];
    taken.pad(n, 0);
    for x in a {
        let lo = 0;
        let hi = n;
        while lo < hi {
            let mid = (lo + hi) / 2;
            if s[mid] < x {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        if lo >= n || s[lo] != x {
            return false;
        }
        taken[lo] += 1;
    }
    let i = 0;
    while i < n {
        let j = i;
        while j < n && s[j] == s[i] {
            j += 1;
        }
        if taken[i] != j - i {
            return false;
        }
        i = j;
    }
    true
}

// What the rows of `steps` add up to in one counter.
fn total(steps, counter) {
    let sum = 0;
    for r in steps {
        sum += r[counter];
    }
    sum
}
