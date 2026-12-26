//! # Selection sort
//!
//! Sort a list of integer keys by selecting, for each position from the left, the smallest key
//! of the rest and exchanging it into that position.
//!
//! The scans compare every pair once: n(n − 1)/2 comparisons on every input, sorted or not. A
//! position whose minimum is already in place costs nothing, any other one exchange of two array
//! writes, so the writes never exceed 2(n − 1) and are none on sorted input: the fewest exchanges
//! of the elementary sorts. Long exchanges make the sort unstable.
//!
//! Each row of `steps` is one pass: the position it fills, the index of the minimum it selected
//! (the leftmost one when keys tie, so a position that already holds a smallest key stays), that
//! key, the comparisons of its scan and whether it exchanged. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "selection-sort",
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
        let min = i;
        let c = 0;
        for j in (i + 1)..n {
            c += 1;
            if a[j] < a[min] {
                min = j;
            }
        }
        let key = a[min];
        let exchanged = min != i;
        if exchanged {
            let t = a[i];
            a[i] = a[min];
            a[min] = t;
            exchanges += 1;
        }
        comparisons += c;
        steps.push(#{ step: i + 1, position: i, min: min, key: key, comparisons: c, exchanged: exchanged });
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
// the scan for position i makes n − 1 − i comparisons. The rows are replayed on the input: each
// names a place of the key the result has at its position, that position itself when the key is
// already there, and exchanging the two each time gives the exchanges.
fn check(input, output) {
    let b = input.keys;
    let s = output.sorted;
    let n = b.len();
    let steps = output.steps;
    let rows = if n > 0 { n - 1 } else { 0 };
    if !ascending(s) || !same_keys(b, s) || steps.len() != rows {
        return false;
    }
    let exchanges = 0;
    for i in 0..rows {
        let r = steps[i];
        let m = r.min;
        let moves = b[i] != s[i];
        if r.step != i + 1
            || r.position != i
            || r.key != s[i]
            || r.comparisons != n - 1 - i
            || r.exchanged != moves
            || m < i
            || m >= n
            || b[m] != s[i]
            || (m != i) != moves
        {
            return false;
        }
        if moves {
            b[m] = b[i];
            b[i] = s[i];
            exchanges += 1;
        }
    }
    output.n == n
        && output.comparisons == n * (n - 1) / 2
        && output.exchanges == exchanges
        && output.writes == 2 * exchanges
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
