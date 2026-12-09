//! # Heapsort
//!
//! Sort a list of integer keys in place: build a max-heap bottom-up by sinking every parent from
//! the last one to the root, then repeatedly exchange the maximum at the root with the last key of
//! the heap, shrink the heap by one and sink the key that replaced the root.
//!
//! `heap` is the array once the construction is done: every parent at least as large as its
//! children, the largest keys towards the left. Each row of `steps` is one removal: the maximum
//! taken off, the heap size left and the comparisons and exchanges its sink took. A comparison is
//! two children against each other or a parent against its larger child; every exchange is two
//! array writes. Reversed input is already a heap, so the construction makes n − 1 comparisons and
//! no exchange; any input costs at most 2n⌊lg n⌋ comparisons, and keys all equal 3n − 6.

fn example() {
    #{ keys: [19, 7, 42, 3, 25, 11, 36, 8, 30, 14, 2, 27] }
}

fn meta() {
    #{
        entry: "heapsort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

// Sink the key at 1-based place k in a heap of the first m keys of the array it is called on
// (`a.sink(k, m)`, which changes `a` in place); returns [comparisons, exchanges].
fn sink(k, m) {
    let c = 0;
    let x = 0;
    while 2 * k <= m {
        let j = 2 * k;
        if j < m {
            c += 1;
            if this[j - 1] < this[j] {
                j += 1;
            }
        }
        c += 1;
        if !(this[k - 1] < this[j - 1]) {
            break;
        }
        let t = this[k - 1];
        this[k - 1] = this[j - 1];
        this[j - 1] = t;
        x += 1;
        k = j;
    }
    [c, x]
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let build_c = 0;
    let build_x = 0;
    let k = n / 2;
    while k >= 1 {
        let r = a.sink(k, n);
        build_c += r[0];
        build_x += r[1];
        k -= 1;
    }
    let heap = a;
    let c = build_c;
    let x = build_x;
    let steps = [];
    let m = n;
    while m > 1 {
        let top = a[0];
        a[0] = a[m - 1];
        a[m - 1] = top;
        m -= 1;
        let r = a.sink(1, m);
        c += r[0];
        x += 1 + r[1];
        steps.push(#{ removed: top, heap_size: m, comparisons: r[0], exchanges: 1 + r[1] });
    }
    #{
        n: n,
        comparisons: c,
        exchanges: x,
        writes: 2 * x,
        build_comparisons: build_c,
        build_exchanges: build_x,
        heap: heap,
        sorted: a,
        steps: steps,
    }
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

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// `heap` holds the same keys with every parent at least as large as its children; and the
// comparisons stay within 2n⌊lg n⌋.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let h = output.heap;
    let n = a.len();
    if s.len() != n || h.len() != n {
        return false;
    }
    for i in 1..n {
        if s[i - 1] > s[i] || h[(i - 1) / 2] < h[i] {
            return false;
        }
    }
    if !same_keys(a, s) || !same_keys(h, s) {
        return false;
    }
    let lg = 0;
    let p = 1;
    while p * 2 <= n {
        p *= 2;
        lg += 1;
    }
    output.comparisons <= 2 * n * lg
}
