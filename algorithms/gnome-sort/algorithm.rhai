//! # Gnome sort
//!
//! Sort a list of integer keys with a single position that steps forward while its two
//! neighbours are in order and, after exchanging a pair out of order, steps back: insertion sort by
//! adjacent exchanges, without a nested loop.
//!
//! Each exchange removes one inversion and costs two array writes, so `writes` is twice the
//! inversions; every exchange also costs a step back that the walk repays with a comparison, so
//! the comparisons lie between twice the inversions and twice the inversions plus n − 1. Only a
//! strictly larger left key moves: the sort is stable.
//!
//! Each row of `steps` is one key, from the second on, carried back: the position it started at,
//! the one it came to rest at, its exchanges and the comparisons of its walk back and forward
//! again, until the walk first passes its start. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "gnome-sort",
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
    let pos = 0;
    // the key being carried back started at `far`; its row is written when the walk passes it
    let far = 1;
    let key = if n > 1 { a[1] } else { 0 };
    let c = 0;
    let x = 0;
    while pos < n {
        if pos == 0 {
            pos += 1;
            continue;
        }
        comparisons += 1;
        c += 1;
        if a[pos - 1] <= a[pos] {
            pos += 1;
        } else {
            let t = a[pos - 1];
            a[pos - 1] = a[pos];
            a[pos] = t;
            exchanges += 1;
            x += 1;
            pos -= 1;
        }
        if pos > far {
            steps.push(#{ step: far, key: key, from: far, to: far - x, exchanges: x, comparisons: c });
            far = pos;
            c = 0;
            x = 0;
            if pos < n {
                key = a[pos];
            }
        }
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
// each key is carried back past exactly the larger keys before it, counted one by one, an exchange
// each. The walk compares once for every exchange on its way back and once for each on its way
// forward again, and once more where a key not larger stopped it, unless it reached the front.
fn check(input, output) {
    let a = input.keys;
    let n = a.len();
    let steps = output.steps;
    let rows = if n > 0 { n - 1 } else { 0 };
    if !ascending(output.sorted) || !same_keys(a, output.sorted) || steps.len() != rows {
        return false;
    }
    for i in 1..n {
        let r = steps[i - 1];
        let passed = larger(a, i, a[i]);
        let stopped = if passed < i { 1 } else { 0 };
        if r.step != i
            || r.key != a[i]
            || r.from != i
            || r.to != i - passed
            || r.exchanges != passed
            || r.comparisons != 2 * passed + stopped
        {
            return false;
        }
    }
    output.n == n
        && output.comparisons == total(steps, "comparisons")
        && output.exchanges == total(steps, "exchanges")
        && output.writes == 2 * output.exchanges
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

// How many of the first `m` keys of `a` are larger than `x`.
fn larger(a, m, x) {
    let c = 0;
    for j in 0..m {
        if a[j] > x {
            c += 1;
        }
    }
    c
}
