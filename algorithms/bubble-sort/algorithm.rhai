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

// Independent of `run`: the result is ascending and holds every key as often as the input does.
// Every pass carries one larger key past each key that still has one before it, so pass p makes an
// exchange for every key that began with at least p larger keys before it, counted here in the
// input; the first pass without one is the last, unless the window is used up before. Each pass
// compares its whole window and leaves the final key at its end.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    if !ascending(s) || !same_keys(a, s) {
        return false;
    }
    // at p: the keys with exactly p larger keys before them
    let waiting = [];
    waiting.pad(n + 1, 0);
    let most = 0;
    for i in 0..n {
        let before = larger(a, i, a[i]);
        waiting[before] += 1;
        if before > most {
            most = before;
        }
    }
    let passes = if most + 1 < n { most + 1 } else { most };
    if steps.len() != passes {
        return false;
    }
    let left = n - waiting[0];
    for p in 1..(passes + 1) {
        let r = steps[p - 1];
        let hi = n - p;
        if r.step != p
            || r.hi != hi
            || r.comparisons != hi
            || r.exchanges != left
            || r.settled != s[hi]
        {
            return false;
        }
        left -= waiting[p];
    }
    output.n == n
        && output.passes == passes
        && output.comparisons == total(steps, "comparisons")
        && output.exchanges == total(steps, "exchanges")
        && output.writes == 2 * output.exchanges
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
