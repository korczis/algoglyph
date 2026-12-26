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
                // from `end` on every cell is a gap, and `end` stays below 2n: one lies to the right
                let r = pos;
                while r < cap && from[r] >= 0 {
                    r += 1;
                }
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

// Independent of `run`: the result is ascending and holds every key as often as the input does,
// and the copy back is n writes. The rows are replayed on a shelf of input positions: before the
// 2nd, 3rd, 5th, 9th, … key it is spread out with a gap after each; a key goes into its row's cell,
// past as many keys as the row says, up to the nearest gap. The shelf must end in the order of the
// result, equal keys in input order, and the cells that change on the way are the auxiliary writes.
// The probes of a search have a bound alone, since a row does not say where it looked: each leaves
// less than half the cells in use, so ⌊lg cells⌋ + 1 at most, and one at least.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    let rows = if n >= 2 { n } else { 0 };
    if !ascending(s) || !same_keys(a, s) || steps.len() != rows {
        return false;
    }
    let shelf = [];
    shelf.pad(2 * n + 2, -1);
    let end = 0;
    let next = 1;
    let rebalances = 0;
    let comparisons = 0;
    let changed = 0;
    for i in 0..rows {
        let r = steps[i];
        let due = i == next;
        if due {
            let keys = shelf.filter(|p| p >= 0);
            for j in 0..i {
                if shelf[2 * j + 1] != keys[j] {
                    changed += 1;
                }
                shelf[2 * j] = -1;
                shelf[2 * j + 1] = keys[j];
            }
            // the keys since the last spread reached at most cell 3i / 2, so nothing is left beyond
            end = 2 * i;
            next *= 2;
            rebalances += 1;
        }
        let least = if i > 0 { 1 } else { 0 };
        let most = if i > 0 { lg(end) + 1 } else { 0 };
        let gap = r.cell + r.moved;
        if r.step != i + 1
            || r.key != a[i]
            || r.rebalanced != due
            || r.comparisons < least
            || r.comparisons > most
            || r.cell < 0
            || r.moved < 0
            || gap > 2 * n + 1
            || shelf.index_of(-1, r.cell) != gap
        {
            return false;
        }
        // the gap closes and the key's cell opens: every cell from one to the other changes
        shelf.remove(gap);
        shelf.insert(r.cell, i);
        changed += r.moved + 1;
        comparisons += r.comparisons;
        if gap + 1 > end {
            end = gap + 1;
        }
    }
    let k = 0;
    let before = -1;
    for p in shelf {
        if p >= 0 {
            if a[p] != s[k] || (k > 0 && s[k - 1] == s[k] && p < before) {
                return false;
            }
            before = p;
            k += 1;
        }
    }
    output.n == n
        && output.rebalances == rebalances
        && output.comparisons == comparisons
        && output.writes == rows
        && output.aux_writes == changed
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

// ⌊lg m⌋, and 0 below 2.
fn lg(m) {
    let e = 0;
    let p = 2;
    while p <= m {
        p *= 2;
        e += 1;
    }
    e
}
