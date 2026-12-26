//! # Circle sort
//!
//! Sort a list of integer keys by sweeps: compare-exchange the first key with the last, the second
//! with the second last and so on round the circle (an odd middle key against its right
//! neighbour), then sweep both halves the same way, recursively; repeat whole sweeps until one
//! exchanges nothing.
//!
//! The comparisons of one sweep depend on n alone, so `comparisons` is `sweeps` times that number.
//! Each exchange is two array writes. Sorted input takes one sweep; the long exchanges make the
//! sort unstable.
//!
//! Each row of `steps` is one whole sweep: its comparisons and its exchanges. The rows sum to the
//! totals and only the last exchanges nothing.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "circle-sort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

// One circle over [lo, hi] of the array it is called on (`a.circle(lo, hi)`, which changes `a` in
// place), then both halves; returns [comparisons, exchanges].
fn circle(lo, hi) {
    if lo >= hi {
        return [0, 0];
    }
    let c = 0;
    let x = 0;
    let l = lo;
    let h = hi;
    while l < h {
        c += 1;
        if this[l] > this[h] {
            let t = this[l];
            this[l] = this[h];
            this[h] = t;
            x += 1;
        }
        l += 1;
        h -= 1;
    }
    if l == h && h + 1 <= hi {
        c += 1;
        if this[l] > this[h + 1] {
            let t = this[l];
            this[l] = this[h + 1];
            this[h + 1] = t;
            x += 1;
        }
    }
    let mid = lo + (hi - lo) / 2;
    let left = this.circle(lo, mid);
    let right = this.circle(mid + 1, hi);
    [c + left[0] + right[0], x + left[1] + right[1]]
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let exchanges = 0;
    let sweeps = 0;
    let steps = [];
    if n >= 2 {
        loop {
            sweeps += 1;
            let r = a.circle(0, n - 1);
            comparisons += r[0];
            exchanges += r[1];
            steps.push(#{ step: sweeps, comparisons: r[0], exchanges: r[1] });
            if r[1] == 0 {
                break;
            }
        }
    }
    #{
        n: n,
        sweeps: sweeps,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// The comparisons one sweep over [lo, hi] makes, from the lengths alone: ⌈len / 2⌉ for the circle,
// then both halves.
fn sweep_comparisons(lo, hi) {
    if lo >= hi {
        return 0;
    }
    let len = hi - lo + 1;
    let mid = lo + (hi - lo) / 2;
    (len + 1) / 2 + sweep_comparisons(lo, mid) + sweep_comparisons(mid + 1, hi)
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// every sweep makes the comparisons one sweep over n keys makes, and exchanges something unless it
// is the last. How many exchanges a sweep makes only the sweeps before it tell, so their sum has
// bounds alone: an exchange puts at most two keys in place and removes at least one inversion.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    if !ascending(s) || !same_keys(a, s) || (steps.len() == 0) != (n < 2) {
        return false;
    }
    let one = if n >= 2 { sweep_comparisons(0, n - 1) } else { 0 };
    for i in 0..steps.len() {
        let r = steps[i];
        let quiet = i + 1 == steps.len();
        if r.step != i + 1
            || r.comparisons != one
            || r.exchanges < 0
            || r.exchanges > one
            || (r.exchanges == 0) != quiet
        {
            return false;
        }
    }
    output.n == n
        && output.sweeps == steps.len()
        && output.comparisons == output.sweeps * one
        && output.exchanges == total(steps, "exchanges")
        && output.writes == 2 * output.exchanges
        && output.writes >= misplaced(a, s)
        && output.exchanges <= inversions(a, s)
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

// The positions whose key is not the one the ordered list `s` has there.
fn misplaced(a, s) {
    let c = 0;
    for i in 0..a.len() {
        if a[i] != s[i] {
            c += 1;
        }
    }
    c
}

// The pairs i < j with a[i] > a[j], in O(n log n): from the right, each key asks a Fenwick tree
// over the places of the ordered list `s` how many smaller keys came after it.
fn inversions(a, s) {
    let n = a.len();
    let seen = [];
    seen.pad(n + 1, 0);
    let c = 0;
    let i = n - 1;
    while i >= 0 {
        let lo = 0;
        let hi = n;
        while lo < hi {
            let mid = (lo + hi) / 2;
            if s[mid] < a[i] {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        let k = lo;
        while k > 0 {
            c += seen[k];
            k -= k & -k;
        }
        k = lo + 1;
        while k <= n {
            seen[k] += 1;
            k += k & -k;
        }
        i -= 1;
    }
    c
}
