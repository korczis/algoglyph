//! # Insertion sort
//!
//! Sort a list of integer keys by taking each key in turn and sliding it left into the sorted
//! prefix: larger keys move one place right to make room, and the key drops into the gap.
//!
//! Each row of `steps` is one insertion: the key, the comparisons it took, the keys it shifted and
//! the slot it landed in. A shift is one array write and so is the drop of a key that moved, so
//! `writes` is the inversions plus the keys that move, and the comparisons lie between the
//! inversions and the inversions plus n − 1. Already sorted input takes n − 1 comparisons and no
//! write; reversed input takes n(n − 1)/2 comparisons. Equal keys never pass each other: the sort
//! is stable.

fn example() {
    #{ keys: [5, 2, 9, 1, 5, 6, 3, 8, 7, 4] }
}

fn meta() {
    #{
        entry: "insertion-sort",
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
    let moved = 0;
    let steps = [];
    for i in 1..n {
        let key = a[i];
        let j = i - 1;
        let c = 0;
        let s = 0;
        while j >= 0 {
            c += 1;
            if a[j] <= key {
                break;
            }
            a[j + 1] = a[j];
            s += 1;
            j -= 1;
        }
        if s > 0 {
            a[j + 1] = key;
            moved += 1;
        }
        comparisons += c;
        shifts += s;
        steps.push(#{ step: i, key: key, comparisons: c, shifts: s, slot: j + 1 });
    }
    #{
        n: n,
        comparisons: comparisons,
        shifts: shifts,
        writes: shifts + moved,
        sorted: a,
        steps: steps,
    }
}

// True when the ascending list `s` holds every key of `a` exactly as often: each key of `a` is
// found by binary search at the start of its run in `s` and tallied there, and every run's tally
// must equal its length.
fn same_keys(a, s) {
    let n = s.len();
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
// each key shifts exactly the larger keys before it, counted one by one, a comparison each, and one
// more where a key not larger stopped it, unless it reached the front. A key that moves is one
// write more than its shifts.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let steps = output.steps;
    let n = a.len();
    let rows = if n > 0 { n - 1 } else { 0 };
    if s.len() != n || steps.len() != rows {
        return false;
    }
    for i in 1..n {
        if s[i - 1] > s[i] {
            return false;
        }
    }
    if !same_keys(a, s) {
        return false;
    }
    let comparisons = 0;
    let shifts = 0;
    let moving = 0;
    for i in 1..n {
        let r = steps[i - 1];
        let passed = larger(a, i, a[i]);
        let stopped = if passed < i { 1 } else { 0 };
        if r.step != i
            || r.key != a[i]
            || r.shifts != passed
            || r.slot != i - passed
            || r.comparisons != passed + stopped
        {
            return false;
        }
        comparisons += passed + stopped;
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
