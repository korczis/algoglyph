//! # Shellsort, Sedgewick increments
//!
//! Sort a list of integer keys by insertion sorts over keys h apart, for Sedgewick's 1986
//! increments 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) below n, largest first; the last pass,
//! with h = 1, is a straight insertion sort over keys already nearly in place.
//!
//! `gaps` lists the increments in the order they are used. A comparison is one key against the
//! one h before it; a shift and a drop are one array write each. Sorted input makes no write and
//! n − h comparisons per increment h. The sequence gives O(n^(4/3)) comparisons in the worst case.
//! Long moves make the sort unstable.
//!
//! Each row of `steps` is one pass, for one increment h below n: the increment, the comparisons
//! of its h-sort, the keys it shifted h places and its array writes (the shifts and the drops).
//! The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "shellsort-sedgewick",
        params: #{
            keys: #{ max_items: 1024, help: "the integer keys to sort, in their input order" },
        },
    }
}

// The increments 4^k + 3·2^(k − 1) + 1 below n, largest first, then 1.
fn increments(n) {
    let hs = [1];
    let four = 4;
    let two = 1;
    loop {
        let h = four + 3 * two + 1;
        if h >= n {
            break;
        }
        hs.insert(0, h);
        four *= 4;
        two *= 2;
    }
    hs
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let gaps = increments(n);
    let comparisons = 0;
    let shifts = 0;
    let drops = 0;
    let steps = [];
    for h in gaps {
        if h >= n {
            continue;
        }
        let c = 0;
        let s = 0;
        let d = 0;
        for i in h..n {
            let v = a[i];
            let j = i;
            while j >= h {
                let u = a[j - h];
                c += 1;
                if !(v < u) {
                    break;
                }
                a[j] = u;
                s += 1;
                j -= h;
            }
            if j != i {
                a[j] = v;
                d += 1;
            }
        }
        comparisons += c;
        shifts += s;
        drops += d;
        steps.push(#{ step: steps.len() + 1, gap: h, comparisons: c, shifts: s, writes: s + d });
    }
    #{
        n: n,
        gaps: gaps,
        comparisons: comparisons,
        shifts: shifts,
        writes: shifts + drops,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the increments end in 1 and the k-th before it is 4^k + 3·2^(k − 1) + 1, up to the largest below n.
// An h-sort inserts n − h keys: one that stays costs one comparison, one that moves a comparison
// per shift and, unless it reached the front, the one that stopped it, which bounds its
// comparisons by its shifts and drops. The first pass shifts exactly the pairs out of order h, 2h,
// … apart in the input. What a later pass finds only the passes before it tell, so its shifts have
// a bound alone: every shift removes an inversion, and every key out of place is written.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let gaps = output.gaps;
    let steps = output.steps;
    let n = a.len();
    if !ascending(s) || !same_keys(a, s) || gaps.len() == 0 || gaps[gaps.len() - 1] != 1 {
        return false;
    }
    let p = gaps.len() - 1;
    let two = 1;
    let h = 8;
    while p > 0 {
        p -= 1;
        if gaps[p] != h || h >= n {
            return false;
        }
        two *= 2;
        h = 4 * two * two + 3 * two + 1;
    }
    if h < n {
        return false;
    }
    let passes = if n >= 2 { gaps.len() } else { 0 };
    if steps.len() != passes {
        return false;
    }
    for p in 0..passes {
        let r = steps[p];
        let keys = n - gaps[p];
        let drops = r.writes - r.shifts;
        if r.step != p + 1
            || r.gap != gaps[p]
            || drops < 0
            || drops > keys
            || drops > r.shifts
            || (drops == 0 && r.shifts > 0)
            || r.comparisons < r.shifts + keys - drops
            || r.comparisons > r.shifts + keys
            || (p == 0 && r.shifts != chain_inversions(a, r.gap))
        {
            return false;
        }
    }
    output.n == n
        && output.comparisons == total(steps, "comparisons")
        && output.shifts == total(steps, "shifts")
        && output.writes == total(steps, "writes")
        && output.shifts <= inversions(a, s)
        && output.writes >= misplaced(a, s)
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

// The positions whose key is not the one the ordered list `s` has there.
fn misplaced(a, s) {
    let c = 0;
    for i in 0..a.len() {
        if a[i] != s[i] {
            c += 1;
        }
    }
    c
}

// The pairs i < j with a[i] > a[j], in O(n log n): from the right, each key asks a Fenwick tree
// over the places of the ordered list `s` how many smaller keys came after it.
fn inversions(a, s) {
    let n = a.len();
    let seen = [];
    seen.pad(n + 1, 0);
    let c = 0;
    let i = n - 1;
    while i >= 0 {
        let lo = 0;
        let hi = n;
        while lo < hi {
            let mid = (lo + hi) / 2;
            if s[mid] < a[i] {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        let k = lo;
        while k > 0 {
            c += seen[k];
            k -= k & -k;
        }
        k = lo + 1;
        while k <= n {
            seen[k] += 1;
            k += k & -k;
        }
        i -= 1;
    }
    c
}

// The pairs of keys a multiple of h apart that are out of order.
fn chain_inversions(a, h) {
    let c = 0;
    for i in h..a.len() {
        let j = i - h;
        while j >= 0 {
            if a[j] > a[i] {
                c += 1;
            }
            j -= h;
        }
    }
    c
}
