//! # Pair insertion sort
//!
//! Sort a list of integer keys by inserting them two at a time, as Java's dual-pivot quicksort
//! does on small ranges: order the pair, move the larger key into place shifting the sorted keys
//! two positions right, then continue from there with the smaller key shifting by one, so the
//! keys both pass move once. An odd last key is inserted alone.
//!
//! A comparison is the pair against itself or a key against a sorted one; a shift and a drop are
//! one array write each. On sorted input every pair costs three comparisons and two writes. An
//! equal pair is inserted in reversed order: the sort is unstable.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "pair-insertion-sort",
        params: #{
            keys: #{ max_items: 256, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let writes = 0;
    let pairs = 0;
    if n >= 2 {
        let i = 1;
        while i + 1 < n {
            let big = a[i];
            let small = a[i + 1];
            comparisons += 1;
            if big < small {
                let t = big;
                big = small;
                small = t;
            }
            let k = i - 1;
            while k >= 0 {
                comparisons += 1;
                if !(big < a[k]) {
                    break;
                }
                a[k + 2] = a[k];
                writes += 1;
                k -= 1;
            }
            a[k + 2] = big;
            writes += 1;
            while k >= 0 {
                comparisons += 1;
                if !(small < a[k]) {
                    break;
                }
                a[k + 1] = a[k];
                writes += 1;
                k -= 1;
            }
            a[k + 1] = small;
            writes += 1;
            pairs += 1;
            i += 2;
        }
        if i < n {
            let last = a[i];
            let k = i;
            while k > 0 {
                comparisons += 1;
                if !(last < a[k - 1]) {
                    break;
                }
                a[k] = a[k - 1];
                writes += 1;
                k -= 1;
            }
            if k != i {
                a[k] = last;
                writes += 1;
            }
        }
    }
    #{ n: n, pairs: pairs, comparisons: comparisons, writes: writes, sorted: a }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// there are ⌊(n − 1)/2⌋ pairs, each dropped with two writes, and every shift moves a key past a
// smaller key that came after it in the input, one inversion each: the writes lie between
// 2⌊(n − 1)/2⌋ and that plus the inversions, counted pair by pair, plus the odd last key's drop.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let pairs = if n >= 2 { (n - 1) / 2 } else { 0 };
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.pairs == pairs
        && output.writes >= 2 * pairs
        && output.writes <= 2 * pairs + inversions(a) + 1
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
