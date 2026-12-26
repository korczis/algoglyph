//! # Sort Tapestry
//!
//! Sort one row of non-negative integer keys with each of the tapestry's algorithms (bubble,
//! cocktail shaker, insertion, selection, Shell with Ciura's gaps, comb, Lomuto quicksort,
//! heapsort, bottom-up merge and LSD radix in base 4) and set their costs side by side, counted as
//! the tapestry counts them.
//!
//! Each row of `algorithms` is one algorithm on the same keys: its comparisons and its writes, an
//! exchange two writes, a merge or radix placement one, and the keys it leaves. The quadratic sorts
//! pay n(n − 1)/2 comparisons or close to it, the n log n ones about n lg n, and radix sort none at
//! all: one pass of n writes per base-4 digit of the largest key.

fn example() {
    #{ keys: [9, 3, 14, 0, 11, 6, 15, 1, 12, 7, 4, 13, 2, 10, 5, 8] }
}

fn meta() {
    #{
        entry: "sort-tapestry",
        params: #{
            keys: #{
                max_items: 192,
                help: "one row of non-negative integer keys, in their input order",
            },
        },
    }
}

fn exchange(i, j) {
    let t = this[i];
    this[i] = this[j];
    this[j] = t;
}

fn bubble(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    for i in 0..(n - 1) {
        let swapped = false;
        for j in 0..(n - 1 - i) {
            c += 1;
            if a[j] > a[j + 1] {
                a.exchange(j, j + 1);
                w += 2;
                swapped = true;
            }
        }
        if !swapped {
            break;
        }
    }
    [c, w, a]
}

fn cocktail(a) {
    let c = 0;
    let w = 0;
    let lo = 0;
    let hi = a.len() - 1;
    let swapped = true;
    while swapped && lo < hi {
        swapped = false;
        for j in lo..hi {
            c += 1;
            if a[j] > a[j + 1] {
                a.exchange(j, j + 1);
                w += 2;
                swapped = true;
            }
        }
        hi -= 1;
        let j = hi;
        while j > lo {
            c += 1;
            if a[j - 1] > a[j] {
                a.exchange(j - 1, j);
                w += 2;
                swapped = true;
            }
            j -= 1;
        }
        lo += 1;
    }
    [c, w, a]
}

fn insertion(a) {
    let c = 0;
    let w = 0;
    for i in 1..a.len() {
        let j = i;
        while j > 0 {
            c += 1;
            if a[j - 1] <= a[j] {
                break;
            }
            a.exchange(j - 1, j);
            w += 2;
            j -= 1;
        }
    }
    [c, w, a]
}

fn selection(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    for i in 0..(n - 1) {
        let m = i;
        for j in (i + 1)..n {
            c += 1;
            if a[j] < a[m] {
                m = j;
            }
        }
        if m != i {
            a.exchange(i, m);
            w += 2;
        }
    }
    [c, w, a]
}

fn shell(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    for gap in [701, 301, 132, 57, 23, 10, 4, 1] {
        if gap >= n {
            continue;
        }
        for i in gap..n {
            let j = i;
            while j >= gap {
                c += 1;
                if a[j - gap] <= a[j] {
                    break;
                }
                a.exchange(j - gap, j);
                w += 2;
                j -= gap;
            }
        }
    }
    [c, w, a]
}

fn comb(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    let gap = n;
    let sorted = false;
    while !sorted {
        gap = (gap.to_float() / 1.3).floor().to_int();
        if gap <= 1 {
            gap = 1;
            sorted = true;
        }
        let i = 0;
        while i + gap < n {
            c += 1;
            if a[i] > a[i + gap] {
                a.exchange(i, i + gap);
                w += 2;
                sorted = false;
            }
            i += 1;
        }
    }
    [c, w, a]
}

fn quick(a) {
    let c = 0;
    let w = 0;
    let stack = [[0, a.len() - 1]];
    while stack.len() > 0 {
        let range = stack.pop();
        let lo = range[0];
        let hi = range[1];
        if lo >= hi {
            continue;
        }
        let pivot = a[hi];
        let i = lo;
        for j in lo..hi {
            c += 1;
            if a[j] < pivot {
                if i != j {
                    a.exchange(i, j);
                    w += 2;
                }
                i += 1;
            }
        }
        if i != hi {
            a.exchange(i, hi);
            w += 2;
        }
        stack.push([i + 1, hi]);
        stack.push([lo, i - 1]);
    }
    [c, w, a]
}

// Sink the key at `start` within [0, end] of the max-heap it is called on; returns [c, w].
fn sift(start, end) {
    let c = 0;
    let w = 0;
    let root = start;
    while 2 * root + 1 <= end {
        let child = 2 * root + 1;
        let top = root;
        c += 1;
        if this[top] < this[child] {
            top = child;
        }
        if child + 1 <= end {
            c += 1;
            if this[top] < this[child + 1] {
                top = child + 1;
            }
        }
        if top == root {
            break;
        }
        this.exchange(root, top);
        w += 2;
        root = top;
    }
    [c, w]
}

fn heap(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    let s = if n >= 2 { (n - 2) / 2 } else { -1 };
    while s >= 0 {
        let r = a.sift(s, n - 1);
        c += r[0];
        w += r[1];
        s -= 1;
    }
    let end = n - 1;
    while end > 0 {
        a.exchange(0, end);
        w += 2;
        let r = a.sift(0, end - 1);
        c += r[0];
        w += r[1];
        end -= 1;
    }
    [c, w, a]
}

fn merge(a) {
    let n = a.len();
    let c = 0;
    let w = 0;
    let aux = a;
    let width = 1;
    while width < n {
        let lo = 0;
        while lo < n - width {
            let mid = lo + width - 1;
            let hi = lo + 2 * width - 1;
            if hi > n - 1 {
                hi = n - 1;
            }
            for k in lo..(hi + 1) {
                aux[k] = a[k];
            }
            let i = lo;
            let j = mid + 1;
            for k in lo..(hi + 1) {
                if i > mid {
                    a[k] = aux[j];
                    j += 1;
                } else if j > hi {
                    a[k] = aux[i];
                    i += 1;
                } else {
                    c += 1;
                    if aux[j] < aux[i] {
                        a[k] = aux[j];
                        j += 1;
                    } else {
                        a[k] = aux[i];
                        i += 1;
                    }
                }
                w += 1;
            }
            lo += 2 * width;
        }
        width *= 2;
    }
    [c, w, a]
}

fn radix(a) {
    let w = 0;
    let max = 0;
    for v in a {
        if v > max {
            max = v;
        }
    }
    let exp = 1;
    while max / exp > 0 {
        let buckets = [[], [], [], []];
        for v in a {
            buckets[(v / exp) % 4].push(v);
        }
        let k = 0;
        for b in buckets {
            for v in b {
                a[k] = v;
                w += 1;
                k += 1;
            }
        }
        exp *= 4;
    }
    [0, w, a]
}

// The tapestry's algorithms, in the order its picker lists them.
fn algorithm_ids() {
    ["bubble", "cocktail", "insertion", "selection", "shell", "comb", "quick", "heap", "merge", "radix"]
}

fn run(input) {
    let keys = input.keys;
    for k in keys {
        if k < 0 {
            throw "a key is negative; the tapestry's radix sort takes keys from 0 up";
        }
    }
    let rows = [];
    for id in algorithm_ids() {
        let r = switch id {
            "bubble" => bubble(keys),
            "cocktail" => cocktail(keys),
            "insertion" => insertion(keys),
            "selection" => selection(keys),
            "shell" => shell(keys),
            "comb" => comb(keys),
            "quick" => quick(keys),
            "heap" => heap(keys),
            "merge" => merge(keys),
            _ => radix(keys),
        };
        rows.push(#{ algorithm: id, comparisons: r[0], writes: r[1], sorted: r[2] });
    }
    #{ n: keys.len(), algorithms: rows }
}

// Independent of `run`: every algorithm leaves the keys ascending and holds each as often as the
// input does; selection sort compares every pair once, and radix sort never compares. Bubble,
// cocktail and insertion sort exchange neighbours only, and each such exchange takes away exactly one
// pair that stands the wrong way round, so their writes are twice the number of those pairs.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let ids = algorithm_ids();
    if output.n != n || output.algorithms.len() != ids.len() {
        return false;
    }
    let wrong = 0;
    for i in 0..n {
        for j in (i + 1)..n {
            if a[i] > a[j] {
                wrong += 1;
            }
        }
    }
    let k = 0;
    for row in output.algorithms {
        if row.algorithm != ids[k] {
            return false;
        }
        k += 1;
        if !ascending(row.sorted) || !same_keys(a, row.sorted) {
            return false;
        }
        if row.algorithm == "selection" && row.comparisons != n * (n - 1) / 2 {
            return false;
        }
        if row.algorithm == "radix" && row.comparisons != 0 {
            return false;
        }
        if row.algorithm in ["bubble", "cocktail", "insertion"] && row.writes != 2 * wrong {
            return false;
        }
    }
    true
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
