//! # Exchange sort
//!
//! Sort a list of integer keys by comparing each position with every later one and exchanging
//! the two whenever the later key is smaller, so that after its inner loop each position holds the
//! minimum of the keys from it onwards.
//!
//! Every pair of positions is compared once: n(n − 1)/2 comparisons on every input. An exchange
//! is two array writes and the writes never exceed twice the inversions: none on sorted input,
//! n(n − 1) on reversed. Long exchanges make the sort unstable.
//!
//! Each row of `steps` is one position from the left (the last needs no scan): its comparisons, the
//! exchanges its scan made (one per new smallest key met after it) and the key it ends with, the
//! smallest of the keys from it onwards. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "exchange-sort",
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
    let last = if n > 0 { n - 1 } else { 0 };
    for i in 0..last {
        let c = 0;
        let x = 0;
        for j in (i + 1)..n {
            c += 1;
            if a[j] < a[i] {
                let t = a[i];
                a[i] = a[j];
                a[j] = t;
                x += 1;
            }
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: i + 1, position: i, comparisons: c, exchanges: x, key: a[i] });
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
// the comparisons are n(n − 1)/2 and the writes at most twice the inversions, counted pair by
// pair.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.comparisons == n * (n - 1) / 2
        && output.writes <= 2 * inversions(a)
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
