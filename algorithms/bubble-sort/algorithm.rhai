//! # Bubble sort
//!
//! Sort a list of integer keys by passes over the unsorted prefix, exchanging every adjacent pair
//! out of order: each pass carries the largest key of the prefix to its end, the prefix shrinks by
//! one, and the sort stops after a pass without an exchange.
//!
//! An exchange is two array writes and removes exactly one inversion, so `writes` is twice the
//! inversions whatever the order of passes. Sorted input takes one pass of n − 1 comparisons;
//! reversed input takes n(n − 1)/2. Only a strictly smaller right key moves: the sort is stable.
//!
//! Each row of `steps` is one pass: the last position its window reaches (`hi`), the comparisons
//! and exchanges it made, and the key it left at `hi`, which is that position's final key. The
//! rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "bubble-sort",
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
    let steps = [];
    let end = n - 1;
    while end > 0 {
        passes += 1;
        let swapped = false;
        let c = 0;
        let x = 0;
        for j in 0..end {
            c += 1;
            if a[j + 1] < a[j] {
                let t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
                x += 1;
                swapped = true;
            }
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: passes, hi: end, comparisons: c, exchanges: x, settled: a[end] });
        if !swapped {
            break;
        }
        end -= 1;
    }
    #{
        n: n,
        passes: passes,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the writes are twice the inversions, counted pair by pair, and the comparisons at most
// n(n − 1)/2.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.writes == 2 * inversions(a)
        && output.comparisons <= n * (n - 1) / 2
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
