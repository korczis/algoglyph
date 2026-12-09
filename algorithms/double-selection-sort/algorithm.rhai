//! # Double selection sort
//!
//! Sort a list of integer keys by passes over the unsorted middle that find its minimum and its
//! maximum together and exchange them to the two ends, so the middle shrinks by two keys a pass
//! and there are ⌊n/2⌋ passes.
//!
//! Each key of a pass is compared with the minimum so far and, when it is not smaller, with the
//! maximum so far: between ⌊n²/4⌋ comparisons (reversed input) and 2⌊n²/4⌋ (sorted). A pass makes
//! at most two exchanges, two array writes each. Long exchanges make the sort unstable.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "double-selection-sort",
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
    let passes = 0;
    let lo = 0;
    let hi = n - 1;
    while lo < hi {
        passes += 1;
        let mn = lo;
        let mx = lo;
        for j in (lo + 1)..(hi + 1) {
            comparisons += 1;
            if a[j] < a[mn] {
                mn = j;
            } else {
                comparisons += 1;
                if !(a[j] < a[mx]) {
                    mx = j;
                }
            }
        }
        if mn != lo {
            let t = a[lo];
            a[lo] = a[mn];
            a[mn] = t;
            exchanges += 1;
        }
        if mx == lo {
            mx = mn;
        }
        if mx != hi {
            let t = a[hi];
            a[hi] = a[mx];
            a[mx] = t;
            exchanges += 1;
        }
        lo += 1;
        hi -= 1;
    }
    #{
        n: n,
        passes: passes,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// ⌊n²/4⌋ ≤ comparisons ≤ 2⌊n²/4⌋ and the writes are at most 4⌊n/2⌋.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let q = n * n / 4;
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.comparisons >= q
        && output.comparisons <= 2 * q
        && output.writes <= 4 * (n / 2)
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
