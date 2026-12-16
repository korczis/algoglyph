//! # Library sort
//!
//! Sort a list of integer keys by insertion into a shelf with gaps, like books on a library shelf
//! that leaves space: a binary search over the occupied cells finds each key's place after the
//! equal keys, and an insertion only shifts keys up to the nearest gap. After 1, 2, 4, … keys the
//! shelf is rebalanced, the keys spread out with a gap after each.
//!
//! The shelf has 2n + 2 cells. Keys are inserted in input order (the published algorithm inserts
//! in random order for its high-probability bound; this one is deterministic). A comparison is one
//! probe of the search; the shelf's cells are auxiliary writes, counted as the cells whose key
//! changes from one insertion to the next; the copy back is n array writes, and there are
//! ⌊lg(n − 1)⌋ + 1 rebalances.
//!
//! Each row of `steps` is one insertion: the key, the cell it landed in, the probes of its search,
//! the keys it shifted towards the nearest gap and whether the shelf was rebalanced just before it.
//! The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "library-sort",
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
    let rebalances = 0;
    let steps = [];
    if n >= 2 {
        let cap = 2 * n + 2;
        // the shelf: the key of each cell, and the input position it came from (-1 for a gap)
        let key = [];
        key.pad(cap, 0);
        let from = [];
        from.pad(cap, -1);
        // the cells as last shown, to count the ones an insertion changed
        let shown = [];
        let end = 0;
        let count = 0;
        let next = 1;
        for i in 0..n {
            let spread = count == next;
            if spread {
                let ks = [];
                let fs = [];
                for c in 0..cap {
                    if from[c] >= 0 {
                        ks.push(key[c]);
                        fs.push(from[c]);
                        from[c] = -1;
                    }
                }
                for j in 0..ks.len() {
                    key[2 * j + 1] = ks[j];
                    from[2 * j + 1] = fs[j];
                }
                end = 2 * count;
                next *= 2;
                rebalances += 1;
                for c in 0..end {
                    if from[c] >= 0 && (c >= shown.len() || shown[c] != from[c]) {
                        aux_writes += 1;
                    }
                }
                shown = from.extract(0, end);
            }
            let x = a[i];
            let probes = 0;
            let moved = 0;
            let cell = 0;
            let lo = 0;
            let hi = end;
            while lo < hi {
                let mid = lo + (hi - lo) / 2;
                let p = mid;
                while p < hi && from[p] < 0 {
                    p += 1;
                }
                if p == hi {
                    hi = mid;
                    continue;
                }
                probes += 1;
                if x < key[p] {
                    hi = mid;
                } else {
                    lo = p + 1;
                }
            }
            let pos = lo;
            if pos < cap && from[pos] < 0 {
                key[pos] = x;
                from[pos] = i;
                cell = pos;
                if pos + 1 > end {
                    end = pos + 1;
                }
            } else {
                let r = pos;
                while r < cap && from[r] >= 0 {
                    r += 1;
                }
                if r < cap {
                    let k = r;
                    while k > pos {
                        key[k] = key[k - 1];
                        from[k] = from[k - 1];
                        k -= 1;
                    }
                    key[pos] = x;
                    from[pos] = i;
                    cell = pos;
                    moved = r - pos;
                    if r + 1 > end {
                        end = r + 1;
                    }
                } else {
                    let l = pos - 1;
                    while from[l] >= 0 {
                        l -= 1;
                    }
                    for k in (l + 1)..pos {
                        key[k - 1] = key[k];
                        from[k - 1] = from[k];
                    }
                    key[pos - 1] = x;
                    from[pos - 1] = i;
                    cell = pos - 1;
                    moved = pos - 1 - l;
                }
            }
            count += 1;
            comparisons += probes;
            steps.push(#{ step: i + 1, key: x, cell: cell, comparisons: probes, moved: moved, rebalanced: spread });
            for c in 0..end {
                if from[c] >= 0 && (c >= shown.len() || shown[c] != from[c]) {
                    aux_writes += 1;
                }
            }
            shown = from.extract(0, end);
        }
        let k = 0;
        for c in 0..end {
            if from[c] >= 0 {
                a[k] = key[c];
                writes += 1;
                k += 1;
            }
        }
    }
    #{
        n: n,
        rebalances: rebalances,
        comparisons: comparisons,
        writes: writes,
        aux_writes: aux_writes,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the copy back is n writes and there are ⌊lg(n − 1)⌋ + 1 rebalances (none below two keys).
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let lg = 0;
    if n >= 2 {
        let p = 1;
        while p * 2 <= n - 1 {
            p *= 2;
            lg += 1;
        }
    }
    let rebalances = if n >= 2 { lg + 1 } else { 0 };
    let writes = if n >= 2 { n } else { 0 };
    ascending(output.sorted)
        && same_keys(a, output.sorted)
        && output.writes == writes
        && output.rebalances == rebalances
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
