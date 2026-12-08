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

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the shifts equal the inversions counted pair by pair, and the comparisons lie between the
// inversions and the inversions plus n − 1.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    if s.len() != n {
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
    let inversions = 0;
    for i in 0..n {
        for j in (i + 1)..n {
            if a[i] > a[j] {
                inversions += 1;
            }
        }
    }
    let slack = if n > 0 { n - 1 } else { 0 };
    output.shifts == inversions
        && output.comparisons >= inversions
        && output.comparisons <= inversions + slack
}
