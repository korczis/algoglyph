//! # Stooge sort
//!
//! Sort a list of integer keys in place by stooge sort: exchange the first and last keys of the
//! range if they are out of order; then, for three or more keys, sort the first two thirds, the
//! last two thirds and the first two thirds again, the thirds rounded down.
//!
//! Every call makes exactly one comparison, its first and last keys, so `comparisons` is the
//! number of calls, C(n) = 1 + 3·C(n − ⌊n/3⌋) for n ≥ 3 keys and 1 for two, whatever the keys:
//! 3,280 at 24 keys, about n^2.71. The recursion runs on an explicit stack in the order of the
//! calls. Each row of `steps` is one swap: the call that made it (`call_no`, counted from 1), its
//! range `lo`..`hi`, its depth (the first call is at depth 0) and the two keys it put in order.
//! Every swap removes at least one inversion, so the swaps never outnumber the input's inversions,
//! and Already sorted input makes none. `max_depth` is the deepest call.

fn example() {
    #{ keys: [9, 3, 7, 1, 8, 2, 6, 4, 5, 0] }
}

fn meta() {
    #{
        entry: "stooge-sort",
        params: #{
            keys: #{ max_items: 32, help: "the integer keys to sort, in their input order" },
        },
    }
}

fn run(input) {
    let a = input.keys;
    let n = a.len();
    let comparisons = 0;
    let max_depth = 0;
    let steps = [];
    let stack = [];
    if n >= 2 {
        stack.push([0, n - 1, 0]);
    }
    while stack.len() > 0 {
        let frame = stack.pop();
        let lo = frame[0];
        let hi = frame[1];
        let d = frame[2];
        comparisons += 1;
        if d > max_depth {
            max_depth = d;
        }
        if a[lo] > a[hi] {
            let t = a[lo];
            a[lo] = a[hi];
            a[hi] = t;
            let row = #{ call_no: comparisons, lo: lo, hi: hi, depth: d };
            row.low = a[lo];
            row.high = a[hi];
            steps.push(row);
        }
        let size = hi - lo + 1;
        if size >= 3 {
            let third = size / 3;
            // first two thirds, last two thirds, first two thirds again: pushed in reverse
            stack.push([lo, hi - third, d + 1]);
            stack.push([lo + third, hi, d + 1]);
            stack.push([lo, hi - third, d + 1]);
        }
    }
    #{
        n: n,
        comparisons: comparisons,
        swaps: steps.len(),
        writes: 2 * steps.len(),
        max_depth: max_depth,
        sorted: a,
        steps: steps,
    }
}

// The calls stooge sort makes on n keys, from the recurrence, not from a run.
fn calls_of(n) {
    if n < 2 {
        0
    } else if n < 3 {
        1
    } else {
        1 + 3 * calls_of(n - n / 3)
    }
}

// Independent of `run`: the result is ascending and holds every key of the input exactly as often
// (each key is counted in both lists by a linear search of the distinct keys); the comparisons
// equal the recurrence; and the swaps, one row each, are no more than the input's inversions.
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
    for x in a {
        let in_a = 0;
        let in_s = 0;
        for y in a {
            if y == x {
                in_a += 1;
            }
        }
        for y in s {
            if y == x {
                in_s += 1;
            }
        }
        if in_a != in_s {
            return false;
        }
    }
    let inversions = 0;
    for i in 0..n {
        for j in (i + 1)..n {
            if a[i] > a[j] {
                inversions += 1;
            }
        }
    }
    let swaps = output.swaps;
    output.comparisons == calls_of(n) && swaps == output.steps.len() && swaps <= inversions
}
