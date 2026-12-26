//! # Cartesian tree sort
//!
//! Sort a list of integer keys through their Cartesian tree, the binary tree that is a min-heap
//! and whose in-order walk is the input, built in one pass with a stack along its right spine; then
//! a priority queue starts with the root, and each step takes out the smallest queued node, writes
//! its key and queues its two children.
//!
//! A comparison is two keys against each other, on the stack or in the queue's binary heap. The
//! queue only ever holds the children of nodes already written, so on input that is nearly sorted
//! it stays small and the sort takes O(n log(Osc/n)) comparisons (Levcopoulos and Petersson 1989);
//! `widest_queue` is its largest size. The nodes are n auxiliary writes, the queue's cells more,
//! counted as the cells whose key changes from one step to the next; the output is n array writes.
//!
//! Each row of `steps` is one key written out: the node the queue gave up, its key, the queue's
//! size after the node's children joined it and the heap comparisons of that step. The stack's
//! comparisons come before the first row; below two keys nothing is built and there is no row.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "cartesian-tree-sort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let writes = 0;
    let aux_writes = 0;
    let widest = 0;
    let steps = [];
    if n >= 2 {
        let nodes = a;
        aux_writes += n;
        let left = [];
        left.pad(n, -1);
        let right = [];
        right.pad(n, -1);
        let stack = [];
        for i in 0..n {
            let last = -1;
            while stack.len() > 0 {
                let top = stack[stack.len() - 1];
                comparisons += 1;
                if nodes[top] > nodes[i] {
                    last = stack.pop();
                } else {
                    break;
                }
            }
            left[i] = last;
            if stack.len() > 0 {
                right[stack[stack.len() - 1]] = i;
            }
            stack.push(i);
        }
        // the queue: a binary heap of node indices, by key; `shown` its cells as last counted
        let heap = [stack[0]];
        let shown = [];
        for k in 0..n {
            let before = comparisons;
            let m = heap[0];
            let tail = heap.pop();
            if heap.len() > 0 {
                heap[0] = tail;
                let i = 0;
                loop {
                    let l = 2 * i + 1;
                    if l >= heap.len() {
                        break;
                    }
                    let r = l + 1;
                    let c = l;
                    if r < heap.len() {
                        comparisons += 1;
                        if nodes[heap[r]] < nodes[heap[l]] {
                            c = r;
                        }
                    }
                    comparisons += 1;
                    if nodes[heap[c]] < nodes[heap[i]] {
                        let t = heap[i];
                        heap[i] = heap[c];
                        heap[c] = t;
                        i = c;
                    } else {
                        break;
                    }
                }
            }
            a[k] = nodes[m];
            writes += 1;
            for child in [left[m], right[m]] {
                if child >= 0 {
                    heap.push(child);
                    let i = heap.len() - 1;
                    while i > 0 {
                        let p = (i - 1) / 2;
                        comparisons += 1;
                        if nodes[heap[i]] < nodes[heap[p]] {
                            let t = heap[i];
                            heap[i] = heap[p];
                            heap[p] = t;
                            i = p;
                        } else {
                            break;
                        }
                    }
                }
            }
            if heap.len() > widest {
                widest = heap.len();
            }
            steps.push(#{
                step: k + 1,
                node: m,
                key: nodes[m],
                queue: heap.len(),
                comparisons: comparisons - before,
            });
            for c in 0..heap.len() {
                if c >= shown.len() || shown[c] != heap[c] {
                    aux_writes += 1;
                }
            }
            shown = heap;
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        widest_queue: widest,
        writes: writes,
        aux_writes: aux_writes,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does,
// and the output is n writes. A row gives up a node of its key, no node twice. In the Cartesian
// tree a node has a left child exactly when the key before it is larger, and a right one when the
// key after it is not smaller, so the input alone tells how the queue grows and shrinks. The
// stack's comparisons are counted from the input; those of the heap, and the cells it changes, have
// bounds alone, from the queue's size, since the heap's order within the queue is in no row.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    let rows = if n >= 2 { n } else { 0 };
    if !ascending(s) || !same_keys(a, s) || steps.len() != rows {
        return false;
    }
    let used = [];
    used.pad(n, false);
    let queue = 1;
    let widest = 0;
    let least_cells = rows;
    let most_cells = rows;
    for k in 0..rows {
        let r = steps[k];
        let m = r.node;
        if r.step != k + 1
            || r.key != s[k]
            || m < 0
            || m >= n
            || used[m]
            || a[m] != s[k]
            || queue < 1
        {
            return false;
        }
        used[m] = true;
        queue -= 1;
        // the last node of the queue takes the root's cell and sinks: two comparisons a level, one
        // where there is a single child
        let least = if queue > 2 { 2 } else { queue / 2 };
        let most = if queue > 2 { 2 * lg(queue) } else { least };
        let moved = if queue > 0 { 1 } else { 0 };
        let cells = if queue > 0 { lg(queue) + 1 } else { 0 };
        let children = 0;
        if m > 0 && a[m - 1] > a[m] {
            children += 1;
        }
        if m + 1 < n && a[m + 1] >= a[m] {
            children += 1;
        }
        // each child rises from a new cell at the end of the queue
        for child in 0..children {
            queue += 1;
            if queue > 1 {
                least += 1;
            }
            most += lg(queue);
            cells += lg(queue) + 1;
        }
        if r.queue != queue || r.comparisons < least || r.comparisons > most {
            return false;
        }
        least_cells += if children > moved { children } else { moved };
        most_cells += if cells < queue { cells } else { queue };
        if queue > widest {
            widest = queue;
        }
    }
    let built = if n >= 2 { building(a) } else { 0 };
    output.n == n
        && output.widest_queue == widest
        && output.writes == rows
        && output.comparisons == built + total(steps, "comparisons")
        && output.aux_writes >= least_cells
        && output.aux_writes <= most_cells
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

// ⌊lg m⌋, and 0 below 2.
fn lg(m) {
    let e = 0;
    let p = 2;
    while p <= m {
        p *= 2;
        e += 1;
    }
    e
}

// The comparisons that build the Cartesian tree of `a` on the stack: one for each key a smaller
// later one takes off it, and one for each key that finds one not larger to stay on.
fn building(a) {
    let n = a.len();
    let c = 0;
    let least = a[0];
    for i in 1..n {
        if a[i] >= least {
            c += 1;
        } else {
            least = a[i];
        }
    }
    least = a[n - 1];
    for i in 1..n {
        let x = a[n - 1 - i];
        if x > least {
            c += 1;
        } else {
            least = x;
        }
    }
    c
}
