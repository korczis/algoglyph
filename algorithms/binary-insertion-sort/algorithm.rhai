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
    for i in 1..n {
        let v = a[i];
        let lo = 0;
        let hi = i;
        while lo < hi {
            let mid = (lo + hi) / 2;
            comparisons += 1;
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
    }
    #{ n: n, comparisons: comparisons, shifts: shifts, writes: shifts + drops, sorted: a }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the writes are the inversions, counted pair by pair, plus the keys with a larger key before
// them; the comparisons lie between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1).
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    if !ascending(output.sorted) || !same_keys(a, output.sorted) {
        return false;
    }
    let moving = 0;
    for i in 1..n {
        let larger = false;
        for j in 0..i {
            if a[j] > a[i] {
                larger = true;
            }
        }
        if larger {
            moving += 1;
        }
    }
    output.writes == inversions(a) + moving
        && output.comparisons >= lg_sum(n, 0)
        && output.comparisons <= lg_sum(n, 1)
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

// Σ over i = 1 … n − 1 of (⌊lg i⌋ + plus): the comparisons of binary searches over 1, 2, …,
// n − 1 keys, at least (plus 0) and at most (plus 1).
fn lg_sum(n, plus) {
    let s = 0;
    for i in 1..n {
        let lg = 0;
        let p = 1;
        while p * 2 <= i {
            p *= 2;
            lg += 1;
        }
        s += lg + plus;
    }
    s
}
