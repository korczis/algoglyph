//! # Comb sort
//!
//! Sort a list of integer keys by bubble passes over keys a gap apart: the gap starts at n and
//! shrinks to ⌊10g/13⌋ (the shrink factor 1.3) before every pass, and once it is 1 the passes go on
//! until one exchanges nothing.
//!
//! `gaps` lists the gap of every pass in order. Each pass with gap g makes n − g comparisons; an
//! exchange is two array writes. The early large gaps move small keys near the end ("turtles")
//! forward quickly, which plain bubble sort does one place per pass. Long exchanges make the sort
//! unstable.
//!
//! Each row of `steps` is one pass: its gap, its comparisons, n − gap of them, and its exchanges.
//! The rows sum to the totals and the last is the first pass at gap 1 that exchanges nothing.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "comb-sort",
        params: #{
            keys: #{ max_items: 512, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let exchanges = 0;
    let gaps = [];
    let steps = [];
    let gap = n;
    let sorted = false;
    while !sorted {
        gap = gap * 10 / 13;
        if gap < 1 {
            gap = 1;
        }
        sorted = gap == 1;
        gaps.push(gap);
        let last = if n > gap { n - gap } else { 0 };
        let c = 0;
        let x = 0;
        for i in 0..last {
            c += 1;
            if a[i] > a[i + gap] {
                let t = a[i];
                a[i] = a[i + gap];
                a[i + gap] = t;
                x += 1;
                sorted = false;
            }
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: gaps.len(), gap: gap, comparisons: c, exchanges: x });
    }
    #{
        n: n,
        passes: gaps.len(),
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        gaps: gaps,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does;
// the gaps shrink as n → ⌊10g/13⌋ → … → 1 and stay there; a pass with gap g makes n − g
// comparisons, and the last pass is the first at gap 1 that exchanges nothing. How many exchanges
// a pass makes only the passes before it tell, so their sum has bounds alone: an exchange puts at
// most two keys in place and removes at least one inversion.
fn check(input, output) {
    let a = input.keys;
    let s = output.sorted;
    let n = a.len();
    let steps = output.steps;
    if !ascending(s) || !same_keys(a, s) || steps.len() == 0 || output.gaps.len() != steps.len() {
        return false;
    }
    let g = n;
    for i in 0..steps.len() {
        let r = steps[i];
        g = g * 10 / 13;
        if g < 1 {
            g = 1;
        }
        let pairs = if n > g { n - g } else { 0 };
        let quiet = g == 1 && r.exchanges == 0;
        let last = i + 1 == steps.len();
        if r.step != i + 1
            || r.gap != g
            || output.gaps[i] != g
            || r.comparisons != pairs
            || r.exchanges < 0
            || r.exchanges > pairs
            || quiet != last
        {
            return false;
        }
    }
    output.n == n
        && output.passes == steps.len()
        && output.comparisons == total(steps, "comparisons")
        && output.exchanges == total(steps, "exchanges")
        && output.writes == 2 * output.exchanges
        && output.writes >= misplaced(a, s)
        && output.exchanges <= inversions(a, s)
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
