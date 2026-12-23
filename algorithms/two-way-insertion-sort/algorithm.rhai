//! # Two-way insertion sort
//!
//! Sort a list of integer keys into an output area of 2n + 1 cells that starts with the first key
//! in its middle: a binary search after the equal keys finds each new key's place in the sorted
//! block, and the block opens there by shifting whichever side of the place is shorter, so it grows
//! in both directions. The block is copied back at the end.
//!
//! A comparison is one probe of the search: between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1), whatever the order.
//! The output area is auxiliary: its writes are counted as the cells whose key changes from one
//! insertion to the next, about half the moves of straight insertion; the copy back is n array
//! writes. Equal keys keep their order: the sort is stable.
//!
//! Each row of `steps` is one insertion: the key, its slot in the block before it went in (the
//! keys of the block not greater than it), the probes of the search, the side that opened and the
//! keys that side shifted. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "two-way-insertion-sort",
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
    let aux_writes = 0;
    let left_shifts = 0;
    let right_shifts = 0;
    let steps = [];
    if n >= 2 {
        let width = 2 * n + 1;
        // the output area: the key of each cell and the input position it came from
        let key = [];
        key.pad(width, 0);
        let from = [];
        from.pad(width, -1);
        // the occupied cells as last shown (-1 outside the block), to count the changed ones
        let shown = [];
        shown.pad(width, -1);
        let lo = n;
        let hi = n + 1;
        key[n] = a[0];
        from[n] = 0;
        shown[n] = 0;
        aux_writes += 1;
        for i in 1..n {
            let x = a[i];
            let l = lo;
            let r = hi;
            let c = 0;
            while l < r {
                let m = l + (r - l) / 2;
                c += 1;
                if x < key[m] {
                    r = m;
                } else {
                    l = m + 1;
                }
            }
            let pos = l;
            comparisons += c;
            let slot = pos - lo;
            if pos - lo < hi - pos {
                for k in lo..pos {
                    key[k - 1] = key[k];
                    from[k - 1] = from[k];
                }
                steps.push(#{ step: i, key: x, slot: slot, comparisons: c, side: "left", shifted: pos - lo });
                left_shifts += pos - lo;
                lo -= 1;
                key[pos - 1] = x;
                from[pos - 1] = i;
            } else {
                let k = hi;
                while k > pos {
                    key[k] = key[k - 1];
                    from[k] = from[k - 1];
                    k -= 1;
                }
                steps.push(#{ step: i, key: x, slot: slot, comparisons: c, side: "right", shifted: hi - pos });
                right_shifts += hi - pos;
                hi += 1;
                key[pos] = x;
                from[pos] = i;
            }
            for c in 0..width {
                let cell = if c >= lo && c < hi { from[c] } else { -1 };
                if cell >= 0 && shown[c] != cell {
                    aux_writes += 1;
                }
                shown[c] = cell;
            }
        }
        for k in 0..n {
            a[k] = key[lo + k];
            writes += 1;
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        left_shifts: left_shifts,
        right_shifts: right_shifts,
        writes: writes,
        aux_writes: aux_writes,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the copy back is n writes, and the comparisons lie between Σ⌊lg i⌋ and Σ(⌊lg i⌋ + 1).
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let writes = if n >= 2 { n } else { 0 };
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.writes == writes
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
