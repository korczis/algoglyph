//! # Double selection sort
//!
//! Sort a list of integer keys by passes over the unsorted middle that find its minimum and its
//! maximum together and exchange them to the two ends, so the middle shrinks by two keys a pass
//! and there are ⌊n/2⌋ passes.
//!
//! Each key of a pass is compared with the minimum so far and, when it is not smaller, with the
//! maximum so far: between ⌊n²/4⌋ comparisons (reversed input) and 2⌊n²/4⌋ (sorted). A pass makes
//! at most two exchanges, two array writes each. Long exchanges make the sort unstable.
//!
//! Each row of `steps` is one pass over the middle `lo` to `hi`: the index of the minimum it found
//! (the leftmost of tied ones) and of the maximum (the rightmost), its comparisons and its
//! exchanges. The rows sum to the totals.

fn example() {
    #{ keys: [29, 10, 14, 37, 13, 5, 41, 22, 10, 33, 18, 7] }
}

fn meta() {
    #{
        entry: "double-selection-sort",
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
    let passes = 0;
    let steps = [];
    let lo = 0;
    let hi = n - 1;
    while lo < hi {
        passes += 1;
        let mn = lo;
        let mx = lo;
        let c = 0;
        let x = 0;
        for j in (lo + 1)..(hi + 1) {
            c += 1;
            if a[j] < a[mn] {
                mn = j;
            } else {
                c += 1;
                if !(a[j] < a[mx]) {
                    mx = j;
                }
            }
        }
        let found_min = mn;
        let found_max = mx;
        if mn != lo {
            let t = a[lo];
            a[lo] = a[mn];
            a[mn] = t;
            x += 1;
        }
        if mx == lo {
            mx = mn;
        }
        if mx != hi {
            let t = a[hi];
            a[hi] = a[mx];
            a[mx] = t;
            x += 1;
        }
        comparisons += c;
        exchanges += x;
        steps.push(#{ step: passes, lo: lo, hi: hi, min: found_min, max: found_max, comparisons: c, exchanges: x });
        lo += 1;
        hi -= 1;
    }
    #{
        n: n,
        passes: passes,
        comparisons: comparisons,
        exchanges: exchanges,
        writes: 2 * exchanges,
        sorted: a,
        steps: steps,
    }
}

// Independent of `run`: the result is ascending and holds every key as often as the input does.
// The rows are replayed on the input: each names a place of the smallest and of the largest key
// of its middle, which the result has at the two ends, and exchanging them there must end in the
// result; that gives the exchanges. A key is compared twice unless it is a new minimum. How many
// were only the scan tells, so the comparisons have a bound: none when the first key is the
// minimum, else at least one and at most the keys up to the minimum.
fn check(input, output) {
    let b = input.keys;
    let s = output.sorted;
    let n = b.len();
    let steps = output.steps;
    if !ascending(s) || !same_keys(b, s) || steps.len() != n / 2 {
        return false;
    }
    for lo in 0..(n / 2) {
        let r = steps[lo];
        let hi = n - 1 - lo;
        let mn = r.min;
        let mx = r.max;
        if r.step != lo + 1
            || r.lo != lo
            || r.hi != hi
            || mn < lo
            || mn > hi
            || mx < lo
            || mx > hi
            || b[mn] != s[lo]
            || b[mx] != s[hi]
            || (b[lo] == s[lo] && mn != lo)
            || (b[hi] == s[hi] && mx != hi)
        {
            return false;
        }
        let x = 0;
        if mn != lo {
            b[mn] = b[lo];
            b[lo] = s[lo];
            x += 1;
        }
        // the largest key was at the front, so the first exchange moved it
        if r.max == lo {
            mx = mn;
        }
        if mx != hi {
            b[mx] = b[hi];
            b[hi] = s[hi];
            x += 1;
        }
        let twice = 2 * (hi - lo);
        let fewest = twice - (mn - lo);
        let most = if mn == lo { twice } else { twice - 1 };
        if r.exchanges != x || r.comparisons < fewest || r.comparisons > most {
            return false;
        }
    }
    output.n == n
        && output.passes == n / 2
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
