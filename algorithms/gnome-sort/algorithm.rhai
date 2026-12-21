//! # Gnome sort
//!
//! Sort a list of integer keys with a single position that steps forward while its two
//! neighbours are in order and, after exchanging a pair out of order, steps back: insertion sort by
//! adjacent exchanges, without a nested loop.
//!
//! Each exchange removes one inversion and costs two array writes, so `writes` is twice the
//! inversions; every exchange also costs a step back that the walk repays with a comparison, so
//! the comparisons lie between twice the inversions and twice the inversions plus n − 1. Only a
//! strictly larger left key moves: the sort is stable.
//!
//! Each row of `steps` is one key, from the second on, carried back: the position it started at,
//! the one it came to rest at, its exchanges and the comparisons of its walk back and forward
//! again, until the walk first passes its start. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "gnome-sort",
        params: #{
            keys: #{ max_items: 256, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let exchanges = 0;
    let steps = [];
    let pos = 0;
    // the key being carried back started at `far`; its row is written when the walk passes it
    let far = 1;
    let key = if n > 1 { a[1] } else { 0 };
    let c = 0;
    let x = 0;
    while pos < n {
        if pos == 0 {
            pos += 1;
            continue;
        }
        comparisons += 1;
        c += 1;
        if a[pos - 1] <= a[pos] {
            pos += 1;
        } else {
            let t = a[pos - 1];
            a[pos - 1] = a[pos];
            a[pos] = t;
            exchanges += 1;
            x += 1;
            pos -= 1;
        }
        if pos > far {
            steps.push(#{ step: far, key: key, from: far, to: far - x, exchanges: x, comparisons: c });
            far = pos;
            c = 0;
            x = 0;
            if pos < n {
                key = a[pos];
            }
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the writes are twice the inversions, counted pair by pair, and the comparisons lie between
// twice the inversions and twice the inversions plus n − 1.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let inv = inversions(a);
    let slack = if n > 0 { n - 1 } else { 0 };
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.writes == 2 * inv
        && output.comparisons >= 2 * inv
        && output.comparisons <= 2 * inv + slack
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

// The pairs i < j with a[i] > a[j], counted pair by pair.
fn inversions(a) {
    let c = 0;
    let n = a.len();
    for i in 0..n {
        for j in (i + 1)..n {
            if a[i] > a[j] {
                c += 1;
            }
        }
    }
    c
}
