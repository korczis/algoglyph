//! # Binary insertion sort
//!
//! Sort a list of integer keys by insertion, finding each key's place in the sorted prefix by
//! binary search: the search stops after the last key not greater than it, the larger keys move one
//! place right, and the key drops into the gap.
//!
//! A comparison is one probe of the search, so the i-th insertion takes ⌊lg i⌋ or ⌊lg i⌋ + 1
//! comparisons whatever the order of the keys. The moves are those of straight insertion: a shift
//! is one array write and so is the drop of a key that moved, so `writes` is the inversions plus
//! the keys that move. Equal keys never pass each other: the sort is stable.
//!
//! Each row of `steps` is one insertion: the key, the slot its search found (after the last key
//! not greater than it), the probes of that search and the keys it shifted. The rows sum to the
//! totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "binary-insertion-sort",
        params: #{
            keys: #{ max_items: 256, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let shifts = 0;
    let drops = 0;
    let steps = [];
    for i in 1..n {
        let v = a[i];
        let lo = 0;
        let hi = i;
        let c = 0;
        while lo < hi {
            let mid = (lo + hi) / 2;
            c += 1;
            if v < a[mid] {
                hi = mid;
            } else {
                lo = mid + 1;
            }
        }
        let j = i;
        while j > lo {
            a[j] = a[j - 1];
            shifts += 1;
            j -= 1;
        }
        if lo != i {
            a[lo] = v;
            drops += 1;
        }
        comparisons += c;
        steps.push(#{ step: i, key: v, slot: lo, comparisons: c, shifts: i - lo });
    }
    #{
        n: n,
        comparisons: comparisons,
        shifts: shifts,
        writes: shifts + drops,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// each key's slot leaves out exactly the larger keys before it, counted one by one, which are the
// keys it shifts; a key that moves is one write more. The probes of a search among i keys have a
// bound alone, ⌊lg(i + 1)⌋ to ⌊lg i⌋ + 1, the depths of the tree of its i + 1 outcomes, since
// which of the two it is only the search tells. The totals are the sums of the rows.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let steps = output.steps;
    let rows = if n > 0 { n - 1 } else { 0 };
    if !ascending(output.sorted) || !same_keys(a, output.sorted) || steps.len() != rows {
        return false;
    }
    let comparisons = 0;
    let shifts = 0;
    let moving = 0;
    for i in 1..n {
        let r = steps[i - 1];
        let passed = larger(a, i, a[i]);
        if r.step != i
            || r.key != a[i]
            || r.slot != i - passed
            || r.shifts != passed
            || r.comparisons < lg(i + 1)
            || r.comparisons > lg(i) + 1
        {
            return false;
        }
        comparisons += r.comparisons;
        shifts += passed;
        if passed > 0 {
            moving += 1;
        }
    }
    output.n == n
        && output.comparisons == comparisons
        && output.shifts == shifts
        && output.writes == shifts + moving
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

// How many of the first `m` keys of `a` are larger than `x`.
fn larger(a, m, x) {
    let c = 0;
    for j in 0..m {
        if a[j] > x {
            c += 1;
        }
    }
    c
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
